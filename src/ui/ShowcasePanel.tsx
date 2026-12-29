import type { ActiveEventKind } from '../sim/eventFx';
import type { CameraTarget } from '../state/store';

export interface ShowcaseItem {
  id: string;
  step: number;
  title: string;
  subtitle: string;
  target: CameraTarget;
  jumpYear?: number;
  replayEvent?: ActiveEventKind;
  openMonitor?: boolean;
}

export const SHOWCASE_ITEMS: readonly ShowcaseItem[] = [
  {
    id: 'step1-globe',
    step: 1,
    title: 'Globe Motion',
    subtitle: 'Continuous visual clock: carriers moving at any speed',
    target: { lng: 42.0, lat: 31.0, zoom: 2.6, pitch: 18, bearing: 0 },
  },
  {
    id: 'step2-city',
    step: 2,
    title: 'City Layout & Architecture',
    subtitle: 'Districts, roads, market, temple, roofs, windows & scaffolding',
    target: { lng: 43.8, lat: 33.4, zoom: 12.8, pitch: 56, bearing: -18 },
    jumpYear: 1850,
  },
  {
    id: 'step3-people',
    step: 3,
    title: 'Animated People',
    subtitle: 'Articulated rigs: walk, work, talk, carry, sit, mourn',
    target: { lng: 43.8, lat: 33.4, zoom: 15.2, pitch: 62, bearing: 22 },
    jumpYear: 1920,
  },
  {
    id: 'step4-species',
    step: 4,
    title: '26 Species & Behaviours',
    subtitle: 'Land herds, soaring birds, aquatic life, flee & hunt',
    target: { lng: 43.8, lat: 33.4, zoom: 13.8, pitch: 52, bearing: -25 },
  },
  {
    id: 'step5-transport',
    step: 5,
    title: 'Ships, Planes & Traffic',
    subtitle: 'Great-circle planes, curved ocean ships & city lanes',
    target: { lng: 40.0, lat: 30.0, zoom: 2.9, pitch: 22, bearing: 0 },
    jumpYear: 2010,
  },
  {
    id: 'step6-meteor',
    step: 6,
    title: 'Meteor Impact FX',
    subtitle: 'Streak, shockwave ring, crater, fires, dark sky & fleeing',
    target: { lng: 43.8, lat: 33.4, zoom: 12.6, pitch: 56, bearing: 10 },
    replayEvent: 'meteor',
  },
  {
    id: 'step6-plague',
    step: 6,
    title: 'Plague & Quarantine',
    subtitle: 'Quarantine ring, slowed sick residents, recovery',
    target: { lng: 43.8, lat: 33.4, zoom: 12.8, pitch: 54, bearing: -8 },
    replayEvent: 'plague',
  },
  {
    id: 'step6-volcano',
    step: 6,
    title: 'Volcano & Ash Plume',
    subtitle: 'Darkening sky, ash clouds, fleeing crowd',
    target: { lng: 43.8, lat: 33.4, zoom: 12.5, pitch: 58, bearing: 32 },
    replayEvent: 'volcano',
  },
  {
    id: 'step7-monitor',
    step: 7,
    title: 'Monitoring Console',
    subtitle: 'Live counters, layers, filterable tables & FPS meter',
    target: { lng: 35.0, lat: 31.0, zoom: 3.4, pitch: 25, bearing: 0 },
    openMonitor: true,
  },
  {
    id: 'step8-atmosphere',
    step: 8,
    title: 'Weather & Night Lights',
    subtitle: 'Clouds, rain/snow particles, glowing windows & ambient audio',
    target: { lng: 43.8, lat: 33.4, zoom: 13.4, pitch: 58, bearing: -14 },
    jumpYear: 2020,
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
          <h3>Showcase (Steps 1–8)</h3>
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
