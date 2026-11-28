import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

// Also works from an already-open Codex task whose tool inventory predates registration.
const [name = 'list_stages', raw = '{}'] = process.argv.slice(2);
const client = new Client({ name: 'omnivyx-director-cli', version: '1' });
try {
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL('./server.mjs', import.meta.url))],
      env: { ...process.env },
    }),
  );
  const result = await client.callTool({ name, arguments: JSON.parse(raw) });
  for (const part of result.content ?? [])
    if (part.type === 'text') console.log(part.text);
  if (result.isError) process.exitCode = 1;
} finally {
  await client.close();
}
