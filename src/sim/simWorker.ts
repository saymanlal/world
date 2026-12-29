import { parseGeoGrid, loadGeoGrid, type GeoGrid } from './geoGrid';
import { cloneSnapshot, createInitialState, simulateToYear, clampYear } from './engine';
import './macroSim';
import './culture';
import {
  SNAPSHOT_INTERVAL,
  type MacroSnapshot,
  type WorkerCommand,
  type WorkerEvent,
} from './types';

let grid: GeoGrid | null = null;
let current: MacroSnapshot | null = null;
const memorySnaps = new Map<number, MacroSnapshot>();

function post(msg: WorkerEvent): void {
  self.postMessage(msg);
}

function storeSnap(snap: MacroSnapshot): void {
  if (snap.year % SNAPSHOT_INTERVAL === 0) {
    memorySnaps.set(snap.year, cloneSnapshot(snap));
    post({ type: 'snapshot', snapshot: cloneSnapshot(snap) });
  }
}

function countLandCells(g: GeoGrid): number {
  let n = 0;
  for (let i = 0; i < g.data.length; i += 4) {
    if ((g.data[i] ?? 0) & 1) n++;
  }
  return n;
}

function findNearestEarlier(targetYear: number): MacroSnapshot | null {
  let best: MacroSnapshot | null = null;
  for (const [y, snap] of memorySnaps) {
    if (y <= targetYear && (!best || y > best.year)) {
      best = snap;
    }
  }
  return best;
}

async function handleCommand(cmd: WorkerCommand): Promise<void> {
  try {
    if (cmd.type === 'init') {
      grid = cmd.gridBuffer ? parseGeoGrid(cmd.gridBuffer) : await loadGeoGrid('/world-grid.bin');
      memorySnaps.clear();
      current = createInitialState(cmd.seed, grid, cmd.interventions);
      storeSnap(current);
      post({ type: 'ready', snapshot: cloneSnapshot(current), landCells: countLandCells(grid) });
      return;
    }

    if (!grid || !current) {
      post({ type: 'error', message: 'Simulation worker not initialized' });
      return;
    }

    if (cmd.type === 'reset') {
      memorySnaps.clear();
      current = createInitialState(cmd.seed, grid, cmd.interventions);
      storeSnap(current);
      if (typeof cmd.targetYear === 'number' && cmd.targetYear > current.year) {
        current = simulateToYear(current, cmd.targetYear, grid, storeSnap);
      }
      post({ type: 'state', snapshot: cloneSnapshot(current) });
      return;
    }

    if (cmd.type === 'setInterventions') {
      const target = clampYear(cmd.targetYear);
      memorySnaps.clear();
      current = createInitialState(current.seed, grid, cmd.interventions);
      storeSnap(current);
      current = simulateToYear(current, target, grid, storeSnap);
      post({ type: 'state', snapshot: cloneSnapshot(current) });
      return;
    }

    if (cmd.type === 'stepYears') {
      const target = clampYear(current.year + cmd.delta);
      if (target === current.year) return;
      if (target > current.year) {
        current = simulateToYear(current, target, grid, storeSnap);
      } else {
        const base = findNearestEarlier(target) ?? createInitialState(current.seed, grid, current.interventions);
        current = simulateToYear(base, target, grid, storeSnap);
      }
      post({ type: 'state', snapshot: cloneSnapshot(current) });
      return;
    }

    if (cmd.type === 'jumpToYear') {
      const target = clampYear(cmd.year);
      if (target === current.year) {
        post({ type: 'state', snapshot: cloneSnapshot(current) });
        return;
      }
      let base: MacroSnapshot | null = null;
      if (cmd.baseSnapshot && cmd.baseSnapshot.timelineKey === current.timelineKey && cmd.baseSnapshot.year <= target) {
        base = cmd.baseSnapshot;
        memorySnaps.set(base.year, cloneSnapshot(base));
      }
      if (!base && current.year < target) {
        base = current;
      }
      if (!base) {
        base = findNearestEarlier(target) ?? createInitialState(current.seed, grid, current.interventions);
      }
      current = simulateToYear(base, target, grid, storeSnap);
      post({ type: 'state', snapshot: cloneSnapshot(current) });
    }
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
}

self.onmessage = (ev: MessageEvent<WorkerCommand>) => {
  void handleCommand(ev.data);
};
