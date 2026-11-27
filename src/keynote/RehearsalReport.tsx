import { Check, Play, X } from 'lucide-react';
import { clock, type Score } from './score';
import { timingsFit, type Take } from './rehearsal';

export function RehearsalReport({
  score,
  take,
  error,
  busy,
  close,
  start,
  adopt,
}: {
  score: Score;
  take?: Take;
  error: string;
  busy: boolean;
  close: () => void;
  start: () => void;
  adopt: () => void;
}) {
  const fits = take && timingsFit(score, take);
  return (
    <dialog
      className="k-dialog studio-report"
      aria-label="Rehearsal"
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
          <span className="k-kicker">{score.title}</span>
          <h2>Rehearsal</h2>
        </div>
        <button aria-label="Close rehearsal" disabled={busy} onClick={close}>
          <X />
        </button>
      </header>
      {take ? (
        <>
          <p>Last run · {new Date(take.finished).toLocaleString()}</p>
          <div className="studio-totals">
            <div>
              <small>On stage</small>
              <strong>
                {clock(
                  Math.round(
                    take.scenes.reduce((n, s) => n + s.milliseconds, 0) / 1000,
                  ),
                )}
              </strong>
            </div>
            <div>
              <small>Scenes visited</small>
              <strong>
                {take.scenes.filter((s) => s.visits).length} /{' '}
                {take.scenes.length}
              </strong>
            </div>
            <div>
              <small>Cues matched</small>
              <strong>{take.scenes.filter((s) => s.heard).length}</strong>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Scene</th>
                <th>Planned</th>
                <th>Actual</th>
                <th>Cue</th>
              </tr>
            </thead>
            <tbody>
              {take.scenes.map((s, i) => (
                <tr key={i}>
                  <td>{s.name}</td>
                  <td>{clock(s.planned)}</td>
                  <td>
                    {s.visits ? clock(Math.round(s.milliseconds / 1000)) : '—'}
                  </td>
                  <td>{s.heard ? 'Matched' : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            {take.unmatched} unmatched inputs.{' '}
            {fits
              ? 'Apply measured times to visited scenes.'
              : 'Rehearse the revised scene order to update timings.'}
          </p>
        </>
      ) : (
        <>
          <p>Run the score at your speaking pace. Advance by cue or by hand.</p>
          <table>
            <thead>
              <tr>
                <th>Scene</th>
                <th>Spoken cue</th>
              </tr>
            </thead>
            <tbody>
              {score.scenes.map((s, i) => (
                <tr key={i}>
                  <td>{s.name}</td>
                  <td>{s.cue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <footer>
        {take && (
          <button disabled={!fits || busy} onClick={adopt}>
            <Check />
            Apply timings
          </button>
        )}
        <button className="k-primary" disabled={busy} onClick={start}>
          <Play />
          Start run
        </button>
      </footer>
    </dialog>
  );
}
