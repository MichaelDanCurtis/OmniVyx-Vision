import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, chmod, lstat, unlink } from 'node:fs/promises';
import { WebSocketServer, WebSocket } from 'ws';
import { directory, socketPath, port } from './paths.mjs';

// Browsers get a per-window capability. Only local MCP processes can issue edits.
process.umask(0o077);
const sessions = new Map();
let activity = Date.now();
const http = createServer((_, res) => res.writeHead(404).end());
const ws = new WebSocketServer({
  noServer: true,
  maxPayload: 256 * 1024,
  perMessageDeflate: false,
});
http.on('upgrade', (req, socket, head) => {
  const token = (req.url ?? '').match(/^\/stage\/([a-f0-9]{48})$/)?.[1];
  const stage = token && sessions.get(token);
  if (
    !stage ||
    stage.client ||
    Date.now() > stage.expires ||
    req.headers.host !== '127.0.0.1:' + port ||
    req.headers.origin !== stage.origin
  ) {
    socket.destroy();
    return;
  }
  ws.handleUpgrade(req, socket, head, (client) => {
    stage.client = client;
    stage.state = null;
    const helloTimeout = setTimeout(() => {
      if (!stage.state) client.terminate();
    }, 6000);
    client.on('error', () => client.terminate());
    client.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (
          msg.type === 'state' &&
          msg.state &&
          Array.isArray(msg.state.scenes) &&
          msg.state.scenes.length <= 40
        ) {
          stage.state = msg.state;
          clearTimeout(helloTimeout);
        } else if (msg.type === 'ack' && stage.pending?.id === msg.id) {
          const pending = stage.pending;
          stage.pending = null;
          if (msg.error) pending.reject(Error(String(msg.error)));
          else pending.resolve(msg.state);
        }
      } catch {
        client.close(1007, 'Invalid stage message');
      }
    });
    client.on('close', () => {
      clearTimeout(helloTimeout);
      stage.client = null;
      stage.state = null;
      stage.expires = Date.now() + 600000;
      stage.pending?.reject(
        Error('Stage disconnected. Inspect it before retrying.'),
      );
      stage.pending = null;
    });
  });
});
function pair(href) {
  const url = new URL(href);
  if (
    url.username ||
    url.password ||
    !(
      (url.protocol === 'file:' &&
        !url.hostname &&
        /\.html?$/i.test(url.pathname)) ||
      (url.protocol === 'http:' &&
        ['127.0.0.1', 'localhost'].includes(url.hostname))
    )
  )
    throw Error('Use a local Studio URL or a local OmniVyx HTML file.');
  const token = randomBytes(24).toString('hex'),
    id = randomUUID();
  sessions.set(token, {
    id,
    origin: url.origin,
    expires: Date.now() + 600000,
    client: null,
    state: null,
    pending: null,
  });
  const hash = new URLSearchParams(url.hash.slice(1));
  hash.set('omnivyx-live', port + '.' + token);
  url.hash = hash.toString();
  return { stageId: id, url: url.href };
}
async function dispatch(body) {
  activity = Date.now();
  if (body.action === 'list')
    return [...sessions.values()]
      .filter((s) => s.state && s.client)
      .map((s) => ({ ...s.state, stageId: s.id }));
  if (body.action === 'pair') return pair(body.url);
  const stage = [...sessions.values()].find((s) => s.id === body.stageId);
  if (!stage?.state || stage.client?.readyState !== WebSocket.OPEN)
    throw Error(
      'Stage is offline. Open the pairing link in the show window first.',
    );
  if (stage.pending)
    throw Error('The stage is applying another change. Inspect it again.');
  const id = randomUUID();
  return await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      stage.pending = null;
      reject(
        Error(
          'Stage acknowledgement timed out. Inspect its framing before retrying.',
        ),
      );
    }, 8000);
    stage.pending = {
      id,
      resolve(value) {
        clearTimeout(timer);
        resolve(value);
      },
      reject(e) {
        clearTimeout(timer);
        reject(e);
      },
    };
    stage.client.send(
      JSON.stringify({ type: 'command', id, command: body }),
      (err) => {
        if (err && stage.pending?.id === id) {
          stage.pending.reject(err);
          stage.pending = null;
        }
      },
    );
  });
}
const control = createServer(async (req, res) => {
  try {
    if (req.method !== 'POST' || req.url !== '/call')
      return res.writeHead(404).end();
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 32768) throw Error('Control message too large.');
    }
    const result = await dispatch(JSON.parse(raw));
    res
      .writeHead(200, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ result }));
  } catch (e) {
    res
      .writeHead(400, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ error: e.message }));
  }
});
function listen(server, ...args) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(...args, resolve);
  });
}
await mkdir(directory, { recursive: true, mode: 0o700 });
// Winning this bind elects one broker before touching a possibly stale Unix socket.
await listen(http, port, '127.0.0.1');
const previous = await lstat(socketPath).catch((e) => {
  if (e.code === 'ENOENT') return null;
  throw e;
});
if (previous) {
  if (!previous.isSocket()) throw Error('Director socket path is occupied.');
  await unlink(socketPath);
}
await listen(control, socketPath);
await chmod(socketPath, 0o600);
setInterval(() => {
  for (const [key, s] of sessions)
    if (!s.client && s.expires < Date.now()) sessions.delete(key);
  if (!sessions.size && Date.now() - activity > 900000) {
    control.close();
    http.close();
    process.exit(0);
  }
}, 30000).unref();
