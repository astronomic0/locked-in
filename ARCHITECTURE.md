# Architecture

Plain JavaScript, Three.js, Vite, Electron. One codebase for the Mac app and the web.

- `src/core/`: pure logic, no DOM or Three.js, tested in `tests/`. All tunable numbers are in `config.js`.
- `src/game/`: pointer lock (`input.js`) and the Three.js room (`room.js`).
- `src/ui/`: debug overlay and progress chart.
- `src/storage/`: saved runs (IndexedDB). `core/records.js` defines and validates them.
- Ranks and streaks (`core/ranks.js`, `core/streak.js`) are worked out from saved runs, never stored.
- Look settings are read by `core/look.js`; `ui/crosshair.js` and `game/sound.js` apply them. Hit tests never see them.
- `src/main.js`: screens, input events and the frame loop.
- Builds: `vite build` makes the web app (with a service worker), `--mode desktop` the Electron page.
  A version tag builds the `.dmg`, publishes the release and then deploys the web app.
- `apps/desktop/main.cjs`: Electron window. Only the pointer lock permission is allowed.

A run: `run.js` keeps time from event and clock timestamps, and `modes.js` puts the five modes behind one shape.
Each mode has its own file; `spawn.js`, `geometry.js`, `movement.js`, `shots.js` and `score.js` are shared rules.
Moving targets and tracking time run in fixed 2 ms steps, advanced before each mouse move is applied. The frame loop only draws and updates the HUD.

2D reuses every mode: the view is a cursor on the target plane (`view.flat`), `geometry.js` answers in
the same terms, and `flat.js` handles cursor movement. The room is hidden and drawn straight on.

Input: each `mousemove` under pointer lock updates the view at once (counts x degrees per count, no smoothing).
The frame loop only reads the view. Raw input is reported as on only when a Chromium browser accepts
`unadjustedMovement`. Settings are kept in `localStorage`.
