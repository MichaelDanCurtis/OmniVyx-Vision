import { describe, expect, it } from 'vitest';
import { defaultScore, outlineScore, readScore } from './score';
import { Rehearsal, useTimings } from './rehearsal';
import nightglass from './nightglass.json';

describe('production workflow', () => {
  it('loads Nightglass and builds an editable score from the actual story beats', () => {
    expect(readScore(JSON.stringify(nightglass)).scenes).toHaveLength(4);
    const story = {
      audience: 'Film crew',
      takeaway: 'See the ring plane',
      direction: 'Low angle',
    };
    const score = outlineScore(
      'Flyby',
      'Meridian',
      story,
      'First light\n\nInside the rings',
      'approach',
    );
    expect(score.story).toEqual(story);
    expect(score.scenes.map((s) => s.cue)).toEqual([
      'First light',
      'Inside the rings',
    ]);
    expect(() =>
      outlineScore('Flyby', '', story, 'same\nSame!', 'field'),
    ).toThrow(/distinct/);
  });
  it('accumulates visits with monotonic time and updates only rehearsed scenes', () => {
    const run = new Rehearsal(defaultScore, 100);
    run.visit(1, 2100);
    run.visit(1, 2200);
    run.visit(0, 5100);
    run.scenes[1].heard = true;
    const take = run.finish(6250, 10000);
    expect(take.scenes[0]).toMatchObject({ visits: 2, milliseconds: 3150 });
    expect(take.scenes[1]).toMatchObject({
      visits: 1,
      milliseconds: 3000,
      heard: true,
    });
    const updated = useTimings(defaultScore, take);
    expect(updated.scenes.slice(0, 3).map((s) => s.seconds)).toEqual([
      3,
      3,
      defaultScore.scenes[2].seconds,
    ]);
    expect(() =>
      useTimings(
        { ...defaultScore, scenes: defaultScore.scenes.slice(1) },
        take,
      ),
    ).toThrow(/changed/);
  });
});
