import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { isFraming, wideFrame, type Framing, type Score } from './score';

interface Player {
  score: Score;
  index: number;
  running: boolean;
  locked: boolean;
  setScore: (s: Score) => void;
  preview: (index: number) => void;
  save?: (s: Score) => Promise<void>;
}
type Command = {
  action: string;
  version?: string;
  sceneCue?: string;
  zoom?: number;
  focusX?: number;
  focusY?: number;
  reveal?: boolean;
};
const key = 'omnivyx-live';
function capability() {
  const value = new URLSearchParams(location.hash.slice(1)).get(key) ?? '';
  const parts = /^(\d{4,5})\.([a-f0-9]{48})$/.exec(value);
  return parts && Number(parts[1]) >= 1024 && Number(parts[1]) <= 65535
    ? 'ws://127.0.0.1:' + parts[1] + '/stage/' + parts[2]
    : null;
}
export function useLiveDirector(player: Player) {
  const [url, setUrl] = useState(capability);
  const version = useMemo(
    () => (url ? crypto.randomUUID() : ''),
    [player.score, url],
  );
  const latest = useRef({ ...player, version });
  latest.current = { ...player, version };
  const [connected, setConnected] = useState(false);
  const socket = useRef<WebSocket | null>(null);
  function snapshot() {
    const { score, index, running, version, save } = latest.current;
    return {
      title: score.title,
      version,
      running,
      activeCue: score.scenes[index].cue,
      storage: save
        ? 'production library'
        : 'portable window (export HTML to keep)',
      scenes: score.scenes.map((s) => ({
        cue: s.cue,
        name: s.name,
        title: s.title,
        art: s.art,
        framing: s.framing ?? wideFrame,
      })),
    };
  }
  useEffect(() => {
    const change = () => setUrl(capability());
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  useEffect(() => {
    if (!url) return;
    let alive = true,
      timer: ReturnType<typeof setTimeout>,
      attempt = 0;
    const history = new Map<string, { before?: Framing; after: Framing }[]>();
    async function handle(cmd: Command) {
      const current = latest.current;
      if (cmd.action === 'inspect') return snapshot();
      if (current.locked || document.querySelector('dialog[open]'))
        throw Error('Finish or close the local editor or rehearsal first.');
      if (cmd.version !== current.version)
        throw Error('Score changed. Inspect this stage again.');
      const n = current.score.scenes.findIndex((s) => s.cue === cmd.sceneCue);
      if (n < 0) throw Error('No scene has that exact cue.');
      if (cmd.action === 'preview') {
        flushSync(() => current.preview(n));
        return snapshot();
      }
      const scene = current.score.scenes[n];
      if (scene.art === 'chart' || scene.art === 'signal')
        throw Error('Choose a photographic or video scene to reframe.');
      const stack = history.get(scene.cue) ?? [];
      let next: Framing | undefined;
      if (cmd.action === 'frame') {
        const f = { zoom: cmd.zoom, focusX: cmd.focusX, focusY: cmd.focusY };
        if (!isFraming(f)) throw Error('Invalid framing.');
        next = f;
      } else if (cmd.action === 'undo') {
        const last = stack.at(-1);
        if (
          !last ||
          JSON.stringify(last.after) !==
            JSON.stringify(scene.framing ?? wideFrame)
        )
          throw Error('No matching live framing edit to undo.');
        next = last.before;
      } else throw Error('Unknown stage command.');
      const updated = {
        ...current.score,
        scenes: current.score.scenes.map((s, i) =>
          i === n ? { ...s, framing: next } : s,
        ),
      };
      if (current.save) await current.save(updated);
      if (!alive || latest.current.score !== current.score)
        throw Error('Window changed during edit. Inspect the stage again.');
      if (cmd.action === 'frame') {
        stack.push({ before: scene.framing, after: next! });
        if (stack.length > 32) stack.shift();
      } else stack.pop();
      history.set(scene.cue, stack);
      flushSync(() => {
        current.setScore(updated);
        if (cmd.reveal) latest.current.preview(n);
      });
      return snapshot();
    }
    function connect() {
      if (!alive || !url) return;
      const ws = new WebSocket(url);
      socket.current = ws;
      ws.onopen = () => {
        if (!alive) return;
        attempt = 0;
        setConnected(true);
        ws.send(JSON.stringify({ type: 'state', state: snapshot() }));
      };
      ws.onmessage = async (event) => {
        if (!alive) return;
        let msg;
        try {
          msg = JSON.parse(event.data);
          if (msg.type !== 'command' || !msg.id) return;
          const state = await handle(msg.command);
          if (ws.readyState === WebSocket.OPEN)
            ws.send(JSON.stringify({ type: 'ack', id: msg.id, state }));
        } catch (e) {
          if (msg?.id && ws.readyState === WebSocket.OPEN)
            ws.send(
              JSON.stringify({
                type: 'ack',
                id: msg.id,
                error: e instanceof Error ? e.message : 'Edit failed',
              }),
            );
        }
      };
      ws.onclose = () => {
        if (!alive) return;
        setConnected(false);
        timer = setTimeout(
          connect,
          Math.min(15000, 500 * 2 ** Math.min(5, attempt++)),
        );
      };
    }
    connect();
    return () => {
      alive = false;
      clearTimeout(timer);
      socket.current?.close();
      socket.current = null;
      setConnected(false);
    };
  }, [url]);
  useEffect(() => {
    if (socket.current?.readyState === WebSocket.OPEN)
      socket.current.send(JSON.stringify({ type: 'state', state: snapshot() }));
  }, [version, player.index, player.running]);
  function disconnect() {
    const u = new URL(location.href),
      h = new URLSearchParams(u.hash.slice(1));
    h.delete(key);
    u.hash = h.toString();
    window.history.replaceState(null, '', u);
    setUrl(null);
  }
  return { enabled: !!url, connected, disconnect };
}
