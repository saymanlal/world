# AGENTS.md — Terra Live

## Working Rules
- Keep every source file under 300 lines. Edit with small diffs.
- No subagents, no custom agents, no browser agent.
- Never read `node_modules`, `dist`, lock files, or large data files.
- Never add dependencies or features outside the master prompt.
- Verify each phase with `tsc --noEmit`, `vitest run`, `vite build` (show only failures).
- Update `PROGRESS.md`, commit, and push after each phase.
- If an error survives 2 fix attempts, stop and summarize in 5 lines.

## Hard Constraints
- Static client-only site on Vercel free plan: no backend, DB, API keys, or paid service.
- Stack: Vite, React, TypeScript (strict), MapLibre GL JS, Three.js, Zustand, Web Workers, IndexedDB, Vitest.
- Map data: OpenFreeMap vector tiles + AWS Terrain Tiles (terrarium), with attribution.
- Targets: 45+ FPS integrated GPU, initial JS < 1 MB gzipped.

## Architecture Rules
- Simulation runs in Web Worker; renderer only reads state.
- Determinism in `src/sim`: seeded integer PRNG only. No `Math.random`, `Date.now`, frame timing, `Math.sin/exp/pow/log`.
- Geography in `src/sim` comes from bundled coarse grid, never map tiles.
- Macro ticks 1/year; snapshots every 50 years in IndexedDB.
- Micro entities are pure functions of `(seed, settlement, id, time)`. Never stored.

## Folder Map
- `src/sim/` — deterministic sim, PRNG, geo grid, macro/micro, grammar, worker
- `src/render/` — MapLibre globe/style, Three.js layer, chunks, buildings, people, sky
- `src/state/` — Zustand store, IndexedDB snapshots, URL moment links
- `src/ui/` — time bar, bubbles, inspectors, chronicle, search, What If UI
- `scripts/` — offline geography grid generator
- `public/` — baked coarse world grid, static assets
