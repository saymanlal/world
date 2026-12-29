# Terra Live

A deterministic, living simulation of Earth from **10,000 BCE to 2500 CE** running entirely in the browser with zero backend, database, or API keys.

## Features

- **Real Earth Globe & Terrain**: MapLibre GL JS globe projection using OpenFreeMap vector tiles and AWS Terrain Tiles (terrarium DEM). Modern roads, labels, and buildings are hidden by default — toggle **Present day** to compare simulated history against real OpenStreetMap 3D buildings.
- **Deterministic Simulation Engine (Web Worker)**:
  - Pure seeded 32-bit integer PRNG (`src/sim/prng.ts`). No `Math.random`, `Date.now`, or transcendental `Math.*` calls inside `src/sim/`.
  - Bundled coarse Earth geography grid (`public/world-grid.bin`, 180×90, baked offline via `npm run bake:geo`).
  - Macro simulation ticks 1/year with 50-year snapshots cached in IndexedDB for instant forward/reverse scrubbing.
  - Settlements grow from `camp` → `village` → `town` → `city` → `metropolis` with food carrying capacity, migration, wild/domestic species, and extinction.
  - Full tech dependency graph (fire through spaceflight), schools & literacy, coinage/trade routes (`foot`, `cart`, `ship`, `rail`, `air`), language & religion branching, war, disease, and clickable World Chronicle.
- **Micro World (Pure Functions)**:
  - Procedural Three.js custom layer (`src/render/threeLayer.ts`) with chunk streaming (nearest-first, cross-fade, per-frame cap), era/climate/culture building styles, and 3 LOD levels.
  - Up to 500 instanced people & local animals derived deterministically from `(seed, settlement, id, time)` with daily routines, sun-driven day/night lighting, and seasonal weather.
  - 64-intent era-safe grammar engine (`src/sim/grammar.ts`) producing thoughts, turn-based conversations, and up to 8 projected speech bubbles.
- **Signature Features**:
  - **What If Studio**: Drop a plague, drought, meteor, early electricity, or prophet into any year and compare the forked timeline side-by-side with a split slider.
  - **Moment Links**: Serverless shareable URLs encoding seed, interventions, date, camera, settlement, and person.
  - **Bloodline**: Trace deterministic descendants across centuries as a golden arc on the globe.

## Local Development

```bash
npm install
npm run dev
```

## Verification

```bash
npm run typecheck   # tsc --noEmit
npm test            # vitest run
npm run build       # vite build
```

## Regenerating the Geography Grid

```bash
npm run bake:geo    # writes public/world-grid.bin & public/world-grid.json
```

## Deploying to Vercel

This project is a static Vite SPA configured via `vercel.json` with automatic SPA rewrites for Moment links. Connect this GitHub repository to Vercel and every push to `main` deploys automatically.

## Keyboard Controls

- `Space` — Play / Pause
- `ArrowLeft` / `ArrowRight` — Step ±1 year (`Shift` for ±50 years)
- `+` / `-` — Zoom in / out
- `R` — Reset camera to globe view

## Attribution

- Vector tiles: [OpenFreeMap](https://openfreemap.org) · [© OpenMapTiles](https://www.openmaptiles.org/) · [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- Terrain tiles: [AWS Terrain Tiles / Tilezen](https://registry.opendata.aws/terrain-tiles/)
