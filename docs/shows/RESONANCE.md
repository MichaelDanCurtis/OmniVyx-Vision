# Resonance

Open **Resonance.html** for the timed show. Open **Resonance.mp4** for a two-minute, silent 1080p screening copy. The show carries the pictures. The presenter supplies the voice.

## Perform

Space pauses or resumes the timed score. The arrow keys move between scenes. Escape opens the studio with the speaker notes. Choose **Present** to return to the audience view. To run at your own pace, pause the clock and use spoken cues or the arrows. Enable the microphone in a browser that supports speech recognition. The studio also accepts typed phrases.

| Time | Scene | Rehearsed phrase |
| --- | --- | --- |
| 0:00 | Overture | sound given form |
| 0:16 | Signal | one voice |
| 0:36 | Vision | into focus |
| 0:58 | Evidence | show the numbers |
| 1:21 | Field | to the coast |
| 1:44 | Coda | your stage |

At any point, say “show the numbers” to summon the prepared revenue chart. “Back to the story” restores the interrupted scene, time and playback state. The forecast is illustrative.

## Make another show

Give your AI collaborator the editable score and your new presentation brief. Agree on the audience, the one thing they should remember, the evidence you can show and the words you will say to summon it. Ask the collaborator to supply a revised score, 16:9 artwork and any new motion plates. The art folder contains the four generated masters and the two baked loops used in Resonance.

In the studio, the files menu imports score JSON and exports an AI brief for the current edit. Use **Edit score** to attach artwork, change the speaker notes, add scenes, update the chart or adjust timing. Export playable HTML to carry the result onto another machine.

For local artwork referenced by file path, use the project packer. Place an `imageFile` or `videoFile` field on a cinematic scene in the JSON, relative to the score file. Use JPEG, PNG, WebP or SVG for a still and MP4 for a loop. Put words and chart values in the score to keep them editable.

```sh
npm run show:pack -- --score /path/to/score.json --out /path/to/MyShow.html
```
