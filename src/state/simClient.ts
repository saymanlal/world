import {
  buildTimelineKey,
  MAX_YEAR,
  MIN_YEAR,
  type MacroSnapshot,
  type SimIntervention,
  type WorkerCommand,
  type WorkerEvent,
} from '../sim/types';
import { loadNearestSnapshot, saveSnapshot } from './snapshots';

export const SECONDS_PER_YEAR = 365 * 86400;
export const SECONDS_PER_DAY = 86400;

export interface SpeedOption {
  id: string;
  label: string;
  simSecondsPerRealSecond: number;
  microVisible: boolean;
}

export const SPEED_OPTIONS: readonly SpeedOption[] = [
  { id: '1m', label: '1s = 1m', simSecondsPerRealSecond: 60, microVisible: true },
  { id: '10m', label: '1s = 10m', simSecondsPerRealSecond: 600, microVisible: true },
  { id: '1h', label: '1s = 1h', simSecondsPerRealSecond: 3600, microVisible: true },
  { id: '6h', label: '1s = 6h', simSecondsPerRealSecond: 21600, microVisible: true },
  { id: '1d', label: '1s = 1d', simSecondsPerRealSecond: SECONDS_PER_DAY, microVisible: true },
  { id: '1mo', label: '1s = 1mo', simSecondsPerRealSecond: 30 * SECONDS_PER_DAY, microVisible: false },
  { id: '1y', label: '1s = 1y', simSecondsPerRealSecond: SECONDS_PER_YEAR, microVisible: false },
  { id: '10y', label: '1s = 10y', simSecondsPerRealSecond: 10 * SECONDS_PER_YEAR, microVisible: false },
  { id: '100y', label: '1s = 100y', simSecondsPerRealSecond: 100 * SECONDS_PER_YEAR, microVisible: false },
];

type StateCallback = (snapshot: MacroSnapshot) => void;
type ReadyCallback = (snapshot: MacroSnapshot) => void;

export class SimClient {
  private worker: Worker;
  private onState: StateCallback;
  private onReady: ReadyCallback;
  private busy = false;
  private pendingYear: number | null = null;
  private currentSeed = 42;
  private currentInterventions: SimIntervention[] = [];

  constructor(onReady: ReadyCallback, onState: StateCallback) {
    this.onReady = onReady;
    this.onState = onState;
    this.worker = new Worker(new URL('../sim/simWorker.ts', import.meta.url), {
      type: 'module',
    });
    this.worker.onmessage = (ev: MessageEvent<WorkerEvent>) => {
      const msg = ev.data;
      if (msg.type === 'ready') {
        this.busy = false;
        this.onReady(msg.snapshot);
      } else if (msg.type === 'state') {
        this.busy = false;
        this.onState(msg.snapshot);
        if (this.pendingYear !== null) {
          const next = this.pendingYear;
          this.pendingYear = null;
          void this.jumpToYear(next);
        }
      } else if (msg.type === 'snapshot') {
        void saveSnapshot(msg.snapshot);
      } else if (msg.type === 'error') {
        this.busy = false;
        console.error('[Terra Live Worker]', msg.message);
      }
    };
  }

  private post(cmd: WorkerCommand): void {
    this.worker.postMessage(cmd);
  }

  init(seed: number, interventions: SimIntervention[] = []): void {
    this.currentSeed = seed;
    this.currentInterventions = interventions;
    this.busy = true;
    this.post({ type: 'init', seed, interventions });
  }

  async jumpToYear(year: number): Promise<void> {
    const clamped = Math.max(MIN_YEAR, Math.min(MAX_YEAR, Math.round(year)));
    if (this.busy) {
      this.pendingYear = clamped;
      return;
    }
    this.busy = true;
    const key = buildTimelineKey(this.currentSeed, this.currentInterventions);
    const base = await loadNearestSnapshot(key, clamped);
    this.post({
      type: 'jumpToYear',
      year: clamped,
      baseSnapshot: base ?? undefined,
    });
  }

  stepYears(delta: number): void {
    if (this.busy) return;
    this.busy = true;
    this.post({ type: 'stepYears', delta });
  }

  setInterventions(interventions: SimIntervention[], targetYear: number): void {
    this.currentInterventions = interventions;
    this.busy = true;
    this.post({ type: 'setInterventions', interventions, targetYear });
  }

  reset(seed: number, interventions: SimIntervention[] = [], targetYear?: number): void {
    this.currentSeed = seed;
    this.currentInterventions = interventions;
    this.busy = true;
    this.post({ type: 'reset', seed, interventions, targetYear });
  }

  dispose(): void {
    this.worker.terminate();
  }
}
