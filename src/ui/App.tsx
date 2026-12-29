import { useEffect, useRef, useState } from 'react';
import { GlobeView } from '../render/GlobeView';
import { TimeBar } from './TimeBar';
import { BubblesOverlay } from './BubblesOverlay';
import { SettlementInspector } from './SettlementInspector';
import { PersonInspector } from './PersonInspector';
import { ChroniclePanel } from './ChroniclePanel';
import { SearchPanel } from './SearchPanel';
import { WhatIfPanel } from './WhatIfPanel';
import { CompareOverlay } from './CompareOverlay';
import { ShowcasePanel, type ShowcaseItem } from './ShowcasePanel';
import { useCompareWorker } from './useCompareWorker';
import { SPEED_OPTIONS } from '../state/simClient';
import { useSimLoop } from '../state/useSimLoop';
import { decodeMomentUrl, encodeMomentUrl } from '../state/momentLinks';
import { CAMERA_PRESETS, useAppStore, type CameraTarget } from '../state/store';
import { traceBloodline, type BloodlineNode } from '../sim/bloodline';
import { MIN_YEAR, type ChronicleEvent } from '../sim/types';

export function App() {
  const [flyTarget, setFlyTarget] = useState<CameraTarget | null>(null);
  const [leftPanel, setLeftPanel] = useState<'none' | 'chronicle' | 'search' | 'showcase'>('none');
  const [whatIfOpen, setWhatIfOpen] = useState(false);
  const [bloodline, setBloodline] = useState<BloodlineNode[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const restoredMomentRef = useRef(false);

  const sim = useSimLoop();
  const s = useAppStore();
  const { forkCompare, exitCompare } = useCompareWorker(s.seed);
  const activeSpeed = SPEED_OPTIONS.find((x) => x.id === s.speedId) ?? SPEED_OPTIONS[6]!;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    if (!s.simReady || restoredMomentRef.current) return;
    restoredMomentRef.current = true;
    const moment = decodeMomentUrl(window.location.search);
    if (!moment) return;
    useAppStore.getState().setSeed(moment.seed);
    useAppStore.getState().setInterventions(moment.interventions);
    sim.resetWorld(moment.seed, moment.year);
    setFlyTarget(moment.camera);
    if (moment.settlementId !== null) s.setSelectedSettlementId(moment.settlementId);
    if (moment.personId !== null) s.setSelectedPersonId(moment.personId);
    showToast(`Moment loaded (${moment.year})`);
  }, [s, sim]);

  const handleShareMoment = async () => {
    const url = encodeMomentUrl({
      seed: s.seed,
      year: s.snapshot?.year ?? MIN_YEAR,
      camera: s.camera,
      interventions: s.interventions,
      settlementId: s.selectedSettlementId,
      personId: s.selectedPersonId,
    });
    try {
      await navigator.clipboard.writeText(url);
      showToast('Moment link copied');
    } catch {
      window.history.replaceState(null, '', url);
      showToast('Moment URL updated');
    }
  };

  const handleEventSelect = (ev: ChronicleEvent) => {
    sim.jumpToYear(ev.year);
    setFlyTarget({ lat: ev.lat, lng: ev.lng, zoom: 6.2, pitch: 44, bearing: 0 });
    if (ev.settlementId) s.setSelectedSettlementId(ev.settlementId);
  };

  const handleTraceBloodline = (settlementId: number, localPersonId: number) => {
    if (!s.snapshot) return;
    const nodes = traceBloodline(s.seed, s.snapshot, settlementId, localPersonId, 12);
    setBloodline(nodes);
    showToast(`Tracing ${nodes.length} generations`);
  };

  const handleShowcaseSelect = (item: ShowcaseItem) => {
    if (typeof item.jumpYear === 'number') sim.jumpToYear(item.jumpYear);
    if (!s.playing) s.setPlaying(true);
    const target = { ...item.target };
    const first = s.snapshot?.settlements[0];
    if (first && item.target.zoom >= 10) {
      target.lat = first.lat;
      target.lng = first.lng;
    }
    setFlyTarget(target);
  };

  return (
    <main className="app-shell">
      <GlobeView flyTarget={flyTarget} bloodline={bloodline} />

      <header className="hud-top">
        <div className="hud-group">
          <span className="brand-title">Terra Live</span>
          <span className="brand-sub">{s.simReady ? 'Live Sim' : 'Loading…'}</span>
        </div>

        <nav className="hud-group" aria-label="Camera presets">
          {CAMERA_PRESETS.slice(0, 4).map((p) => (
            <button key={p.id} type="button" className="btn" onClick={() => setFlyTarget({ ...p.target })}>
              {p.label}
            </button>
          ))}
        </nav>

        <div className="hud-group">
          <button
            type="button"
            className={`btn ${leftPanel === 'showcase' ? 'active' : ''}`}
            onClick={() => setLeftPanel(leftPanel === 'showcase' ? 'none' : 'showcase')}
          >
            Showcase
          </button>
          <button
            type="button"
            className={`btn ${leftPanel === 'chronicle' ? 'active' : ''}`}
            onClick={() => setLeftPanel(leftPanel === 'chronicle' ? 'none' : 'chronicle')}
          >
            Chronicle
          </button>
          <button
            type="button"
            className={`btn ${leftPanel === 'search' ? 'active' : ''}`}
            onClick={() => setLeftPanel(leftPanel === 'search' ? 'none' : 'search')}
          >
            Search
          </button>
          <button
            type="button"
            className={`btn ${whatIfOpen ? 'active' : ''}`}
            onClick={() => {
              setWhatIfOpen(!whatIfOpen);
              if (!whatIfOpen) {
                s.setSelectedSettlementId(null);
                s.setSelectedPersonId(null);
              }
            }}
          >
            What If
          </button>
          <button type="button" className="btn" onClick={() => void handleShareMoment()}>
            Share
          </button>
          {bloodline.length > 0 && (
            <button type="button" className="btn active" onClick={() => setBloodline([])}>
              Clear Bloodline
            </button>
          )}
          <button
            type="button"
            className={`btn ${s.presentDay ? 'warn-active' : ''}`}
            onClick={() => s.setPresentDay(!s.presentDay)}
            aria-pressed={s.presentDay}
          >
            Present day
          </button>
          {s.presentDay && <span className="badge-warn">Not simulated (OSM)</span>}
        </div>
      </header>

      {!s.mapReady && !s.mapError && <div className="loading-banner">Loading globe &amp; terrain…</div>}
      {s.mapError && <div className="loading-banner error-banner">Map error: {s.mapError}</div>}
      {toast && <div className="loading-banner">{toast}</div>}
      <BubblesOverlay
        snapshot={s.snapshot}
        seed={s.seed}
        yearFraction={s.yearFraction}
        camera={s.camera}
        microVisible={activeSpeed.microVisible}
        onSelectPerson={(sId, pId) => {
          setWhatIfOpen(false);
          s.setSelectedSettlementId(sId);
          s.setSelectedPersonId(pId);
        }}
      />
      {s.snapshot && leftPanel === 'chronicle' && (
        <ChroniclePanel snapshot={s.snapshot} onClose={() => setLeftPanel('none')} onSelectEvent={handleEventSelect} />
      )}
      {leftPanel === 'showcase' && (
        <ShowcasePanel onClose={() => setLeftPanel('none')} onSelect={handleShowcaseSelect} />
      )}

      {s.snapshot && leftPanel === 'search' && (
        <SearchPanel
          snapshot={s.snapshot}
          seed={s.seed}
          yearFraction={s.yearFraction}
          onClose={() => setLeftPanel('none')}
          onSelectSettlement={(id) => {
            const c = s.snapshot?.settlements.find((x) => x.id === id);
            if (c) setFlyTarget({ lat: c.lat, lng: c.lng, zoom: 11.2, pitch: 52, bearing: 0 });
            s.setSelectedSettlementId(id);
            s.setSelectedPersonId(null);
          }}
          onSelectPerson={(sId, pId) => {
            s.setSelectedSettlementId(sId);
            s.setSelectedPersonId(pId);
          }}
          onSelectEvent={handleEventSelect}
        />
      )}

      {s.snapshot && whatIfOpen && (
        <WhatIfPanel
          currentYear={s.snapshot.year}
          currentLat={s.camera.lat}
          currentLng={s.camera.lng}
          interventions={s.interventions}
          compareActive={s.compareMode}
          compareSnapshot={s.compareSnapshot}
          baseSnapshot={s.snapshot}
          splitRatio={s.splitRatio}
          onClose={() => setWhatIfOpen(false)}
          onApply={(items) => sim.applyInterventions(items)}
          onForkCompare={forkCompare}
          onExitCompare={exitCompare}
          onSplitChange={s.setSplitRatio}
        />
      )}

      {s.snapshot && !whatIfOpen && s.selectedSettlementId !== null && s.selectedPersonId === null && (
        <SettlementInspector
          snapshot={s.snapshot}
          settlementId={s.selectedSettlementId}
          onClose={() => s.setSelectedSettlementId(null)}
          onFlyTo={(lat, lng) => setFlyTarget({ lat, lng, zoom: 13.5, pitch: 58, bearing: 0 })}
          onInspectPerson={(sId, pId) => {
            s.setSelectedSettlementId(sId);
            s.setSelectedPersonId(pId);
          }}
        />
      )}

      {s.snapshot && !whatIfOpen && s.selectedSettlementId !== null && s.selectedPersonId !== null && (
        <PersonInspector
          snapshot={s.snapshot}
          seed={s.seed}
          yearFraction={s.yearFraction}
          settlementId={s.selectedSettlementId}
          personLocalId={s.selectedPersonId}
          isFollowing={s.followingPersonId === s.selectedPersonId}
          onClose={() => s.setSelectedPersonId(null)}
          onToggleFollow={() =>
            s.setFollowingPersonId(s.followingPersonId === s.selectedPersonId ? null : s.selectedPersonId)
          }
          onTraceBloodline={handleTraceBloodline}
          onSelectNeighbor={(id) => s.setSelectedPersonId(id)}
        />
      )}

      {s.compareMode && s.snapshot && s.compareSnapshot && (
        <CompareOverlay
          base={s.snapshot}
          fork={s.compareSnapshot}
          splitRatio={s.splitRatio}
          onSplitChange={s.setSplitRatio}
          onClose={exitCompare}
        />
      )}

      <div className="hud-coords">
        {s.camera.lat.toFixed(2)}° , {s.camera.lng.toFixed(2)}° · z{s.camera.zoom.toFixed(1)} · pitch{' '}
        {s.camera.pitch.toFixed(0)}°
      </div>

      <TimeBar
        year={s.snapshot?.year ?? MIN_YEAR}
        yearFraction={s.yearFraction}
        playing={s.playing}
        reverse={s.reverse}
        speedId={s.speedId}
        microVisible={activeSpeed.microVisible}
        population={s.snapshot?.stats.totalPopulation ?? 0}
        settlementCount={s.snapshot?.stats.settlementCount ?? 0}
        onTogglePlay={() => s.setPlaying(!s.playing)}
        onToggleReverse={() => s.setReverse(!s.reverse)}
        onStep={sim.stepYears}
        onJumpToYear={sim.jumpToYear}
        onSelectSpeed={s.setSpeedId}
      />

      <footer className="hud-attribution">
        <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> ·{' '}
        <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a> ·{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a> ·{' '}
        <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">AWS Terrain Tiles</a>
      </footer>
    </main>
  );
}
