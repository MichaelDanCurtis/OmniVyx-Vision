import type { Score } from './score';

export function authorBrief(score: Score) {
  const handoff = {
    ...score,
    scenes: score.scenes.map(({ image, video, ...scene }, i) => ({
      ...scene,
      ...(image
        ? {
            imageFile:
              'art/scene-' +
              (i + 1) +
              '.' +
              (image.startsWith('data:image/svg')
                ? 'svg'
                : image.slice(11, image.indexOf(';'))),
          }
        : {}),
      ...(video ? { videoFile: 'art/scene-' + (i + 1) + '.mp4' } : {}),
    })),
  };
  return [
    '# ' + score.title + ' | OmniVyx production brief',
    ...(score.story
      ? [
          ['Audience', score.story.audience],
          ['Takeaway', score.story.takeaway],
          ['Visual direction', score.story.direction],
        ]
          .filter(([, value]) => value)
          .map(([label, value]) => '**' + label + '** · ' + value)
      : []),
    'Ask the presenter who is in the room, what they should remember, and what evidence supports it. Agree on a running time and one visual idea together.',
    'Return a version 1 score using the example below. Give each scene a distinct spoken cue that appears naturally in the notes. Use short headline lines separated by a newline. Set seconds to the rehearsal time. Chart values must come from the presenter or be clearly labeled illustrative.',
    'Choose resonance, aperture, field, approach, passage or coda for cinematic plates, signal for an animated waveform, and chart for a vector plot. The coda centers the title. Compose other plates with space for type at the left. Keep words and numbers in the score so the presenter can edit them.',
    'For new art, generate 16:9 plates or design an SVG. For local packing set imageFile to a relative JPEG, PNG, WebP or SVG path and optionally videoFile to a muted looping MP4. Set camera to locked, push-in, pull-out, track-left or track-right to direct a shot. The packer embeds the assets in playable HTML. Import that HTML into Productions to rehearse and revise it.',
    '## Current show',
    '~~~json',
    JSON.stringify(handoff, null, 2),
    '~~~',
  ].join('\n\n');
}
