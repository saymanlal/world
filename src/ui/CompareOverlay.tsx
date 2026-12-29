import { formatYear, type MacroSnapshot } from '../sim/types';

interface CompareOverlayProps {
  base: MacroSnapshot;
  fork: MacroSnapshot;
  splitRatio: number;
  onSplitChange: (ratio: number) => void;
  onClose: () => void;
}

export function CompareOverlay({
  base,
  fork,
  splitRatio,
  onSplitChange,
  onClose,
}: CompareOverlayProps) {
  const delta = fork.stats.totalPopulation - base.stats.totalPopulation;
  return (
    <div className="compare-overlay" aria-label="Split timeline comparison">
      <div className="compare-divider" style={{ left: `${Math.round(splitRatio * 100)}%` }} />
      <div className="compare-card left">
        <strong>Baseline ({formatYear(base.year)})</strong>
        <div>Pop: {base.stats.totalPopulation.toLocaleString()}</div>
        <div>Cities: {base.stats.settlementCount} · Techs: {base.stats.globalTechCount}</div>
      </div>
      <div className="compare-card right">
        <strong>What If Fork ({formatYear(fork.year)})</strong>
        <div>
          Pop: {fork.stats.totalPopulation.toLocaleString()} ({delta >= 0 ? '+' : ''}
          {delta.toLocaleString()})
        </div>
        <div>Cities: {fork.stats.settlementCount} · Techs: {fork.stats.globalTechCount}</div>
        <button type="button" className="btn" style={{ marginTop: 4 }} onClick={onClose}>
          Close Split
        </button>
      </div>
      <input
        type="range"
        min={15}
        max={85}
        value={Math.round(splitRatio * 100)}
        onChange={(e) => onSplitChange(Number(e.target.value) / 100)}
        className="compare-slider"
        aria-label="Timeline split slider"
      />
    </div>
  );
}
