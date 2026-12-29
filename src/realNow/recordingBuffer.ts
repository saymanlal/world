import type { LiveEarthquake, LiveFlight, LiveWeather } from './liveFeeds';

export interface RecordedFrame {
  tsMs: number;
  flights: LiveFlight[];
  quakes: LiveEarthquake[];
  weather: LiveWeather | null;
}

const MAX_FRAMES = 60;

/**
 * Browser-only live data recorder (Step 4).
 * Replays strictly what this browser session has received; returns null ("no data")
 * for any timestamp outside recorded frames.
 */
export class LiveRecordingBuffer {
  private frames: RecordedFrame[] = [];

  record(frame: RecordedFrame): void {
    this.frames.push(frame);
    if (this.frames.length > MAX_FRAMES) this.frames.shift();
  }

  getFrames(): readonly RecordedFrame[] {
    return this.frames;
  }

  getRange(): { startMs: number; endMs: number } | null {
    if (this.frames.length === 0) return null;
    return {
      startMs: this.frames[0]!.tsMs,
      endMs: this.frames[this.frames.length - 1]!.tsMs,
    };
  }

  lookup(targetMs: number, toleranceMs = 45_000): RecordedFrame | null {
    if (this.frames.length === 0) return null;
    let best: RecordedFrame | null = null;
    let bestDiff = Infinity;
    for (const f of this.frames) {
      const diff = Math.abs(f.tsMs - targetMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = f;
      }
    }
    return best && bestDiff <= toleranceMs ? best : null;
  }

  clear(): void {
    this.frames = [];
  }
}
