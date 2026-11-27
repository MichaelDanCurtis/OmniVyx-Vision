import base from './resonance.json';
import { normalizePhrase } from '../domain/cueEngine';

export const looks = [
  'resonance',
  'signal',
  'aperture',
  'chart',
  'field',
  'coda',
] as const;
export type Look = (typeof looks)[number];
export interface Scene {
  name: string;
  art: Look;
  title: string;
  caption: string;
  cue: string;
  notes: string;
  seconds: number;
  image?: string;
  video?: string;
  series?: { label: string; value: number }[];
  unit?: string;
}
export interface Score {
  version: 1;
  title: string;
  brand: string;
  scenes: Scene[];
}
export const defaultScore = base as Score;
export const clock = (sec: number) =>
  Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
export const ordinal = (n: number) => String(n + 1).padStart(2, '0');

export function readScore(raw: string): Score {
  const score = JSON.parse(raw) as Score;
  if (
    score?.version !== 1 ||
    typeof score.title !== 'string' ||
    !score.title.trim() ||
    typeof score.brand !== 'string' ||
    !Array.isArray(score.scenes) ||
    !score.scenes.length ||
    score.scenes.length > 40
  )
    throw Error('Use a version 1 score with 1 to 40 scenes.');
  const cues = new Set<string>();
  for (const [i, s] of score.scenes.entries()) {
    if (
      !s ||
      !looks.includes(s.art) ||
      ![s.name, s.title, s.cue].every(
        (v) => typeof v === 'string' && v.trim(),
      ) ||
      ![s.caption, s.notes].every((v) => typeof v === 'string') ||
      !Number.isInteger(s.seconds) ||
      s.seconds < 1 ||
      s.seconds > 600
    )
      throw Error(
        'Check the title, cue and duration of scene ' + (i + 1) + '.',
      );
    const cue = normalizePhrase(s.cue);
    if ('imageFile' in s || 'videoFile' in s)
      throw Error('Pack local artwork with show:pack before importing this score, or attach the artwork in Edit score.');
    if (!cue || cues.has(cue))
      throw Error('Give each scene a distinct spoken cue.');
    cues.add(cue);
    if (
      s.image &&
      (typeof s.image !== 'string' ||
        !/^data:image\/(?:jpeg|png|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(
          s.image,
        ))
    )
      throw Error('Use an embedded PNG, JPEG, SVG or WebP for custom artwork.');
    if (
      s.video &&
      (typeof s.video !== 'string' ||
        !/^data:video\/mp4;base64,[A-Za-z0-9+/=]+$/.test(s.video))
    )
      throw Error('Use an embedded MP4 for custom motion.');
    if (
      s.art === 'chart' &&
      (!Array.isArray(s.series) ||
        s.series.length < 2 ||
        s.series.length > 8 ||
        typeof s.unit !== 'string' ||
        !s.series.every(
          (p) =>
            p &&
            typeof p.label === 'string' &&
            p.label.trim() &&
            Number.isFinite(p.value) &&
            p.value >= 0,
        ))
    )
      throw Error(
        'A chart needs a unit and 2 to 8 labeled, nonnegative values.',
      );
  }
  return score;
}

export function matchScene(transcript: string, scenes: Scene[]) {
  const line = ' ' + normalizePhrase(transcript) + ' ';
  // Prefer the most specific rehearsed phrase when cues overlap.
  return scenes
    .map((s, i) => ({ i, cue: normalizePhrase(s.cue) }))
    .sort((a, b) => b.cue.length - a.cue.length)
    .find((s) => line.includes(' ' + s.cue + ' '))?.i;
}
