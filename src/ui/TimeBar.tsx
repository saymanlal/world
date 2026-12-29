import { useState } from 'react';
import { formatYear, MAX_YEAR, MIN_YEAR } from '../sim/types';
import { parseYearInput } from '../sim/engine';
import { SPEED_OPTIONS } from '../state/simClient';

interface TimeBarProps {
  year: number;
  yearFraction: number;
  playing: boolean;
  reverse: boolean;
  speedId: string;
  microVisible: boolean;
  population: number;
  settlementCount: number;
  onTogglePlay: () => void;
  onToggleReverse: () => void;
  onStep: (delta: number) => void;
  onJumpToYear: (year: number) => void;
  onSelectSpeed: (speedId: string) => void;
}

function formatDayClock(yearFraction: number): string {
  const totalDays = Math.floor(yearFraction * 365);
  const dayOfYear = totalDays + 1;
  const hourFloat = (yearFraction * 365 - totalDays) * 24;
  const hh = Math.floor(hourFloat);
  const mm = Math.floor((hourFloat - hh) * 60);
  return `Day ${dayOfYear} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function TimeBar({
  year,
  yearFraction,
  playing,
  reverse,
  speedId,
  microVisible,
  population,
  settlementCount,
  onTogglePlay,
  onToggleReverse,
  onStep,
  onJumpToYear,
  onSelectSpeed,
}: TimeBarProps) {
  const [dateInput, setDateInput] = useState('');

  const submitJump = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseYearInput(dateInput);
    if (parsed !== null) {
      onJumpToYear(parsed);
      setDateInput('');
    }
  };

  const stepAmount = speedId === '100y' ? 50 : speedId === '10y' ? 10 : 1;

  return (
    <section className="time-bar" aria-label="Simulation timeline controls">
      <div className="time-bar-row">
        <div className="time-controls">
          <button
            type="button"
            className="btn"
            title="Step backward"
            onClick={() => onStep(-stepAmount)}
          >
            ◀◀
          </button>
          <button
            type="button"
            className={`btn ${reverse ? 'active' : ''}`}
            title="Reverse direction"
            onClick={onToggleReverse}
          >
            ⇄
          </button>
          <button
            type="button"
            className={`btn ${playing ? 'active' : ''}`}
            title="Play / Pause (Space)"
            onClick={onTogglePlay}
          >
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            className="btn"
            title="Step forward"
            onClick={() => onStep(stepAmount)}
          >
            ▶▶
          </button>
        </div>

        <div className="time-readout">
          <span className="time-year">{formatYear(year)}</span>
          <span className="time-sub">
            {microVisible ? formatDayClock(yearFraction) : 'Macro view · stats & construction'}
          </span>
        </div>

        <div className="time-stats">
          <span>Pop {population.toLocaleString()}</span>
          <span>· {settlementCount} sites</span>
        </div>

        <form className="time-jump" onSubmit={submitJump}>
          <input
            type="text"
            className="time-input"
            placeholder="e.g. 500 BCE"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            aria-label="Jump to year"
          />
          <button type="submit" className="btn">
            Go
          </button>
        </form>

        <select
          className="time-select"
          value={speedId}
          onChange={(e) => onSelectSpeed(e.target.value)}
          aria-label="Simulation speed"
        >
          {SPEED_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <input
        type="range"
        className="time-scrubber"
        min={MIN_YEAR}
        max={MAX_YEAR}
        step={1}
        value={year}
        onChange={(e) => onJumpToYear(Number(e.target.value))}
        aria-label="Scrub timeline year"
      />
    </section>
  );
}
