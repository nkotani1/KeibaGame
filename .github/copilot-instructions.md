# Copilot Instructions

## Repository overview

KeibaGame is a dependency-free browser game implemented as a static three-file site:

- `index.html` defines the race UI, canvas, overlays, telemetry, and control labels.
- `styles.css` defines the responsive visual system and canvas container layout.
- `script.js` owns race state, keyboard/button input, AI horses, updates, and Canvas 2D rendering.

There is no package manifest, build step, test framework, or bundler.

## Run and verification

Serve the repository from the project root:

```bash
python3 -m http.server 4173
```

Then open `http://127.0.0.1:4173/`.

There is no full test or lint suite. Use the available single-file syntax check:

```bash
node --check script.js
```

For a smoke check:

```bash
curl --fail --silent --show-error http://127.0.0.1:4173/ >/dev/null
curl --fail --silent --show-error http://127.0.0.1:4173/script.js >/dev/null
```

Browser verification should cover: countdown, keyboard and touch controls, stamina, rank updates, finishing, and retry behavior at desktop and mobile widths.

## Architecture and state

`script.js` is the only runtime source. It uses:

- `requestAnimationFrame(loop)` as the game loop.
- Frame delta time clamped to `0.033` seconds for updates.
- `phase` to distinguish `ready`, `countdown`, `racing`, and `finished`.
- `horses` as the shared race participants and `player` as `horses[5]`.
- `progress`, `speed`, `stamina`, `lane`, and `finished` for race state.
- A Canvas 2D context for the course, horses, finish line, and progress indicator.
- An `ui` object that centralizes references to DOM elements.

`update(dt)` mutates simulation state and telemetry; `draw()` renders the current state. Keep frame simulation and rendering responsibilities separate.

## Conventions

- Preserve the three-file static structure unless adding tooling is explicitly requested.
- Keep new UI elements synchronized in all three layers: HTML IDs, the `ui` reference map in `script.js`, and CSS selectors.
- Continue using plain JavaScript and browser APIs; do not introduce modules, frameworks, or dependencies for small changes.
- Distance uses meters (`RACE_DISTANCE = 1800`) and lane positions are normalized fractions of the canvas height.
- Player input supports arrow keys and WASD for movement, while Space and the whip button trigger `useWhip()`.
- The UI copy is Japanese and uses the existing navy, gold, and race-green visual palette.
- Use `canvas.clientWidth`/`canvas.clientHeight` for drawing and retain device-pixel-ratio handling in `resizeCanvas()`.
