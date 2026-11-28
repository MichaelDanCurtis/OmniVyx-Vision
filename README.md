# OmniVyx Vision

## Live direction with Codex

With Nightglass open, ask Codex to pair the stage and give you a closer shot of the rings. Open the returned private link in the show window once. Codex can inspect the score, hold a scene, change its artwork framing and undo recent framing changes. Studio saves each accepted edit to the production library. For a standalone HTML show, export playable HTML from its studio to keep the edited copy.

Register the local MCP server on macOS or Linux after installing the project dependencies:

```sh
codex mcp add omnivyx -- "$(command -v node)" "$PWD/mcp/server.mjs"
```

The stdio server starts a shared loopback stage relay on demand. It uses a private Unix socket in `~/.omnivyx` for local control and port `47361` for paired players. Separate Codex clients can direct the same window. An unpaired portable show runs offline. Use **Disconnect live director** in the transport or studio to detach a window.

The tools are `pair_stage`, `list_stages`, `inspect_stage`, `preview_scene`, `frame_shot` and `undo_framing`. Use the exact cue and score version returned by inspection. Zoom runs from 1 to 3; the focal coordinates run from 0 to 1. Frame edits preserve the playhead by default. Set `reveal` to bring the edited scene on stage and hold it. The reply comes from the player after it applies the change. An acknowledgement timeout calls for fresh inspection.

For a task already open during installation, `node mcp/call.mjs list_stages` uses the same MCP transport. A Studio URL with `?production=nightglass&view=stage` opens directly in audience view. Standalone files made before live direction was added need one rebuild with `show:pack` before pairing.

OmniVyx Vision is a live, AI-directed visual performance environment. A presenter and an AI co-author, rehearse, and perform a scored cinematic show together.

## Resonance

**Productions** opens the device library. It starts with Resonance and Nightglass, a fictional ring-plane flyby. A new production turns a story brief and one headline per line into an editable score. The editor supports scene reordering, chart rows, artwork and MP4 loops. Projects are saved to IndexedDB in the browser profile or desktop app. The previous single draft is migrated on first open. Files exported from the studio are independent backups.

**Rehearse** starts a presenter-paced run. Use the usual manual, typed or spoken cues, then finish the run to see time spent in each scene and which cues matched. Applying timings updates visited scenes. The studio remembers the latest finished run for each production.

For AI co-authoring, export the production brief, develop the score and media with Codex, then use the packer below. **Import production** accepts the resulting playable HTML with its embedded artwork or a score JSON. Each import creates its own project.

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
pnpm exec playwright install chromium
pnpm test:studio
pnpm build
pnpm dev -- --port 5173
pnpm native:check
pnpm desktop:dev
pnpm desktop:build
```

## Visual Engine Direction

The current proof is a `LaunchStage` scene with WebGL depth, video-as-stage-object, cinematic motion, seven authored transition and settled-scene signatures, dynamic chart summon, and named stage events driven by transcript intent. The native Presenter Kernel is the attachment point for Apple speech recognition, local semantic scoring, and deterministic show arbitration.
