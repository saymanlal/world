import { useEffect, useMemo, useRef, useState } from 'react';
import type * as CesiumType from 'cesium';
import { attachRealEarthLayers, readCesiumToken } from './cesiumSession';
import { formatUpdatedTime, type LayerStatus } from './layerStatus';
import { filterRealCities, REAL_CITY_PRESETS, type RealCityPreset } from './realNowCities';

interface RealNowViewProps {
  active: boolean;
}

export default function RealNowView({ active }: RealNowViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const creditsRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<CesiumType.Viewer | null>(null);
  const cesiumRef = useRef<typeof CesiumType | null>(null);

  const [query, setQuery] = useState('');
  const [panelOpen, setPanelOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modeLabel, setModeLabel] = useState('Initializing Real 3D Earth…');
  const [layers, setLayers] = useState<LayerStatus[]>([
    {
      id: 'earth-base',
      label: 'Real 3D Earth',
      badge: 'REAL MAP',
      source: 'Google Photorealistic 3D Tiles via Cesium ion',
      state: 'loading',
      detail: 'Loading CesiumJS engine…',
      updatedAt: null,
    },
  ]);

  const matches = useMemo(() => filterRealCities(query), [query]);

  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return;
    let cancelled = false;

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
          baseLayer: false,
          baseLayerPicker: false,
          animation: false,
          timeline: false,
          fullscreenButton: false,
          vrButton: false,
          homeButton: false,
          sceneModePicker: false,
          navigationHelpButton: false,
          infoBox: false,
          selectionIndicator: false,
          geocoder: token ? Cesium.IonGeocodeProviderType.GOOGLE : false,
          creditContainer: creditsRef.current ?? undefined,
          shadows: true,
          shouldAnimate: true,
        });

        // Real-time sun position & shadows
        viewer.clock.currentTime = Cesium.JulianDate.now();
        viewer.clock.shouldAnimate = false;
        viewer.scene.globe.enableLighting = true;
        viewer.shadows = true;
        if (viewer.scene.skyAtmosphere) viewer.scene.skyAtmosphere.show = true;
        viewer.scene.screenSpaceCameraController.enableTilt = true;
        viewer.scene.screenSpaceCameraController.enableRotate = true;
        viewerRef.current = viewer;

        // Initial camera view over Earth
        const start = REAL_CITY_PRESETS[0]!;
        viewer.camera.setView({
          destination: Cesium.Cartesian3.fromDegrees(start.lng, start.lat, token ? 1850 : 12_000_000),
          orientation: token
            ? { heading: Cesium.Math.toRadians(start.headingDeg), pitch: Cesium.Math.toRadians(start.pitchDeg), roll: 0 }
            : undefined,
        });

        const session = await attachRealEarthLayers(Cesium, viewer, token);
        if (cancelled) return;
        setLayers(session.layers);
        setBanner(session.banner);
        setModeLabel(session.layers[0]?.label ?? 'Real Earth');
        setLoading(false);

        if (session.mode === 'google-3d') {
          viewer.camera.flyTo({
            destination: Cesium.Cartesian3.fromDegrees(start.lng, start.lat, start.alt),
            orientation: {
              heading: Cesium.Math.toRadians(start.headingDeg),
              pitch: Cesium.Math.toRadians(start.pitchDeg),
              roll: 0,
            },
            duration: 1.6,
          });
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Failed to initialize CesiumJS';
        setError(msg);
        setLoading(false);
        setLayers([
          {
            id: 'earth-base',
            label: 'Real 3D Earth',
            badge: 'REAL MAP',
            source: 'CesiumJS',
            state: 'error',
            detail: msg,
            updatedAt: null,
          },
        ]);
      }
    };

    void init();

    return () => {
      cancelled = true;
      // Only truly destroy on page unload; switching modes hides this component instead
      // so the Google Photorealistic 3D Tileset is reused without spending extra quota.
      if (viewerRef.current && !viewerRef.current.isDestroyed()) {
        viewerRef.current.destroy();
      }
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (active && viewerRef.current && !viewerRef.current.isDestroyed()) {
      viewerRef.current.resize();
    }
  }, [active]);

  const flyToCity = (city: RealCityPreset) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(city.lng, city.lat, city.alt),
      orientation: {
        heading: Cesium.Math.toRadians(city.headingDeg),
        pitch: Cesium.Math.toRadians(city.pitchDeg),
        roll: 0,
      },
      duration: 1.8,
    });
  };

  const resetGlobe = () => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(10, 22, 16_000_000),
      duration: 1.4,
    });
  };

  const setSunToNow = () => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;
    viewer.clock.currentTime = Cesium.JulianDate.now();
  };

  return (
    <section
      className="realnow-shell"
      style={{ display: active ? 'block' : 'none' }}
      aria-label="Real Now 3D Earth"
    >
      <div ref={containerRef} className="realnow-container" />

      {loading && <div className="loading-banner">Loading Real Now 3D Earth…</div>}
      {error && <div className="loading-banner error-banner">Real Now error: {error}</div>}
      {!error && banner && (
        <div className="loading-banner warn-banner realnow-banner">
          <strong>Fallback active:</strong> {banner}
        </div>
      )}

      <aside className={`inspector-panel left realnow-panel ${panelOpen ? '' : 'collapsed'}`}>
        <div className="panel-header">
          <div>
            <h3>Real Now · Step 1</h3>
            <span className="panel-sub">{modeLabel}</span>
          </div>
          <button type="button" className="btn" onClick={() => setPanelOpen(!panelOpen)}>
            {panelOpen ? '−' : '+'}
          </button>
        </div>

        {panelOpen && (
          <>
            <div className="panel-actions">
              <button type="button" className="btn" onClick={resetGlobe}>Globe View</button>
              <button type="button" className="btn" onClick={setSunToNow}>Sync Sun Now</button>
            </div>

            <div className="panel-section">
              <div className="section-label">Data Layers &amp; Attribution</div>
              {layers.map((l) => (
                <div key={l.id} className="event-item">
                  <div className="kv-row">
                    <strong>{l.label}</strong>
                    <span className={`data-badge badge-${l.badge.toLowerCase().replace(' ', '-')}`}>
                      {l.badge}
                    </span>
                  </div>
                  <span className="event-detail">{l.source}</span>
                  <span className="event-year">
                    {l.state.toUpperCase()} · {formatUpdatedTime(l.updatedAt)}
                  </span>
                  {l.state !== 'active' && <span className="event-detail">{l.detail}</span>}
                </div>
              ))}
            </div>

            <div className="panel-section">
              <div className="section-label">City Search &amp; Fly-To</div>
              <input
                type="text"
                className="time-input"
                style={{ width: '100%' }}
                placeholder="Filter city or country…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="realnow-cities">
                {matches.map((city) => (
                  <button
                    key={city.id}
                    type="button"
                    className="btn"
                    onClick={() => flyToCity(city)}
                  >
                    {city.name}
                  </button>
                ))}
              </div>
              <span className="panel-sub">
                Orbit: drag · Tilt: right-drag / Ctrl+drag · Zoom: scroll
              </span>
            </div>
          </>
        )}
      </aside>

      <div ref={creditsRef} className="realnow-credits" aria-label="Cesium and Google attribution" />
    </section>
  );
}
