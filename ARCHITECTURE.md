# Architecture

Plain JavaScript, Three.js, Vite, Electron. One codebase for the Mac app and the web.

- `src/core/`: pure logic, no DOM or Three.js, tested in `tests/`. All tunable numbers are in `config.js`.
- `src/game/`: pointer lock (`input.js`) and the Three.js room (`room.js`).
- `src/ui/`: debug overlay.
- `src/main.js`: screens, input events and the frame loop.
- `apps/desktop/main.cjs`: Electron window. Only the pointer lock permission is allowed.

Input: each `mousemove` under pointer lock updates the view at once (counts x degrees per count, no smoothing).
The frame loop only reads the view. Raw input is reported as on only when a Chromium browser accepts
`unadjustedMovement`. Settings are kept in `localStorage`.
