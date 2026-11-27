import { describe, expect, it } from 'vitest';
import { defaultScore, matchScene, readScore } from './score';

describe('portable keynote scores', () => {
  it('loads the full two-minute show and routes rehearsed speech', () => {
    const score = readScore(JSON.stringify(defaultScore));
    expect(score.scenes.reduce((sec, scene) => sec + scene.seconds, 0)).toBe(
      120,
    );
    expect(matchScene("Omni, let's show the numbers.", score.scenes)).toBe(3);
    expect(
      matchScene('Let us show the numbersmanship', score.scenes),
    ).toBeUndefined();
  });
  it('rejects an ambiguous cue and a chart with missing data', () => {
    const score = structuredClone(defaultScore);
    score.scenes[2].cue = score.scenes[0].cue.toUpperCase();
    expect(() => readScore(JSON.stringify(score))).toThrow(/distinct/);
    score.scenes[2].cue = 'focus here';
    score.scenes[3].series = [];
    expect(() => readScore(JSON.stringify(score))).toThrow(/chart/);
  });
});
