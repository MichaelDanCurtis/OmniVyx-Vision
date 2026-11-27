import type { Score } from './score';

export interface RehearsalScene {
  name: string;
  cue: string;
  planned: number;
  milliseconds: number;
  visits: number;
  heard: boolean;
}
export interface Take {
  finished: number;
  unmatched: number;
  scenes: RehearsalScene[];
}
export class Rehearsal {
  readonly scenes: RehearsalScene[];
  unmatched = 0;
  private current = 0;
  readonly started: number;
  constructor(
    score: Score,
    private since: number,
  ) {
    this.started = since;
    this.scenes = score.scenes.map((s, i) => ({
      name: s.name,
      cue: s.cue,
      planned: s.seconds,
      milliseconds: 0,
      visits: i === 0 ? 1 : 0,
      heard: false,
    }));
  }
  visit(next: number, now: number) {
    if (next === this.current) return;
    this.scenes[this.current].milliseconds += Math.max(0, now - this.since);
    this.since = now;
    this.current = next;
    this.scenes[next].visits++;
  }
  finish(now: number, finished = Date.now()): Take {
    const scenes = this.scenes.map((s) => ({ ...s }));
    scenes[this.current].milliseconds += Math.max(0, now - this.since);
    return { scenes, unmatched: this.unmatched, finished };
  }
}
export function timingsFit(score: Score, take: Take) {
  return (
    score.scenes.length === take.scenes.length &&
    score.scenes.every(
      (s, i) => s.cue === take.scenes[i].cue && s.name === take.scenes[i].name,
    )
  );
}
export function useTimings(score: Score, take: Take): Score {
  if (!timingsFit(score, take))
    throw Error(
      'The scene order or cues have changed. Rehearse the current score first.',
    );
  return {
    ...score,
    scenes: score.scenes.map((s, i) => {
      const observed = take.scenes[i];
      return observed.visits
        ? {
            ...s,
            seconds: Math.min(
              600,
              Math.max(1, Math.round(observed.milliseconds / 1000)),
            ),
          }
        : s;
    }),
  };
}
