import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const resonance = JSON.parse(
  await readFile('src/keynote/resonance.json', 'utf8'),
);

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });
async function openProject(page: Page, name: string) {
  await button(page, 'Productions').click();
  await button(page, 'Open ' + name).click();
  await expect(page.locator('.k-heading h2')).toHaveText(name);
}
async function sendCue(page: Page, cue: string) {
  await page.getByLabel('Spoken cue', { exact: true }).fill(cue);
  await button(page, 'Send cue').click();
}

test('migrates the single draft, builds an independent production and restores archived work', async ({
  page,
}) => {
  await page.addInitScript(
    (score) =>
      localStorage.setItem('omnivyx.keynote.score.v1', JSON.stringify(score)),
    { ...resonance, title: 'Earlier draft' },
  );
  await page.goto('/');
  await expect(page.locator('.k-heading h2')).toHaveText('Earlier draft');
  await button(page, 'Productions').click();
  await expect(button(page, 'Open Resonance')).toBeVisible();
  await button(page, 'New production').click();
  await page.getByLabel('Production title').fill('Orbital study');
  await page.getByLabel('Audience', { exact: true }).fill('Imaging team');
  await page.getByLabel('Takeaway').fill('Orbit sets perspective.');
  await page
    .getByLabel('Scene outline', { exact: false })
    .fill('Look up\nFirst orbit\nComing home');
  await page.getByRole('radio', { name: 'approach' }).check();
  await button(page, 'Create score').click();
  await expect(page.locator('.k-in h1')).toHaveText('Look up');
  await button(page, 'Edit score').click();
  await page
    .getByRole('combobox', { name: 'Scene', exact: true })
    .selectOption('1');
  await button(page, 'Move scene earlier').click();
  await button(page, 'Apply score').click();
  await expect(page.getByRole('status')).toHaveText(
    'Score saved on this device',
  );
  await page.reload();
  await expect(page.locator('.k-in h1')).toHaveText('First orbit');
  await button(page, 'Productions').click();
  await button(page, 'Archive Earlier draft').click();
  await button(page, 'Archived').click();
  await button(page, 'Restore Earlier draft').click();
  await button(page, 'On this device').click();
  await button(page, 'Open Earlier draft').click();
  await expect(page.locator('.k-heading h2')).toHaveText('Earlier draft');
});

test('saves a motion plate and editable chart values across projects', async ({
  page,
}) => {
  await page.goto('/?production=nightglass');
  await expect(page.locator('.k-heading h2')).toHaveText('Nightglass');
  await button(page, 'Edit score').click();
  await page
    .getByLabel('Motion loop · MP4')
    .setInputFiles('src/keynote/art/resonance.mp4');
  await page
    .getByRole('combobox', { name: 'Camera movement' })
    .selectOption('track-right');
  await page
    .getByRole('combobox', { name: 'Scene', exact: true })
    .selectOption('2');
  await page.getByLabel('Value 4', { exact: true }).fill('48');
  await button(page, 'Apply score').click();
  await expect(page.locator('.k-multiple')).toHaveText('6×');
  await openProject(page, 'Resonance');
  await openProject(page, 'Nightglass');
  await page.reload();
  await expect(page.locator('.k-in video')).toBeVisible();
  await expect(page.locator('.k-in .k-camera')).toHaveAttribute(
    'data-move',
    'track-right',
  );
  await page.waitForFunction(
    () => document.querySelector('video')!.currentTime > 0,
  );
  await sendCue(page, 'capture plan');
  await expect(page.locator('.k-multiple')).toHaveText('6×');
});

test('rehearses a real score and retains the review after reload', async ({
  page,
}, info) => {
  await page.goto('/');
  await openProject(page, 'Nightglass');
  await expect(page.locator('.k-in img')).toHaveJSProperty('complete', true);
  await page
    .locator('.k-stage')
    .screenshot({
      path: info.outputPath('nightglass.jpg'),
      type: 'jpeg',
      animations: 'disabled',
    });
  await button(page, 'Rehearse').click();
  await button(page, 'Start run').click();
  await sendCue(page, 'a conversational aside');
  await sendCue(page, 'bring us down to the ring plane');
  await expect(page.locator('.k-in h1')).toContainText('plane.');
  await button(page, 'Finish rehearsal').click();
  await expect(page.getByRole('dialog')).toContainText('1 unmatched inputs');
  await expect(page.getByRole('row', { name: /Ring plane/ })).toContainText(
    'Matched',
  );
  await button(page, 'Close rehearsal').click();
  await page.reload();
  await button(page, 'Rehearse').click();
  await expect(page.getByRole('dialog')).toContainText('Last run');
  await button(page, 'Apply timings').click();
  await expect(page.getByRole('status')).toHaveText('Rehearsed timings saved');
  await expect(page.locator('.k-scene-btn').nth(2)).toContainText('0:20');
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, 'Productions').click();
  await expect(page.getByRole('dialog')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test('keeps both authors edits when a stale window saves', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await button(page, 'Edit score').click();
  await page.getByLabel('Show title').fill('First edit');
  const other = await context.newPage();
  await other.goto('/');
  await button(other, 'Edit score').click();
  await other.getByLabel('Show title').fill('Second edit');
  await button(page, 'Apply score').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await button(other, 'Apply score').click();
  await expect(other.getByRole('alert')).toContainText('newer version');
  await button(other, 'Save as new production').click();
  await expect(other.locator('.k-heading h2')).toHaveText('Second edit (copy)');
  await openProject(other, 'First edit');
});

test('imports and exports a portable show with its own embedded artwork', async ({
  page,
  context,
}, info) => {
  await page.goto('/');
  const embeddedImage =
    'data:image/webp;base64,' +
    (await readFile('src/keynote/art/passage.webp')).toString('base64');
  const imported = {
    ...resonance,
    title: 'Imported art',
    scenes: [{ ...resonance.scenes[0], image: embeddedImage }],
  };
  const html =
    '<html><body><script type="application/json" id="k-embedded-score">' +
    JSON.stringify(imported) +
    '</script><script>document.title="Import executed"</script></body></html>';
  await page
    .locator('input[type=file]')
    .setInputFiles({
      name: 'talk.html',
      mimeType: 'text/html',
      buffer: Buffer.from(html),
    });
  await expect(page.locator('.k-heading h2')).toHaveText('Imported art');
  expect(await page.title()).not.toBe('Import executed');
  await button(page, 'Show files').click();
  const downloading = page.waitForEvent('download');
  await button(page, 'Export playable HTML').click();
  const path = info.outputPath('export.html');
  await (await downloading).saveAs(path);
  await context.setOffline(true);
  await page.goto(pathToFileURL(path).href);
  await expect(page.locator('.k-in img')).toHaveJSProperty('complete', true);
  expect(
    await page
      .locator('.k-in img')
      .evaluate((el: HTMLImageElement) => el.naturalWidth),
  ).toBeGreaterThan(1000);
  await expect(page).toHaveTitle('Imported art');
});
