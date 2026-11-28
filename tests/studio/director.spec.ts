import { test, expect } from '@playwright/test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { mkdtemp, rm, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

let client: Client, broker: ChildProcess, dir: string;
test.beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ov-live-'));
  const probe = createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = (probe.address() as AddressInfo).port;
  await new Promise<void>((r) => probe.close(() => r()));
  const env = {
    ...process.env,
    OMNIVYX_DIRECTOR_DIR: dir,
    OMNIVYX_DIRECTOR_PORT: String(port),
  } as Record<string, string>;
  broker = spawn(process.execPath, ['mcp/broker.mjs'], {
    env,
    stdio: 'ignore',
  });
  await expect
    .poll(() =>
      access(join(dir, 'director-v1.sock')).then(
        () => true,
        () => false,
      ),
    )
    .toBe(true);
  client = new Client({ name: 'studio-test', version: '1' });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [resolve('mcp/server.mjs')],
      env,
    }),
  );
});
test.afterAll(async () => {
  await client?.close();
  if (broker && broker.exitCode === null && broker.signalCode === null) {
    const exit = once(broker, 'exit');
    broker.kill();
    await exit;
  }
  if (dir) await rm(dir, { recursive: true, force: true });
});
async function call(name: string, args: Record<string, unknown> = {}) {
  const r = await client.callTool({ name, arguments: args });
  const part = (r.content as { type: string; text: string }[])[0];
  if (r.isError) throw Error(part.text);
  return JSON.parse(part.text);
}
test('saves and undoes a live crop without replacing the scene or moving its title', async ({
  page,
}) => {
  const pair = await call('pair_stage', {
    url: 'http://127.0.0.1:5197/?production=nightglass&view=stage',
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(pair.url);
  await expect(page.locator('main.k-shell')).toHaveAttribute(
    'data-director',
    'connected',
  );
  const { stageId } = pair;
  const state = await call('inspect_stage', { stageId });
  const target = { stageId, sceneCue: 'ring plane', version: state.version };
  await call('preview_scene', target);
  const title = page.locator('.k-in h1');
  await expect(title).toContainText('ring plane');
  const bounds = await title.boundingBox(),
    image = await page.locator('.k-in .k-plate').elementHandle();
  const close = await call('frame_shot', {
    ...target,
    zoom: 1.65,
    focusX: 0.63,
    focusY: 0.88,
  });
  expect(close.activeCue).toBe('ring plane');
  expect(close.running).toBe(false);
  expect(
    await image!.evaluate(
      (el) => el === document.querySelector('.k-in .k-plate'),
    ),
  ).toBe(true);
  expect(await title.boundingBox()).toEqual(bounds);
  await expect(page.locator('.k-in .k-framing')).toHaveCSS(
    'transform',
    'matrix(1.65, 0, 0, 1.65, 0, 0)',
  );
  await expect(call('undo_framing', target)).rejects.toThrow(/Score changed/);
  const undone = await call('undo_framing', {
    ...target,
    version: close.version,
  });
  expect(undone.scenes[1].framing.zoom).toBe(1);
  const again = await call('frame_shot', {
    ...target,
    version: undone.version,
    zoom: 1.4,
    focusX: 0.6,
    focusY: 0.8,
  });
  await expect(
    call('frame_shot', {
      ...target,
      version: again.version,
      sceneCue: 'capture plan',
      zoom: 2,
      focusX: 0.5,
      focusY: 0.5,
    }),
  ).rejects.toThrow(/photographic/);
  await page.reload();
  await expect(page.locator('main.k-shell')).toHaveAttribute(
    'data-director',
    'connected',
  );
  expect(
    (await call('inspect_stage', { stageId })).scenes[1].framing.zoom,
  ).toBe(1.4);
  await page.close();
  await expect.poll(async () => (await call('list_stages')).length).toBe(0);
  await expect(call('inspect_stage', { stageId })).rejects.toThrow(/offline/);
});
test('pairs a standalone export and reframes a playing shot on its running clock', async ({
  page,
}) => {
  const pair = await call('pair_stage', {
    url: pathToFileURL(resolve('public/shows/resonance.html')).href,
  });
  await page.goto(pair.url);
  await expect(page.locator('main.k-shell')).toHaveAttribute(
    'data-director',
    'connected',
  );
  const { stageId } = pair,
    state = await call('inspect_stage', { stageId });
  const frames = page.locator('.k-in video');
  await expect
    .poll(() => frames.evaluate((el: HTMLVideoElement) => el.currentTime))
    .toBeGreaterThan(0.2);
  const node = await frames.elementHandle(),
    time = await node!.evaluate((el: HTMLVideoElement) => el.currentTime);
  const result = await call('frame_shot', {
    stageId,
    version: state.version,
    sceneCue: state.activeCue,
    zoom: 1.5,
    focusX: 0.75,
    focusY: 0.6,
  });
  expect(result.running).toBe(true);
  expect(
    await node!.evaluate((el) => el === document.querySelector('.k-in video')),
  ).toBe(true);
  expect(
    await node!.evaluate((el: HTMLVideoElement) => el.currentTime),
  ).toBeGreaterThanOrEqual(time);
});
