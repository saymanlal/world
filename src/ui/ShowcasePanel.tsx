import type { CameraTarget } from '../state/store';

export interface ShowcaseItem {
  id: string;
  step: number;
  title: string;
  subtitle: string;
  target: CameraTarget;
  jumpYear?: number;
}

export const SHOWCASE_ITEMS: readonly ShowcaseItem[] = [
  {
    id: 'step1-globe',
    step: 1,
    title: 'Globe Motion',
    subtitle: 'Moving caravans, ships & scouts along routes',
    target: { lng: 42.0, lat: 31.0, zoom: 2.6, pitch: 18, bearing: 0 },
  },
  {
    id: 'step1-city',
    step: 1,
    title: 'City Motion',
    subtitle: 'Rising hearth smoke, water ripples & buildings',
    target: { lng: 43.8, lat: 33.4, zoom: 10.6, pitch: 52, bearing: -12 },
  },
  {
    id: 'step1-street',
    step: 1,
    title: 'Street Motion',
    subtitle: 'Walking people, grazing animals & smoke',
    target: { lng: 43.8, lat: 33.4, zoom: 14.2, pitch: 60, bearing: 18 },
  },
];

interface ShowcasePanelProps {
  onClose: () => void;
  onSelect: (item: ShowcaseItem) => void;
}

export function ShowcasePanel({ onClose, onSelect }: ShowcasePanelProps) {
  return (
    <aside className="inspector-panel left" aria-label="Showcase tours">
      <div className="panel-header">
        <div>
          <h3>Showcase</h3>
          <span className="panel-sub">Fly directly to live features</span>
        </div>
        <button type="button" className="btn" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="panel-section">
        {SHOWCASE_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="event-item"
            onClick={() => onSelect(item)}
          >
            <span className="event-year">Step {item.step}</span>
            <span className="event-title">{item.title}</span>
            <span className="event-detail">{item.subtitle}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
