// Visual clock separate from simulation date.
// Moves smoothly at any sim speed (including years/sec), freezes only on pause, runs backwards on reverse.

export function visualRateForSpeed(speedId: string): number {
  switch (speedId) {
    case '1m':
      return 0.6;
    case '10m':
      return 0.9;
    case '1h':
      return 1.2;
    case '6h':
      return 1.5;
    case '1d':
      return 1.8;
    case '1mo':
      return 2.0;
    case '1y':
      return 2.2;
    case '10y':
      return 2.6;
    case '100y':
      return 3.0;
    default:
      return 1.5;
  }
}

export function stepVisualClock(
  visualTime: number,
  dtSec: number,
  playing: boolean,
  reverse: boolean,
  speedId: string
): number {
  if (!playing) return visualTime;
  const clampedDt = Math.max(0, Math.min(0.1, dtSec));
  const dir = reverse ? -1 : 1;
  return visualTime + clampedDt * visualRateForSpeed(speedId) * dir;
}

// Imperative pub/sub visual clock so 60 FPS motion never triggers React re-renders.
type VisualTimeListener = (visualTime: number) => void;
let currentVisualTime = 0;
const listeners = new Set<VisualTimeListener>();

export function getVisualTime(): number {
  return currentVisualTime;
}

export function setVisualTime(next: number): void {
  currentVisualTime = next;
  for (const fn of listeners) fn(next);
}

export function subscribeVisualTime(fn: VisualTimeListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
