import { useCallback, useEffect, useRef, useState } from 'react';
import type * as CesiumType from 'cesium';
import { attachRealEarthLayers, readCesiumToken } from './cesiumSession';
import { CesiumLiveLayerManager, type SelectedRealEntity } from './cesiumLiveLayers';
import type { LayerStatus } from './layerStatus';
import { buildLiveLayerStatuses } from './liveStatusBuilder';
import {
  fetchEarthquakes,
  fetchFlightsNear,
  fetchSatelliteTles,
  fetchWeather,
  type LiveEarthquake,
  type LiveFlight,
  type LiveWeather,
  type TleRecord,
} from './liveFeeds';
import { LiveRecordingBuffer } from './recordingBuffer';
import { RealNowPanel, type LayerToggles } from './RealNowPanel';
import { REAL_CITY_PRESETS, type RealCityPreset } from './realNowCities';
import { propagateSatellites } from './satellites';
import { deriveStreetAgentsOnRoads, fetchOsmRoadsNear, type OsmRoadPolyline } from './streetLife';

interface RealNowViewProps {
  active: boolean;
}

export default function RealNowView({ active }: RealNowViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const creditsRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<CesiumType.Viewer | null>(null);
  const cesiumRef = useRef<typeof CesiumType | null>(null);
  const mgrRef = useRef<CesiumLiveLayerManager | null>(null);
  const recorderRef = useRef(new LiveRecordingBuffer());
  const flightsRef = useRef<{ items: LiveFlight[]; fetchedMs: number }>({ items: [], fetchedMs: 0 });
  const quakesRef = useRef<LiveEarthquake[]>([]);
  const tlesRef = useRef<TleRecord[]>([]);
  const roadsRef = useRef<OsmRoadPolyline[]>([]);
  const baseLayersRef = useRef<LayerStatus[]>([]);
  const liveLayersRef = useRef<Record<string, LayerStatus>>({});
  const timeOffsetRef = useRef(0);

  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modeLabel, setModeLabel] = useState('Initializing Real 3D Earth…');
  const [layers, setLayers] = useState<LayerStatus[]>([]);
  const [weather, setWeather] = useState<LiveWeather | null>(null);
  const [selected, setSelected] = useState<SelectedRealEntity | null>(null);
  const [timeOffsetMin, setTimeOffsetMin] = useState(0);
  const [liveReplayNote, setLiveReplayNote] = useState<string | null>(null);
  const [toggles, setToggles] = useState<LayerToggles>({
    flights: true,
    quakes: true,
    weather: true,
    sats: true,
    street: true,
  });

  const syncLayerList = useCallback(() => {
    setLayers([...baseLayersRef.current, ...Object.values(liveLayersRef.current)]);
  }, []);

  const getCameraLatLon = useCallback((): { lat: number; lon: number } => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return { lat: 40.7061, lon: -74.0087 };
    const carto = viewer.camera.positionCartographic;
    return { lat: Cesium.Math.toDegrees(carto.latitude), lon: Cesium.Math.toDegrees(carto.longitude) };
  }, []);

  const refreshLiveFeeds = useCallback(async () => {
    const { lat, lon } = getCameraLatLon();
    const [flRes, eqRes, wxRes, satRes, roadRes] = await Promise.all([
      fetchFlightsNear(lat, lon, 90),
      fetchEarthquakes(),
      fetchWeather(lat, lon),
      fetchSatelliteTles(),
      fetchOsmRoadsNear(lat, lon),
    ]);

    if (flRes.ok && flRes.data) flightsRef.current = { items: flRes.data, fetchedMs: Date.now() };
    else flightsRef.current = { items: [], fetchedMs: 0 };
    if (eqRes.ok && eqRes.data) quakesRef.current = eqRes.data;
    if (wxRes.ok && wxRes.data) setWeather(wxRes.data);
    if (satRes.ok && satRes.data) tlesRef.current = satRes.data;
    if (roadRes.ok) roadsRef.current = roadRes.roads;

    liveLayersRef.current = buildLiveLayerStatuses({ flRes, eqRes, wxRes, satRes, roadRes });
    syncLayerList();

    recorderRef.current.record({
      tsMs: Date.now(),
      flights: flightsRef.current.items,
      quakes: quakesRef.current,
      weather: wxRes.ok ? wxRes.data : null,
    });
    mgrRef.current?.updateQuakes(quakesRef.current);
  }, [getCameraLatLon, syncLayerList]);

  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return;
    let cancelled = false;
    let handler: CesiumType.ScreenSpaceEventHandler | null = null;

    const init = async () => {
      try {
        const [Cesium] = await Promise.all([
          import('cesium'),
          import('cesium/Build/Cesium/Widgets/widgets.css'),
        ]);
        if (cancelled || !containerRef.current) return;
        cesiumRef.current = Cesium;

        const token = readCesiumToken();
        if (token) Cesium.Ion.defaultAccessToken = token;

        const viewer = new Cesium.Viewer(containerRef.current, {
          baseLayer: false, baseLayerPicker: false, animation: false, timeline: false,
          fullscreenButton: false, vrButton: false, homeButton: false, sceneModePicker: false,
          navigationHelpButton: false, infoBox: false, selectionIndicator: false,
          geocoder: token ? Cesium.IonGeocodeProviderType.GOOGLE : false,
          creditContainer: creditsRef.current ?? undefined, shadows: true, shouldAnimate: true,
        });

        viewer.clock.currentTime = Cesium.JulianDate.now();
        viewer.clock.shouldAnimate = false;
        viewer.scene.globe.enableLighting = true;
        viewer.shadows = true;
        if (viewer.scene.skyAtmosphere) viewer.scene.skyAtmosphere.show = true;
        viewer.scene.screenSpaceCameraController.enableTilt = true;
        viewer.scene.screenSpaceCameraController.enableRotate = true;
        viewerRef.current = viewer;

        const mgr = new CesiumLiveLayerManager(Cesium, viewer);
        mgrRef.current = mgr;

        handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
        handler.setInputAction((ev: { position: CesiumType.Cartesian2 }) => {
          const picked = viewer.scene.pick(ev.position) as { id?: CesiumType.Entity } | undefined;
          const meta = mgr.getMetaByEntity(picked?.id);
          if (meta) setSelected(meta);
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

        const start = REAL_CITY_PRESETS[0]!;
        viewer.camera.setView({
          destination: Cesium.Cartesian3.fromDegrees(start.lng, start.lat, token ? 1850 : 12_000_000),
          orientation: token ? { heading: Cesium.Math.toRadians(start.headingDeg), pitch: Cesium.Math.toRadians(start.pitchDeg), roll: 0 } : undefined,
        });

        const session = await attachRealEarthLayers(Cesium, viewer, token);
        if (cancelled) return;
        baseLayersRef.current = session.layers;
        setBanner(session.banner);
        setModeLabel(session.layers[0]?.label ?? 'Real Earth');
        setLoading(false);
        syncLayerList();
        void refreshLiveFeeds();
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to initialize CesiumJS');
        setLoading(false);
      }
    };

    void init();
    return () => {
      cancelled = true;
      handler?.destroy();
      mgrRef.current?.dispose();
      if (viewerRef.current && !viewerRef.current.isDestroyed()) viewerRef.current.destroy();
      viewerRef.current = null;
    };
  }, [refreshLiveFeeds, syncLayerList]);

  useEffect(() => {
    mgrRef.current?.setVisibility({ flights: toggles.flights, quakes: toggles.quakes, sats: toggles.sats, street: toggles.street });
  }, [toggles]);

  // Smooth 1s animation loop for sun, satellites, interpolated flights, street life & replay check
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      const mgr = mgrRef.current;
      const viewer = viewerRef.current;
      const Cesium = cesiumRef.current;
      if (!mgr || !viewer || !Cesium) return;

      const offsetMs = timeOffsetRef.current * 60_000;
      const targetDate = new Date(Date.now() + offsetMs);
      viewer.clock.currentTime = Cesium.JulianDate.fromDate(targetDate);

      if (tlesRef.current.length > 0) mgr.updateSatellites(propagateSatellites(tlesRef.current, targetDate));
      if (roadsRef.current.length > 0) mgr.updateStreetAgents(deriveStreetAgentsOnRoads(roadsRef.current, targetDate.getTime() / 1000));

      if (timeOffsetRef.current === 0) {
        setLiveReplayNote(null);
        const elapsed = (Date.now() - flightsRef.current.fetchedMs) / 1000;
        mgr.updateFlights(flightsRef.current.items, elapsed);
      } else {
        const rec = recorderRef.current.lookup(targetDate.getTime());
        if (rec) {
          setLiveReplayNote(`Replaying recorded live data (${new Date(rec.tsMs).toLocaleTimeString()})`);
          mgr.updateFlights(rec.flights, 0);
          mgr.updateQuakes(rec.quakes);
        } else {
          setLiveReplayNote('Live layers: no data recorded for this timestamp');
          mgr.updateFlights([], 0);
        }
      }
    }, 1000);
    // Respect adsb.lol keyless limit: poll flights max once every 25s
    const pollId = window.setInterval(() => {
      if (timeOffsetRef.current === 0) void refreshLiveFeeds();
    }, 25_000);
    return () => { window.clearInterval(id); window.clearInterval(pollId); };
  }, [active, refreshLiveFeeds]);

  useEffect(() => {
    if (active && viewerRef.current && !viewerRef.current.isDestroyed()) viewerRef.current.resize();
  }, [active]);

  const handleTimeOffset = (min: number) => {
    timeOffsetRef.current = min;
    setTimeOffsetMin(min);
  };

  const flyToCity = (city: RealCityPreset) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(city.lng, city.lat, city.alt),
      orientation: { heading: Cesium.Math.toRadians(city.headingDeg), pitch: Cesium.Math.toRadians(city.pitchDeg), roll: 0 },
      duration: 1.8,
    });
    window.setTimeout(() => void refreshLiveFeeds(), 1900);
  };

  return (
    <section className="realnow-shell" style={{ display: active ? 'block' : 'none' }} aria-label="Real Now 3D Earth">
      <div ref={containerRef} className="realnow-container" />
      {loading && <div className="loading-banner">Loading Real Now 3D Earth…</div>}
      {error && <div className="loading-banner error-banner">Real Now error: {error}</div>}
      {!error && banner && <div className="loading-banner warn-banner realnow-banner"><strong>Fallback active:</strong> {banner}</div>}

      <RealNowPanel
        modeLabel={modeLabel} layers={layers} toggles={toggles} weather={weather}
        timeOffsetMin={timeOffsetMin} liveReplayNote={liveReplayNote} selected={selected}
        onToggle={(k) => setToggles((prev) => ({ ...prev, [k]: !prev[k] }))}
        onTimeOffsetChange={handleTimeOffset}
        onSyncNow={() => handleTimeOffset(0)}
        onRefreshFeeds={() => void refreshLiveFeeds()}
        onResetGlobe={() => viewerRef.current && cesiumRef.current && viewerRef.current.camera.flyTo({ destination: cesiumRef.current.Cartesian3.fromDegrees(10, 22, 16_000_000), duration: 1.4 })}
        onFlyToCity={flyToCity}
        onClearSelected={() => setSelected(null)}
      />

      <div ref={creditsRef} className="realnow-credits" aria-label="Cesium and Google attribution" />
    </section>
  );
}
