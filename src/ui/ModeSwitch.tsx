export type AppMode = 'history' | 'realnow';

interface ModeSwitchProps {
  mode: AppMode;
  onChange: (mode: AppMode) => void;
}

export function ModeSwitch({ mode, onChange }: ModeSwitchProps) {
  return (
    <div className="mode-switch" role="tablist" aria-label="Earth mode">
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'history'}
        className={`btn ${mode === 'history' ? 'active' : ''}`}
        onClick={() => onChange('history')}
      >
        History Sim
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'realnow'}
        className={`btn ${mode === 'realnow' ? 'realnow-active' : ''}`}
        onClick={() => onChange('realnow')}
      >
        Real Now
      </button>
    </div>
  );
}
