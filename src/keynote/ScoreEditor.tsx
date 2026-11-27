import { useRef, useState } from 'react';
import { X, Upload, ArrowUp, ArrowDown, Plus, Minus } from 'lucide-react';
import {
  defaultScore,
  looks,
  cameraMoves,
  readScore,
  type Score,
  type Scene,
} from './score';

export function ScoreEditor({
  score,
  index,
  close,
  save,
  fork,
}: {
  score: Score;
  index: number;
  close: () => void;
  save: (s: Score, selected: number) => Promise<void>;
  fork?: (s: Score) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Score>(() => structuredClone(score));
  const [i, select] = useState(index);
  const [err, error] = useState('');
  const s = draft.scenes[i];
  const chartRows = (scene: Scene) =>
    (scene.series ?? defaultScore.scenes[3].series!).map((p) => ({
      label: p.label,
      value: String(p.value),
    }));
  const [rows, setRows] = useState(() => chartRows(s));
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const update = (change: Partial<Scene>) =>
    setDraft((d) => ({
      ...d,
      scenes: d.scenes.map((v, n) => (i === n ? { ...v, ...change } : v)),
    }));
  const fields = (next: Score, n: number) => {
    setDraft(next);
    select(n);
    setRows(chartRows(next.scenes[n]));
    error('');
  };
  function withChart() {
    const next = structuredClone(draft);
    if (s.art === 'chart')
      next.scenes[i].series = rows.map((p) => ({
        label: p.label,
        value: p.value.trim() ? Number(p.value) : NaN,
      }));
    return next;
  }
  const attempt = (fn: () => void) => {
    try {
      fn();
      error('');
    } catch (e) {
      error(e instanceof Error ? e.message : 'Check this score.');
    }
  };
  async function commit(copy = false) {
    setSaveFailed(false);
    error('');
    let result: Score;
    try {
      result = readScore(JSON.stringify(withChart()));
    } catch (e) {
      error(String(e));
      return;
    }
    setBusy(true);
    try {
      if (copy && fork)
        await fork({ ...result, title: result.title + ' (copy)' });
      else await save(result, i);
    } catch (e) {
      setSaveFailed(true);
      error(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  function move(step: number) {
    const next = withChart(),
      dest = i + step;
    [next.scenes[i], next.scenes[dest]] = [next.scenes[dest], next.scenes[i]];
    fields(next, dest);
  }
  function attach(file: File | undefined, kind: 'image' | 'video') {
    if (!file) return;
    const max = kind === 'image' ? 8 : 64;
    if (file.size > max * 1024 * 1024) {
      error('Choose a file under ' + max + ' MB.');
      return;
    }
    setBusy(true);
    error('');
    const reader = new FileReader();
    reader.onload = () =>
      update(
        kind === 'image'
          ? { image: String(reader.result), video: undefined }
          : { video: String(reader.result) },
      );
    reader.onerror = () => error('Could not read the selected file.');
    reader.onloadend = () => setBusy(false);
    reader.readAsDataURL(file);
  }
  return (
    <dialog
      className="k-dialog"
      ref={(el) => {
        dialog.current = el;
        if (el && !el.open) el.showModal();
      }}
      onCancel={(e) => {
        if (busy) e.preventDefault();
        else close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void commit();
        }}
      >
        <fieldset className="studio-editor-fields" disabled={busy}>
          <header>
            <h2>Edit score</h2>
            <button type="button" aria-label="Close editor" onClick={close}>
              <X />
            </button>
          </header>
          <div className="k-editor-grid">
            <label>
              Show title
              <input
                required
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <label>
              Brand
              <input
                value={draft.brand}
                onChange={(e) => setDraft({ ...draft, brand: e.target.value })}
              />
            </label>
            <details className="k-wide studio-brief">
              <summary>Story brief</summary>
              {(['audience', 'takeaway', 'direction'] as const).map((key) => (
                <label key={key}>
                  {key === 'direction'
                    ? 'Visual direction'
                    : key === 'audience'
                      ? 'Audience'
                      : 'Takeaway'}
                  <input
                    value={draft.story?.[key] ?? ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        story: {
                          audience: '',
                          takeaway: '',
                          direction: '',
                          ...draft.story,
                          [key]: e.target.value,
                        },
                      })
                    }
                  />
                </label>
              ))}
            </details>
            <label>
              Scene
              <select
                value={i}
                onChange={(e) =>
                  attempt(() => fields(withChart(), Number(e.target.value)))
                }
              >
                {draft.scenes.map((v, n) => (
                  <option key={n} value={n}>
                    {n + 1}. {v.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Scene name
              <input
                required
                value={s.name}
                onChange={(e) => update({ name: e.target.value })}
              />
            </label>
            <label>
              Art direction
              <select
                value={s.art}
                onChange={(e) =>
                  update({
                    art: e.target.value as Scene['art'],
                    image: undefined,
                    video: undefined,
                    unit: s.unit ?? '$M',
                  })
                }
              >
                {looks.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Duration (seconds)
              <input
                type="number"
                required
                min="1"
                max="600"
                value={s.seconds || ''}
                onChange={(e) => update({ seconds: Number(e.target.value) })}
              />
            </label>
            <label>
              Headline
              <textarea
                required
                rows={2}
                value={s.title}
                onChange={(e) => update({ title: e.target.value })}
              />
            </label>
            <label>
              Caption
              <textarea
                rows={2}
                value={s.caption}
                onChange={(e) => update({ caption: e.target.value })}
              />
            </label>
            <label className="k-wide">
              Spoken cue
              <input
                required
                value={s.cue}
                onChange={(e) => update({ cue: e.target.value })}
              />
            </label>
            <label className="k-wide">
              Speaker notes
              <textarea
                rows={3}
                value={s.notes}
                onChange={(e) => update({ notes: e.target.value })}
              />
            </label>
            {s.art === 'chart' ? (
              <>
                <label>
                  Units
                  <input
                    value={s.unit ?? ''}
                    onChange={(e) => update({ unit: e.target.value })}
                  />
                </label>
                <div className="k-wide studio-chart-rows">
                  {rows.map((p, n) => (
                    <div key={n}>
                      <label>
                        Label {n + 1}
                        <input
                          required
                          value={p.label}
                          onChange={(e) =>
                            setRows(
                              rows.map((v, j) =>
                                j === n ? { ...v, label: e.target.value } : v,
                              ),
                            )
                          }
                        />
                      </label>
                      <label>
                        Value {n + 1}
                        <input
                          required
                          type="number"
                          min="0"
                          step="any"
                          value={p.value}
                          onChange={(e) =>
                            setRows(
                              rows.map((v, j) =>
                                j === n ? { ...v, value: e.target.value } : v,
                              ),
                            )
                          }
                        />
                      </label>
                      <button
                        type="button"
                        disabled={rows.length <= 2}
                        title="Remove point"
                        aria-label={'Remove point ' + (n + 1)}
                        onClick={() => setRows(rows.filter((_, j) => j !== n))}
                      >
                        <Minus />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={rows.length >= 8}
                    onClick={() => setRows([...rows, { label: '', value: '' }])}
                  >
                    <Plus />
                    Data point
                  </button>
                </div>
              </>
            ) : (
              s.art !== 'signal' && (
                <>
                  <label className="k-wide">
                    Camera movement
                    <select
                      value={s.camera ?? ''}
                      onChange={(e) =>
                        update({
                          camera: (e.target.value ||
                            undefined) as Scene['camera'],
                        })
                      }
                    >
                      <option value="">Art preset</option>
                      {cameraMoves.map((move) => (
                        <option key={move} value={move}>
                          {move.replace('-', ' ')}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="k-wide">
                    Replace artwork
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={(e) => attach(e.target.files?.[0], 'image')}
                    />
                  </label>
                  <label className="k-wide">
                    Motion loop · MP4
                    <input
                      type="file"
                      accept="video/mp4"
                      onChange={(e) => attach(e.target.files?.[0], 'video')}
                    />
                  </label>
                  {(s.image || s.video) && (
                    <button
                      type="button"
                      onClick={() =>
                        update({ image: undefined, video: undefined })
                      }
                    >
                      Restore preset artwork
                    </button>
                  )}
                </>
              )
            )}
          </div>
          {err && <p role="alert">{err}</p>}
          {saveFailed && fork && (
            <button type="button" onClick={() => void commit(true)}>
              Save as new production
            </button>
          )}
          <footer>
            <button
              type="button"
              title="Move scene earlier"
              aria-label="Move scene earlier"
              disabled={i === 0}
              onClick={() => attempt(() => move(-1))}
            >
              <ArrowUp />
            </button>
            <button
              type="button"
              title="Move scene later"
              aria-label="Move scene later"
              disabled={i === draft.scenes.length - 1}
              onClick={() => attempt(() => move(1))}
            >
              <ArrowDown />
            </button>
            <button
              type="button"
              disabled={draft.scenes.length >= 40}
              onClick={() =>
                attempt(() => {
                  const next = withChart();
                  next.scenes.splice(i + 1, 0, {
                    ...next.scenes[i],
                    name: 'New scene',
                    cue: 'new cue ' + (next.scenes.length + 1),
                  });
                  fields(next, i + 1);
                })
              }
            >
              Add scene
            </button>
            <button
              type="button"
              disabled={draft.scenes.length === 1}
              onClick={() => {
                const next = structuredClone(draft);
                next.scenes.splice(i, 1);
                fields(next, Math.min(i, next.scenes.length - 1));
              }}
            >
              Remove
            </button>
            <button className="k-primary" type="submit">
              <Upload size={15} />
              Apply score
            </button>
          </footer>
        </fieldset>
      </form>
    </dialog>
  );
}
