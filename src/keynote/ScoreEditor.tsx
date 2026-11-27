import { useRef, useState } from 'react';
import { X, Upload } from 'lucide-react';
import {
  defaultScore,
  looks,
  readScore,
  type Score,
  type Scene,
} from './score';

export function ScoreEditor({
  score,
  index,
  close,
  save,
}: {
  score: Score;
  index: number;
  close: () => void;
  save: (s: Score) => void;
}) {
  const [draft, setDraft] = useState<Score>(() => structuredClone(score));
  const [i, select] = useState(index);
  const [err, error] = useState('');
  const s = draft.scenes[i];
  const [rows, setRows] = useState(() =>
    JSON.stringify(s.series ?? defaultScore.scenes[3].series),
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const update = (change: Partial<Scene>) =>
    setDraft((d) => ({
      ...d,
      scenes: d.scenes.map((v, n) => (i === n ? { ...v, ...change } : v)),
    }));
  const fields = (next: Score, n: number) => {
    setDraft(next);
    select(n);
    setRows(
      JSON.stringify(next.scenes[n].series ?? defaultScore.scenes[3].series),
    );
    error('');
  };
  function withChart() {
    const next = structuredClone(draft);
    if (s.art === 'chart') next.scenes[i].series = JSON.parse(rows);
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
  return (
    <dialog
      className="k-dialog"
      ref={(el) => {
        dialog.current = el;
        if (el && !el.open) el.showModal();
      }}
      onCancel={close}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          attempt(() => save(readScore(JSON.stringify(withChart()))));
        }}
      >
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
              <label>
                Chart data (JSON)
                <textarea
                  rows={4}
                  value={rows}
                  onChange={(e) => setRows(e.target.value)}
                />
              </label>
            </>
          ) : (
            s.art !== 'signal' && (
              <label className="k-wide">
                Replace artwork
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 8e6) {
                      error('Choose an image smaller than 8 MB.');
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () =>
                      update({
                        image: String(reader.result),
                        video: undefined,
                      });
                    reader.onerror = () => error('Could not read image.');
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            )
          )}
        </div>
        {err && <p role="alert">{err}</p>}
        <footer>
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
      </form>
    </dialog>
  );
}
