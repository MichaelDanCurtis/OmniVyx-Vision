import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUpFromLine,
  AudioWaveform,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  CornerDownLeft,
  FileJson,
  FolderOpen,
  Unplug,
  Timer,
  Square,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Pencil,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  getSpeechRecognition,
  readSpeechRecognitionUpdate,
  type SpeechRecognitionLike,
} from '../domain/speechRecognition';
import { normalizePhrase } from '../domain/cueEngine';
import {
  enterPresentationViewport,
  exitPresentationViewport,
  type PresentationViewportMode,
} from '../visual-engine/presentationViewport';
import {
  defaultScore,
  clock,
  matchScene,
  ordinal,
  readScore,
  type Score,
} from './score';
import { Stage, Thumbnail } from './Stage';
import { ScoreEditor } from './ScoreEditor';
import { authorBrief } from './authorBrief';
import { readProductionFile } from './importProduction';
import { useLiveDirector } from './useLiveDirector';
import type { StudioControls } from './productions';
import { Rehearsal, useTimings, type Take } from './rehearsal';
import { RehearsalReport } from './RehearsalReport';
import './keynote.css';
import './studio.css';

const embedded = document.getElementById('k-embedded-score');
const draftKey = 'omnivyx.keynote.score.v1';
function initialScore() {
  try {
    const raw = embedded?.textContent || localStorage.getItem(draftKey);
    return raw ? readScore(raw) : defaultScore;
  } catch {
    return defaultScore;
  }
}
function download(content: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export function Keynote({ studio }: { studio?: StudioControls } = {}) {
  const [score, setScore] = useState(
    () => studio?.project.score ?? initialScore(),
  );
  const session = useRef<Rehearsal | null>(null);
  const [recording, record] = useState(false);
  const [report, showReport] = useState(false);
  const [lastTake, setLastTake] = useState<Take | undefined>(
    studio?.project.take,
  );
  const [reportError, setReportError] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const elapsedRef = useRef(0);
  const playStart = useRef(0);
  const [running, play] = useState(!!embedded);
  const [audience, present] = useState(
    !!embedded || new URLSearchParams(location.search).get('view') === 'stage',
  );
  const [chrome, showChrome] = useState(true);
  const [editing, edit] = useState(false);
  const [tools, showTools] = useState(false);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState('');
  const [mic, listening] = useState(false);
  const [interruption, bookmark] = useState<{
    index: number;
    elapsed: number;
    running: boolean;
  } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const speech = useRef<SpeechRecognitionLike | null>(null);
  const viewport = useRef<PresentationViewportMode>('css');
  const idle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scene = score.scenes[index];
  const total = score.scenes.reduce((v, s) => v + s.seconds, 0);
  const offset = score.scenes
    .slice(0, index)
    .reduce((v, s) => v + s.seconds, 0);
  const go = useCallback(
    (n: number, at = 0) => {
      playStart.current = performance.now() - at * 1000;
      elapsedRef.current = at;
      setElapsed(at);
      const next = Math.min(score.scenes.length - 1, Math.max(0, n));
      session.current?.visit(next, performance.now());
      setIndex(next);
    },
    [score.scenes.length],
  );
  const toggle = () => {
    if (session.current) return;
    if (
      !running &&
      index === score.scenes.length - 1 &&
      elapsed >= scene.seconds
    )
      go(0);
    play(!running);
  };
  useEffect(() => {
    if (!running) return;
    playStart.current = performance.now() - elapsedRef.current * 1000;
    const timer = setInterval(() => {
      const t = Math.min(
        scene.seconds,
        (performance.now() - playStart.current) / 1000,
      );
      elapsedRef.current = t;
      setElapsed(t);
      if (t >= scene.seconds) {
        clearInterval(timer);
        if (index < score.scenes.length - 1) go(index + 1);
        else play(false);
      }
    }, 100);
    return () => clearInterval(timer);
  }, [index, running, go, scene.seconds, score.scenes.length]);
  const wake = useCallback(() => {
    showChrome(true);
    clearTimeout(idle.current);
    idle.current = setTimeout(() => showChrome(false), 2200);
  }, []);
  useEffect(() => {
    if (audience) wake();
    return () => clearTimeout(idle.current);
  }, [audience, wake]);
  const leave = () => {
    present(false);
    void exitPresentationViewport(viewport.current);
  };
  const enter = async () => {
    present(true);
    viewport.current = await enterPresentationViewport();
  };
  useEffect(() => {
    const change = () => {
      if (!document.fullscreenElement && viewport.current === 'browser')
        present(false);
    };
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        editing ||
        document.querySelector('dialog[open]') ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target instanceof HTMLElement &&
          /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))
      )
        return;
      if (e.key === 'Escape') {
        leave();
        showTools(false);
      } else if (
        [
          'ArrowRight',
          'PageDown',
          'ArrowLeft',
          'PageUp',
          'Home',
          'End',
        ].includes(e.key)
      ) {
        e.preventDefault();
        go(
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? score.scenes.length - 1
              : index + (['ArrowRight', 'PageDown'].includes(e.key) ? 1 : -1),
        );
      } else if (
        e.code === 'Space' &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        e.preventDefault();
        toggle();
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  function cue(line: string) {
    if (document.querySelector('dialog[open]')) return;
    const phrase = ' ' + normalizePhrase(line) + ' ';
    if (!phrase.trim()) return;
    let target = matchScene(line, score.scenes);
    if (session.current && target !== undefined)
      session.current.scenes[target].heard = true;
    if (phrase.includes(' back to the story ') && interruption) {
      go(interruption.index, interruption.elapsed);
      play(interruption.running);
      bookmark(null);
      setInput('');
      setStatus('Returned to ' + score.scenes[interruption.index].name);
      return;
    } else if (
      phrase.includes(' next scene ') ||
      phrase.includes(' next slide ')
    )
      target = Math.min(index + 1, score.scenes.length - 1);
    else if (phrase.includes(' previous scene '))
      target = Math.max(0, index - 1);
    else if (phrase.includes(' hold here ')) {
      play(false);
      setStatus('Holding ' + scene.name);
      return;
    }
    if (target === undefined) {
      if (session.current) session.current.unmatched++;
      setStatus('Listening · no cue matched');
      return;
    }
    if (score.scenes[target].art === 'chart' && target !== index)
      bookmark({ index, elapsed: elapsedRef.current, running });
    else if (target !== index) bookmark(null);
    if (target !== index) go(target);
    play(false);
    setStatus('Heard “' + line + '” · ' + score.scenes[target].name);
    setInput('');
  }
  const cueRef = useRef(cue);
  cueRef.current = cue;
  useEffect(
    () => () => {
      speech.current?.stop();
    },
    [],
  );
  function toggleMic() {
    if (speech.current) {
      speech.current.stop();
      return;
    }
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      setStatus(
        'Voice input is unavailable in this browser. Type a cue below.',
      );
      return;
    }
    const rec = new Recognition();
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      const { finalTranscript } = readSpeechRecognitionUpdate(e);
      if (finalTranscript) cueRef.current(finalTranscript);
    };
    rec.onend = () => {
      speech.current = null;
      listening(false);
    };
    Object.assign(rec, {
      onerror: (e: { error: string }) =>
        setStatus('Microphone: ' + e.error + '. Typed cues are available.'),
    });
    try {
      rec.start();
      speech.current = rec;
      listening(true);
      setStatus('Listening for a cue');
    } catch {
      setStatus('Could not start the microphone.');
    }
  }
  async function apply(s: Score, n: number) {
    if (studio) await studio.save(s);
    play(false);
    setScore(s);
    setIndex(Math.min(n, s.scenes.length - 1));
    setElapsed(0);
    elapsedRef.current = 0;
    bookmark(null);
    edit(false);
    try {
      if (!embedded && !studio)
        localStorage.setItem(draftKey, JSON.stringify(s));
      setStatus(
        embedded
          ? 'Score updated · export to keep changes'
          : 'Score saved on this device',
      );
    } catch {
      setStatus('Score updated for this session. Export to keep a copy.');
    }
  }
  function startRehearsal() {
    play(false);
    go(0);
    bookmark(null);
    showReport(false);
    showTools(false);
    session.current = new Rehearsal(score, performance.now());
    record(true);
    setStatus('Rehearsal in progress');
  }
  async function finishRehearsal() {
    if (!session.current) return;
    const take = session.current.finish(performance.now());
    session.current = null;
    record(false);
    setLastTake(take);
    speech.current?.stop();
    showReport(true);
    setReportBusy(true);
    setReportError('');
    try {
      await studio?.save(score, take);
      setStatus('Rehearsal saved');
    } catch (e) {
      setReportError('This run is available in this window. ' + String(e));
    } finally {
      setReportBusy(false);
    }
  }
  async function adoptTimings() {
    if (!lastTake || !studio) return;
    setReportBusy(true);
    setReportError('');
    try {
      const updated = useTimings(score, lastTake);
      await studio.save(updated, lastTake);
      setScore(updated);
      go(0);
      showReport(false);
      setStatus('Rehearsed timings saved');
    } catch (e) {
      setReportError(String(e));
    } finally {
      setReportBusy(false);
    }
  }
  const slug = score.title.trim().replace(/[^a-zA-Z0-9_-]+/g, '-') || 'OmniVyx';
  async function exportShow() {
    try {
      let doc: Document;
      if (embedded) doc = document.cloneNode(true) as Document;
      else {
        const res = await fetch('./shows/resonance.html');
        if (!res.ok) throw Error();
        doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      }
      const slot = doc.getElementById('k-embedded-score');
      if (!slot) throw Error();
      doc.getElementById('root')!.replaceChildren();
      doc.title = score.title;
      slot.textContent = JSON.stringify(score).replaceAll('<', '\\u003c');
      download(
        '<!doctype html>' + doc.documentElement.outerHTML,
        'text/html',
        slug + '.html',
      );
      setStatus('Exported standalone show');
    } catch {
      setStatus('Could not load the portable player for export.');
    }
    showTools(false);
  }
  const director = useLiveDirector({
    score,
    index,
    running,
    locked: editing || recording || report,
    setScore,
    save: studio?.save,
    preview: (n) => {
      play(false);
      if (n !== index) go(n);
    },
  });
  const liveControl = director.enabled && (
    <button
      title={
        director.connected
          ? 'Live director connected · Disconnect'
          : 'Waiting for director · Disconnect'
      }
      aria-label="Disconnect live director"
      onClick={director.disconnect}
    >
      <Unplug />
    </button>
  );
  const transport = (
    <>
      <button
        title="Previous scene"
        aria-label="Previous scene"
        disabled={index === 0}
        onClick={() => go(index - 1)}
      >
        <ChevronLeft />
      </button>
      <button
        className="k-play"
        disabled={recording}
        title={running ? 'Pause timed playback' : 'Play timed sequence'}
        aria-label={running ? 'Pause timed playback' : 'Play timed sequence'}
        onClick={toggle}
      >
        {running ? <Pause /> : <Play />}
      </button>
      <button
        title="Next scene"
        aria-label="Next scene"
        disabled={index === score.scenes.length - 1}
        onClick={() => go(index + 1)}
      >
        <ChevronRight />
      </button>
    </>
  );
  return (
    <main
      className={'k-shell' + (audience ? ' k-audience' : '')}
      data-director={
        director.connected
          ? 'connected'
          : director.enabled
            ? 'connecting'
            : 'off'
      }
      onPointerMove={audience ? wake : undefined}
      onPointerDown={audience ? wake : undefined}
    >
      {!audience && (
        <header className="k-bar">
          <div className="k-brand">
            <AudioWaveform /> OmniVyx <span>/</span>{' '}
            <small>Motion studio</small>
          </div>
          <div className="k-actions">
            {liveControl}
            {studio && (
              <button
                aria-label="Productions"
                title="Productions"
                disabled={recording}
                onClick={() => {
                  play(false);
                  speech.current?.stop();
                  showTools(false);
                  studio.openLibrary();
                }}
              >
                <FolderOpen />
                <span>Productions</span>
              </button>
            )}
            <button
              aria-label="Edit score"
              disabled={recording}
              onClick={() => {
                play(false);
                speech.current?.stop();
                edit(true);
              }}
            >
              <Pencil /> <span>Edit score</span>
            </button>
            {studio && (
              <button
                aria-label="Rehearse"
                title="Rehearse"
                disabled={recording}
                onClick={() => {
                  play(false);
                  speech.current?.stop();
                  setReportError('');
                  showReport(true);
                  showTools(false);
                }}
              >
                <Timer />
                <span>Rehearse</span>
              </button>
            )}
            <div className="k-menu-host">
              <button
                aria-expanded={tools}
                disabled={recording}
                aria-label="Show files"
                title="Show files"
                onClick={() => showTools(!tools)}
              >
                <ArrowDownToLine />
              </button>
              {tools && (
                <div className="k-menu">
                  <button onClick={() => void exportShow()}>
                    <ArrowDownToLine />
                    Export playable HTML
                  </button>
                  <button
                    onClick={() => {
                      download(
                        JSON.stringify(score, null, 2),
                        'application/json',
                        slug + '.json',
                      );
                      showTools(false);
                    }}
                  >
                    <FileJson />
                    Export score JSON
                  </button>
                  <button
                    onClick={() => {
                      download(
                        authorBrief(score),
                        'text/markdown',
                        slug + '-brief.md',
                      );
                      showTools(false);
                    }}
                  >
                    <Pencil />
                    Export AI brief
                  </button>
                  <button
                    onClick={() => {
                      file.current?.click();
                      showTools(false);
                    }}
                  >
                    <ArrowUpFromLine />
                    Import production
                  </button>
                  {!embedded && (
                    <a href="?surface=engine">
                      <Clapperboard />
                      Visual engine
                    </a>
                  )}
                </div>
              )}
            </div>
            <button
              className="k-primary"
              disabled={recording}
              onClick={() => void enter()}
            >
              <Maximize2 />
              Present
            </button>
          </div>
        </header>
      )}
      <div className="k-work">
        <div className="k-screen">
          {!audience && (
            <div className="k-heading">
              <div>
                <span className="k-kicker">
                  {recording && session.current ? (
                    <RunClock started={session.current.started} />
                  ) : (
                    'Motion keynote'
                  )}
                </span>
                <h2>{score.title}</h2>
              </div>
              {recording ? (
                <button
                  className="studio-finish"
                  onClick={() => void finishRehearsal()}
                >
                  <Square />
                  Finish rehearsal
                </button>
              ) : (
                <span className="k-format">
                  16:9 &nbsp; / &nbsp; {clock(total)}
                </span>
              )}
            </div>
          )}
          <Stage score={score} index={index} />
          {!audience && (
            <>
              <div className="k-transport">
                <div>{transport}</div>
                <span>
                  {clock(Math.floor(offset + elapsed))}{' '}
                  <small>/ {clock(total)}</small>
                </span>
                <progress
                  max={total}
                  value={offset + elapsed}
                  aria-label="Show progress"
                />
                <button
                  title="Restart show"
                  aria-label="Restart show"
                  onClick={() => {
                    play(false);
                    go(0);
                  }}
                >
                  <RotateCcw />
                </button>
              </div>
              <div className="k-notes">
                <span className="k-kicker">Speaker notes</span>
                <p>{scene.notes}</p>
              </div>
            </>
          )}
        </div>
        {!audience && (
          <aside className="k-run">
            <div className="k-run-head">
              <strong>Show score</strong>
              <small>{ordinal(score.scenes.length - 1)} scenes</small>
            </div>
            <nav aria-label="Scenes">
              {score.scenes.map((s, i) => (
                <button
                  className={'k-scene-btn' + (index === i ? ' selected' : '')}
                  key={i}
                  aria-current={index === i ? 'step' : undefined}
                  onClick={() => go(i)}
                >
                  <Thumbnail scene={s} />
                  <span>
                    <small>Scene {ordinal(i)}</small>
                    <b>{s.name}</b>
                  </span>
                  <small>{clock(s.seconds)}</small>
                </button>
              ))}
            </nav>
            <div className="k-live">
              <div>
                <span className="k-kicker">Live cue</span>
                <button
                  aria-pressed={mic}
                  aria-label={mic ? 'Stop microphone' : 'Start microphone'}
                  title={mic ? 'Stop microphone' : 'Start microphone'}
                  onClick={toggleMic}
                >
                  {mic ? <Mic /> : <MicOff />}
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  cue(input);
                }}
              >
                <input
                  aria-label="Spoken cue"
                  placeholder="Type a spoken cue"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
                <button title="Send cue" aria-label="Send cue">
                  <CornerDownLeft />
                </button>
              </form>
              <p>
                Next cue &nbsp;“
                {score.scenes[Math.min(index + 1, score.scenes.length - 1)].cue}
                ”
              </p>
              {interruption && (
                <button onClick={() => cue('back to the story')}>
                  <ArrowLeft />
                  Back to the story
                </button>
              )}
              {status && <p role="status">{status}</p>}
            </div>
          </aside>
        )}
      </div>
      {audience && (
        <div
          className={'k-audience-controls' + (chrome ? ' awake' : '')}
          onFocus={wake}
        >
          {transport}
          {liveControl}
          <button
            aria-label={mic ? 'Stop microphone' : 'Start microphone'}
            title="Microphone"
            onClick={toggleMic}
          >
            {mic ? <Mic /> : <MicOff />}
          </button>
          <button
            title="Return to studio"
            aria-label="Return to studio"
            onClick={leave}
          >
            <Minimize2 />
          </button>
          {interruption && (
            <button
              title="Back to the story"
              aria-label="Back to the story"
              onClick={() => cue('back to the story')}
            >
              <ArrowRight />
            </button>
          )}
          {status && <small role="status">{status}</small>}
        </div>
      )}
      <input
        hidden
        type="file"
        accept=".json,.html,application/json,text/html"
        ref={file}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const imported = await readProductionFile(f);
            if (studio) await studio.create(imported);
            else await apply(imported, 0);
          } catch (err) {
            setStatus(String(err));
          }
        }}
      />
      {editing && (
        <ScoreEditor
          score={score}
          index={index}
          close={() => edit(false)}
          save={apply}
          fork={studio?.create}
        />
      )}
      {report && (
        <RehearsalReport
          score={score}
          take={lastTake}
          busy={reportBusy}
          error={reportError}
          close={() => showReport(false)}
          start={startRehearsal}
          adopt={() => void adoptTimings()}
        />
      )}
    </main>
  );
}

function RunClock({ started }: { started: number }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(
      () => setSeconds(Math.floor((performance.now() - started) / 1000)),
      250,
    );
    return () => clearInterval(timer);
  }, [started]);
  return <>Rehearsal · {clock(seconds)}</>;
}
