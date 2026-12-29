import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { GlobeView, type LiveTelemetryHandle } from '../render/GlobeView';
import { ModeSwitch, type AppMode } from './ModeSwitch';
import { getLastGlobeVehicles } from '../render/macroLayers';
import { TimeBar } from './TimeBar';
import { BubblesOverlay } from './BubblesOverlay';
import { SettlementInspector } from './SettlementInspector';
import { PersonInspector } from './PersonInspector';
import { AnimalInspector } from './AnimalInspector';
import { VehicleInspector } from './VehicleInspector';
import { ChroniclePanel } from './ChroniclePanel';
import { MonitorConsole } from './MonitorConsole';
import { SearchPanel } from './SearchPanel';
import { WhatIfPanel } from './WhatIfPanel';
import { CompareOverlay } from './CompareOverlay';
import { ShowcasePanel, type ShowcaseItem } from './ShowcasePanel';
import { useCompareWorker } from './useCompareWorker';
import { SPEED_OPTIONS } from '../state/simClient';
import { useSimLoop } from '../state/useSimLoop';
import { setAmbientMuted } from '../state/ambientAudio';
import { decodeMomentUrl, encodeMomentUrl } from '../state/momentLinks';
import { CAMERA_PRESETS, useAppStore, type CameraTarget } from '../state/store';
import { traceBloodline, type BloodlineNode } from '../sim/bloodline';
import { deriveActiveEvents, replayTargetFromEvent } from '../sim/eventFx';
import { MIN_YEAR, type ChronicleEvent } from '../sim/types';

type LeftPanel = 'none' | 'chronicle' | 'search' | 'showcase' | 'monitor';
const LazyRealNowView = lazy(() => import('../realNow/RealNowView'));

export function App() {
  const [appMode, setAppMode] = useState<AppMode>('history');
  const [realNowMounted, setRealNowMounted] = useState(false);
  const [flyTarget, setFlyTarget] = useState<CameraTarget | null>(null);
  const [leftPanel, setLeftPanel] = useState<LeftPanel>('none');
  const [whatIfOpen, setWhatIfOpen] = useState(false);
  const [bloodline, setBloodline] = useState<BloodlineNode[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const restoredMomentRef = useRef(false);
  const telemetryRef = useRef<LiveTelemetryHandle | null>(null);

  const sim = useSimLoop();
  const s = useAppStore();
  const { forkCompare, exitCompare } = useCompareWorker(s.seed);
  const activeSpeed = SPEED_OPTIONS.find((x) => x.id === s.speedId) ?? SPEED_OPTIONS[6]!;

  const onTelemetryReady = useCallback((h: LiveTelemetryHandle) => {
    telemetryRef.current = h;
  }, []);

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
      seed: s.seed, year: s.snapshot?.year ?? MIN_YEAR, camera: s.camera,
      interventions: s.interventions, settlementId: s.selectedSettlementId, personId: s.selectedPersonId,
    });
    try { await navigator.clipboard.writeText(url); showToast('Moment link copied'); }
    catch { window.history.replaceState(null, '', url); showToast('Moment URL updated'); }
  };

  const handleEventSelect = (ev: ChronicleEvent) => {
    sim.jumpToYear(Math.max(MIN_YEAR, ev.year - 1));
    s.setPlaying(true);
    const fx = replayTargetFromEvent(ev);
    if (fx) {
      s.setActiveReplayEvent(deriveActiveEvents(s.snapshot, 0, fx)[0] ?? null);
      showToast(`Replaying: ${ev.title}`);
    }
    setFlyTarget({ lat: ev.lat, lng: ev.lng, zoom: 12.6, pitch: 56, bearing: 8 });
    if (ev.settlementId) s.setSelectedSettlementId(ev.settlementId);
  };

  const handleShowcaseSelect = (item: ShowcaseItem) => {
    if (typeof item.jumpYear === 'number') sim.jumpToYear(item.jumpYear);
    if (!s.playing) s.setPlaying(true);
    const target = { ...item.target };
    const first = s.snapshot?.settlements[0];
    if (first && item.target.zoom >= 10) { target.lat = first.lat; target.lng = first.lng; }
    if (item.replayEvent) {
      const fx = deriveActiveEvents(s.snapshot, 0, {
        kind: item.replayEvent, title: item.title, lat: target.lat, lng: target.lng, severity: 3, settlementId: first?.id,
      })[0] ?? null;
      s.setActiveReplayEvent(fx);
    } else {
      s.setActiveReplayEvent(null);
    }
    if (item.openMonitor) setLeftPanel('monitor');
    setFlyTarget(target);
  };

  const toggleMute = () => {
    const next = !s.muted;
    s.setMuted(next);
    setAmbientMuted(next, s.camera.zoom);
  };

  return (
    <main className="app-shell">
      <div style={{ display: appMode === 'history' ? 'contents' : 'none' }}>
        <GlobeView flyTarget={flyTarget} bloodline={bloodline} onTelemetryReady={onTelemetryReady} />
      </div>

      {realNowMounted && (
        <Suspense fallback={<div className="loading-banner">Loading Real Now…</div>}>
          <LazyRealNowView active={appMode === 'realnow'} />
        </Suspense>
      )}

      <header className="hud-top">
        <div className="hud-group">
          <span className="brand-title">Terra Live</span>
          <ModeSwitch
            mode={appMode}
            onChange={(m) => {
              if (m === 'realnow') setRealNowMounted(true);
              setAppMode(m);
            }}
          />
        </div>

        {appMode === 'history' && (
          <nav className="hud-group" aria-label="Camera presets">
            {CAMERA_PRESETS.slice(0, 4).map((p) => (
              <button key={p.id} type="button" className="btn" onClick={() => setFlyTarget({ ...p.target })}>
                {p.label}
              </button>
            ))}
          </nav>
        )}

        {appMode === 'history' && <div className="hud-group">
          {(['showcase', 'monitor', 'chronicle', 'search'] as const).map((p) => (
            <button key={p} type="button" className={`btn ${leftPanel === p ? 'active' : ''}`}
              onClick={() => setLeftPanel(leftPanel === p ? 'none' : p)}>
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
          <button type="button" className={`btn ${whatIfOpen ? 'active' : ''}`}
            onClick={() => { setWhatIfOpen(!whatIfOpen); if (!whatIfOpen) { s.setSelectedSettlementId(null); s.setSelectedPersonId(null); } }}>
            What If
          </button>
          <button type="button" className="btn" onClick={toggleMute}>{s.muted ? 'Muted' : 'Audio On'}</button>
          <button type="button" className="btn" onClick={() => void handleShareMoment()}>Share</button>
          {bloodline.length > 0 && (
            <button type="button" className="btn active" onClick={() => setBloodline([])}>Clear Bloodline</button>
          )}
          <button type="button" className={`btn ${s.presentDay ? 'warn-active' : ''}`} onClick={() => s.setPresentDay(!s.presentDay)}>
            Present day
          </button>
        </div>}
      </header>

      {appMode === 'history' && <>
      {!s.mapReady && !s.mapError && <div className="loading-banner">Loading globe &amp; terrain…</div>}
      {s.mapError && <div className="loading-banner error-banner">Map error: {s.mapError}</div>}
      {s.activeReplayEvent && (
        <div className="loading-banner warn-banner">
          <strong>{s.activeReplayEvent.kind.toUpperCase()}:</strong> {s.activeReplayEvent.warning}{' '}
          <button type="button" className="btn" onClick={() => s.setActiveReplayEvent(null)}>Dismiss</button>
        </div>
      )}
      {toast && !s.activeReplayEvent && <div className="loading-banner">{toast}</div>}

      <BubblesOverlay
        snapshot={s.snapshot} seed={s.seed} yearFraction={s.yearFraction} camera={s.camera}
        projectPoint={telemetryRef.current?.projectPoint}
        onSelectPerson={(sId, pId) => { setWhatIfOpen(false); s.setSelectedSettlementId(sId); s.setSelectedPersonId(pId); }}
      />

      {leftPanel === 'showcase' && <ShowcasePanel onClose={() => setLeftPanel('none')} onSelect={handleShowcaseSelect} />}
      {s.snapshot && leftPanel === 'chronicle' && (
        <ChroniclePanel snapshot={s.snapshot} onClose={() => setLeftPanel('none')} onSelectEvent={handleEventSelect} />
      )}
      {s.snapshot && leftPanel === 'monitor' && (
        <MonitorConsole
          snapshot={s.snapshot} vehicles={getLastGlobeVehicles()}
          animals={telemetryRef.current?.getAnimals() ?? []} people={telemetryRef.current?.getPeople() ?? []}
          fps={telemetryRef.current?.getFps() ?? 60} qualityTier={telemetryRef.current?.getQualityTier() ?? 'high'}
          mapLayer={s.mapLayer} onChangeLayer={s.setMapLayer} onClose={() => setLeftPanel('none')}
          onFlyTo={(lat, lng, zoom) => setFlyTarget({ lat, lng, zoom, pitch: 54, bearing: 0 })}
          onSelectPerson={(sId, pId, follow) => {
            s.setSelectedSettlementId(sId); s.setSelectedPersonId(pId);
            if (follow) s.setFollowingPersonId(pId);
          }}
          onSelectVehicle={(v) => { s.setSelectedVehicle(v); s.setSelectedAnimal(null); s.setSelectedPersonId(null); s.setSelectedSettlementId(null); }}
          onSelectAnimal={(a) => { s.setSelectedAnimal(a); s.setSelectedVehicle(null); s.setSelectedPersonId(null); s.setSelectedSettlementId(null); }}
        />
      )}
      {s.snapshot && leftPanel === 'search' && (
        <SearchPanel snapshot={s.snapshot} seed={s.seed} yearFraction={s.yearFraction} onClose={() => setLeftPanel('none')}
          onSelectSettlement={(id) => {
            const c = s.snapshot?.settlements.find((x) => x.id === id);
            if (c) setFlyTarget({ lat: c.lat, lng: c.lng, zoom: 13.6, pitch: 58, bearing: 0 });
            s.setSelectedSettlementId(id); s.setSelectedPersonId(null);
          }}
          onSelectPerson={(sId, pId) => { s.setSelectedSettlementId(sId); s.setSelectedPersonId(pId); }}
          onSelectEvent={handleEventSelect}
        />
      )}

      {s.snapshot && whatIfOpen && (
        <WhatIfPanel
          currentYear={s.snapshot.year} currentLat={s.camera.lat} currentLng={s.camera.lng}
          interventions={s.interventions} compareActive={s.compareMode} compareSnapshot={s.compareSnapshot}
          baseSnapshot={s.snapshot} splitRatio={s.splitRatio} onClose={() => setWhatIfOpen(false)}
          onApply={(items) => sim.applyInterventions(items)} onForkCompare={forkCompare}
          onExitCompare={exitCompare} onSplitChange={s.setSplitRatio}
        />
      )}

      {!whatIfOpen && s.selectedVehicle && (
        <VehicleInspector vehicle={s.selectedVehicle} onClose={() => s.setSelectedVehicle(null)}
          onFlyTo={(lat, lng) => setFlyTarget({ lat, lng, zoom: 7.4, pitch: 44, bearing: 0 })} />
      )}
      {!whatIfOpen && s.selectedAnimal && (
        <AnimalInspector animal={s.selectedAnimal} onClose={() => s.setSelectedAnimal(null)}
          onFlyTo={(lat, lng) => setFlyTarget({ lat, lng, zoom: 14.6, pitch: 58, bearing: 0 })} />
      )}
      {s.snapshot && !whatIfOpen && !s.selectedVehicle && !s.selectedAnimal && s.selectedSettlementId !== null && s.selectedPersonId === null && (
        <SettlementInspector snapshot={s.snapshot} settlementId={s.selectedSettlementId}
          onClose={() => s.setSelectedSettlementId(null)}
          onFlyTo={(lat, lng) => setFlyTarget({ lat, lng, zoom: 13.6, pitch: 58, bearing: 0 })}
          onInspectPerson={(sId, pId) => { s.setSelectedSettlementId(sId); s.setSelectedPersonId(pId); }}
        />
      )}
      {s.snapshot && !whatIfOpen && !s.selectedVehicle && !s.selectedAnimal && s.selectedSettlementId !== null && s.selectedPersonId !== null && (
        <PersonInspector snapshot={s.snapshot} seed={s.seed} yearFraction={s.yearFraction}
          settlementId={s.selectedSettlementId} personLocalId={s.selectedPersonId}
          isFollowing={s.followingPersonId === s.selectedPersonId}
          onClose={() => { s.setSelectedPersonId(null); s.setFollowingPersonId(null); }}
          onToggleFollow={() => s.setFollowingPersonId(s.followingPersonId === s.selectedPersonId ? null : s.selectedPersonId)}
          onTraceBloodline={(sId, pId) => {
            if (!s.snapshot) return;
            const nodes = traceBloodline(s.seed, s.snapshot, sId, pId, 12);
            setBloodline(nodes);
            showToast(`Tracing ${nodes.length} generations`);
          }}
          onSelectNeighbor={(id) => s.setSelectedPersonId(id)}
        />
      )}

      {s.compareMode && s.snapshot && s.compareSnapshot && (
        <CompareOverlay base={s.snapshot} fork={s.compareSnapshot} splitRatio={s.splitRatio}
          onSplitChange={s.setSplitRatio} onClose={exitCompare} />
      )}

      <div className="hud-coords">
        {s.camera.lat.toFixed(2)}° , {s.camera.lng.toFixed(2)}° · z{s.camera.zoom.toFixed(1)} · pitch {s.camera.pitch.toFixed(0)}°
      </div>

      <TimeBar
        year={s.snapshot?.year ?? MIN_YEAR} yearFraction={s.yearFraction} playing={s.playing}
        reverse={s.reverse} speedId={s.speedId} microVisible={activeSpeed.microVisible}
        population={s.snapshot?.stats.totalPopulation ?? 0} settlementCount={s.snapshot?.stats.settlementCount ?? 0}
        onTogglePlay={() => s.setPlaying(!s.playing)} onToggleReverse={() => s.setReverse(!s.reverse)}
        onStep={sim.stepYears} onJumpToYear={sim.jumpToYear} onSelectSpeed={s.setSpeedId}
      />

      <footer className="hud-attribution">
        <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> ·{' '}
        <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a> ·{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a> ·{' '}
        <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">AWS Terrain Tiles</a>
      </footer>
      </>}
    </main>
  );
}
