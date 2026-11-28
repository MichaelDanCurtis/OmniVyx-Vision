import { request } from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { socketPath } from './paths.mjs';

function rpc(body) {
  return new Promise((resolve, reject) => {
    const req = request(
      { socketPath, path: '/call', method: 'POST', timeout: 10000 },
      (res) => {
        let raw = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (raw += c));
        res.on('error', reject);
        res.on('end', () => {
          try {
            const parsed = JSON.parse(raw);
            if (parsed.error) reject(Error(parsed.error));
            else resolve(parsed.result);
          } catch (e) {
            reject(e);
          }
        });
      },
    );
    req.on('error', reject);
    req.on('timeout', () =>
      req.destroy(
        Error('Director timed out. Inspect the stage before retrying.'),
      ),
    );
    req.end(JSON.stringify(body));
  });
}
async function call(body) {
  try {
    return await rpc(body);
  } catch (e) {
    if (!['ENOENT', 'ECONNREFUSED'].includes(e.code)) throw e;
  }
  const daemon = spawn(
    process.execPath,
    [fileURLToPath(new URL('./broker.mjs', import.meta.url))],
    { detached: true, stdio: 'ignore' },
  );
  daemon.unref();
  for (let i = 0; i < 35; i++) {
    await delay(80);
    try {
      return await rpc(body);
    } catch (e) {
      if (!['ENOENT', 'ECONNREFUSED'].includes(e.code)) throw e;
    }
  }
  throw Error(
    'Could not start the local OmniVyx director. Check its configured loopback port.',
  );
}
const server = new McpServer({ name: 'omnivyx', version: '0.1.0' });
function tool(name, description, inputSchema, action) {
  server.registerTool(name, { description, inputSchema }, async (args) => {
    try {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(await call({ ...args, action })),
          },
        ],
      };
    } catch (e) {
      return { isError: true, content: [{ type: 'text', text: e.message }] };
    }
  });
}
const stageId = z.string().uuid();
const target = {
  stageId,
  version: z.string().uuid(),
  sceneCue: z.string().min(1),
};
tool(
  'pair_stage',
  'Create a private pairing URL for a local OmniVyx HTML file or Studio page. Open the returned URL in the existing show tab. Links expire after ten unused minutes.',
  { url: z.string().url() },
  'pair',
);
tool(
  'list_stages',
  'List connected live shows, their current scene, edit version, and available scene cues.',
  {},
  'list',
);
tool(
  'inspect_stage',
  'Read the current state directly from the open player. Use its version and exact scene cue for edits.',
  { stageId },
  'inspect',
);
tool(
  'preview_scene',
  'Hold the specified scene on the live stage for art direction.',
  target,
  'preview',
);
tool(
  'frame_shot',
  'Reframe only the artwork of a cinematic shot. zoom=1 is wide, 1.5 is closer. focusX and focusY anchor the crop (0 to 1, left to right and top to bottom). Use reveal to put the edited scene on stage and hold it. Otherwise preserve playback. Returns the acknowledged player state.',
  {
    ...target,
    zoom: z.number().min(1).max(3),
    focusX: z.number().min(0).max(1),
    focusY: z.number().min(0).max(1),
    reveal: z.boolean().default(false),
  },
  'frame',
);
tool(
  'undo_framing',
  'Restore the last live framing edit to this scene in this pairing.',
  target,
  'undo',
);
await server.connect(new StdioServerTransport());
