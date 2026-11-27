import { useEffect, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  Clapperboard,
  Copy,
  Plus,
  X,
} from 'lucide-react';
import { Keynote } from './Keynote';
import { plates } from './Stage';
import {
  archiveProduction,
  catalog,
  loadActive,
  saveProduction,
  selectProduction,
  type Production,
  type ProductionCard,
} from './productions';
import {
  clock,
  outlineScore,
  type Look,
  type Score,
  type Story,
} from './score';
import type { Take } from './rehearsal';

export function ProductionStudio() {
  const [project, setProject] = useState<Production | null>(null);
  const [library, showLibrary] = useState(false);
  const [generation, reopen] = useState(0);
  const [failure, setFailure] = useState('');
  useEffect(() => {
    let alive = true;
    const requested = new URL(location.href).searchParams.get('production');
    (requested
      ? selectProduction(requested).catch(() => loadActive())
      : loadActive()
    )
      .then((p) => {
        if (alive) setProject(p);
      })
      .catch(() => {
        if (alive)
          setFailure(
            'Device library unavailable. Export your show to keep a copy.',
          );
      });
    return () => {
      alive = false;
    };
  }, []);
  function open(p: Production) {
    const url = new URL(location.href);
    if (url.searchParams.has('production')) {
      url.searchParams.set('production', p.id);
      history.replaceState(null, '', url);
    }
    setProject(p);
    reopen((n) => n + 1);
    showLibrary(false);
  }
  async function create(score: Score) {
    open(await saveProduction(score));
  }
  async function save(score: Score, take?: Take) {
    if (!project) throw Error('Open a production first.');
    setProject(await saveProduction(score, project, take));
  }
  if (failure)
    return (
      <>
        <div className="studio-warning" role="alert">
          {failure}
        </div>
        <Keynote />
      </>
    );
  if (!project)
    return (
      <main className="k-shell studio-loading">Opening motion studio…</main>
    );
  return (
    <>
      <Keynote
        key={project.id + '-' + generation}
        studio={{ project, create, save, openLibrary: () => showLibrary(true) }}
      />
      {library && (
        <Library
          current={project}
          close={() => showLibrary(false)}
          open={async (id) => open(await selectProduction(id))}
          create={create}
        />
      )}
    </>
  );
}

function Library({
  current,
  close,
  open,
  create,
}: {
  current: Production;
  close: () => void;
  open: (id: string) => Promise<void>;
  create: (score: Score) => Promise<void>;
}) {
  const [cards, setCards] = useState<ProductionCard[]|null>(null);
  const [mode, setMode] = useState<'library' | 'new'>('library');
  const [archived, setArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState('');
  const [story, setStory] = useState<Story>({
    audience: '',
    takeaway: '',
    direction: '',
  });
  const [outline, setOutline] = useState('');
  const [look, setLook] = useState<Look>('resonance');
  useEffect(() => {
    catalog()
      .then(setCards)
      .catch((e) => setError(String(e)));
  }, []);
  async function act(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      className="k-dialog studio-library"
      aria-label="Productions"
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={(e) => {
        if (busy) e.preventDefault();
        else close();
      }}
    >
      <header>
        <div>
          <span className="k-kicker">Motion studio</span>
          <h2>{mode === 'new' ? 'New production' : 'Productions'}</h2>
        </div>
        <button aria-label="Close productions" disabled={busy} onClick={close}>
          <X />
        </button>
      </header>
      {mode === 'library' ? (
        <>
          <div className="studio-library-tools">
            <div className="studio-tabs">
              {[false, true].map((a) => (
                <button
                  key={String(a)}
                  aria-pressed={archived === a}
                  onClick={() => setArchived(a)}
                >
                  {a ? 'Archived' : 'On this device'}
                </button>
              ))}
            </div>
            <button className="k-primary" onClick={() => setMode('new')}>
              <Plus />
              New production
            </button>
          </div>
          <div className="studio-productions" aria-busy={!cards&&!error}>
            {cards===null&&!error&&<p>Loading productions…</p>}
            {cards
              ?.filter((c) => c.archived === archived)
              .map((c) => (
                <article key={c.id}>
                  <button
                    className="studio-project"
                    aria-label={'Open ' + c.title}
                    disabled={busy || archived}
                    onClick={() => void act(() => open(c.id))}
                  >
                    <span className="studio-poster">
                      {!c.customArt && plates[c.art] ? (
                        <img src={plates[c.art]} alt="" />
                      ) : (
                        <Clapperboard />
                      )}
                    </span>
                    <span>
                      <small>{c.brand}</small>
                      <b>{c.title}</b>
                      <small>
                        {c.scenes} scenes &nbsp;·&nbsp; {clock(c.seconds)}
                      </small>
                    </span>
                  </button>
                  {current.id === c.id ? (
                    <button
                      disabled={busy}
                      title="Duplicate production"
                      aria-label={'Duplicate ' + c.title}
                      onClick={() =>
                        void act(() =>
                          create({
                            ...current.score,
                            title: current.score.title + ' (copy)',
                          }),
                        )
                      }
                    >
                      <Copy />
                    </button>
                  ) : (
                    <button
                      disabled={busy}
                      title={
                        archived ? 'Restore production' : 'Archive production'
                      }
                      aria-label={
                        (archived ? 'Restore ' : 'Archive ') + c.title
                      }
                      onClick={() =>
                        void act(async () => {
                          await archiveProduction(c.id, !archived);
                          setCards(await catalog());
                        })
                      }
                    >
                      {archived ? <ArchiveRestore /> : <Archive />}
                    </button>
                  )}
                </article>
              ))}
          </div>
          {cards&&!cards.some((c) => c.archived === archived) && (
            <p>No {archived ? 'archived ' : ''}productions.</p>
          )}
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void act(() =>
              create(outlineScore(title, brand, story, outline, look)),
            );
          }}
        >
          <div className="k-editor-grid">
            <label>
              Production title
              <input
                autoFocus
                required
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              Brand
              <input value={brand} onChange={(e) => setBrand(e.target.value)} />
            </label>
            <label>
              Audience
              <input
                value={story.audience}
                onChange={(e) =>
                  setStory({ ...story, audience: e.target.value })
                }
              />
            </label>
            <label>
              Takeaway
              <input
                value={story.takeaway}
                onChange={(e) =>
                  setStory({ ...story, takeaway: e.target.value })
                }
              />
            </label>
            <label className="k-wide">
              Visual direction
              <input
                value={story.direction}
                onChange={(e) =>
                  setStory({ ...story, direction: e.target.value })
                }
              />
            </label>
            <label className="k-wide">
              Scene outline · one headline per line
              <textarea
                required
                rows={4}
                value={outline}
                onChange={(e) => setOutline(e.target.value)}
                placeholder={'First light\nThe instrument\nWhat we saw'}
              />
            </label>
            <fieldset className="k-wide studio-looks">
              <legend>Opening artwork</legend>
              {(['resonance', 'approach', 'field', 'aperture'] as Look[]).map(
                (art) => (
                  <label key={art}>
                    <input
                      type="radio"
                      name="opening"
                      value={art}
                      checked={look === art}
                      onChange={() => setLook(art)}
                    />
                    <img src={plates[art]} alt="" />
                    <span>{art}</span>
                  </label>
                ),
              )}
            </fieldset>
          </div>
          <footer>
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode('library')}
            >
              <ArrowLeft />
              Library
            </button>
            <button type="submit" disabled={busy} className="k-primary">
              Create score
              <ArrowRight />
            </button>
          </footer>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}
