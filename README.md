# OmniVyx Vision

OmniVyx Vision is a live, AI-directed visual performance environment. A presenter and an AI co-author, rehearse, and perform a scored cinematic show together.

## Resonance

The default studio opens a two-minute motion keynote with six authored scenes. **Present** enters the audience view. Arrow keys move between cues. Space starts or pauses the timed sequence. Escape returns to the studio. A forecast can be summoned with “show the numbers” and dismissed with “back to the story.” The figures are illustrative. Microphone cues use the browser's speech recognition service when available. Typed cues use the same phrase matcher.

Use **Edit score** to change the copy, notes, artwork, timing, chart values or cue phrases. The files menu exports the editable JSON, an AI production brief, and a standalone HTML show. Open the HTML to watch the timed sequence. Return to its studio to edit or present manually. The media and player are embedded for offline playback.

For a new production, start with `src/keynote/resonance.json`. A score can reference local PNG, JPEG, WebP or SVG artwork with `imageFile`, plus a looping MP4 with `videoFile`. Paths resolve relative to the score. Pack the show from the project root:

```bash
npm run show:pack -- --score /path/to/show.json --out /path/to/keynote.html
```

The built-in motion plates can be reproduced with `uv run --with numpy --with opencv-python-headless python scripts/animate-plates.py` and FFmpeg. The previous WebGL stage and presenter kernel are available from the studio's files menu.

The current prototype focuses on a presenter-first motion deck and the next major proof: a premium WebGL visual engine that treats video, 3D depth, generated motion loops, and dynamic overlays as controllable stage assets.

## Current Shape

- Tauri 2 native presenter shell with a Rust Presenter Kernel.
- Vite, React, and TypeScript authoring/stage surface.
- Text/voice cue simulation plus low-latency level, peak, emphasis, and cadence response.
- Typed native signal intake for transcripts, intent candidates, holds, resumes, and manual cues.
- Design specs for the presenter MVP and visual engine proof.
- Local reference experiments are intentionally ignored from git.

## Scripts

```bash
pnpm install
pnpm test -- --run
pnpm build
pnpm dev -- --port 5173
pnpm native:check
pnpm desktop:dev
pnpm desktop:build
```

## Visual Engine Direction

The current proof is a `LaunchStage` scene with WebGL depth, video-as-stage-object, cinematic motion, seven authored transition and settled-scene signatures, dynamic chart summon, and named stage events driven by transcript intent. The native Presenter Kernel is the attachment point for Apple speech recognition, local semantic scoring, and deterministic show arbitration.
