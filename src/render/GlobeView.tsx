import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { buildTerraStyle, PRESENT_DAY_LAYER_IDS } from './mapStyle';
import {
  ensureMacroLayers,
  updateBloodlineLayer,
  updateGlobeMotion,
  updateMacroLayers,
} from './macroLayers';
import type { BloodlineNode } from '../sim/bloodline';
import type { TerraThreeController } from './threeLayer';
import { useAppStore, type CameraTarget } from '../state/store';
import { getVisualTime, subscribeVisualTime } from '../state/visualClock';

interface GlobeViewProps {
  flyTarget: CameraTarget | null;
  bloodline?: readonly BloodlineNode[];
  onMapReady?: (map: maplibregl.Map) => void;
  onThreeReady?: (ctrl: TerraThreeController) => void;
}

export function GlobeView({ flyTarget, bloodline = [], onMapReady, onThreeReady }: GlobeViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const threeRef = useRef<TerraThreeController | null>(null);

  const presentDay = useAppStore((s) => s.presentDay);
  const snapshot = useAppStore((s) => s.snapshot);
  const seed = useAppStore((s) => s.seed);
  const yearFraction = useAppStore((s) => s.yearFraction);
  const setCamera = useAppStore((s) => s.setCamera);
  const setMapReady = useAppStore((s) => s.setMapReady);
  const setMapError = useAppStore((s) => s.setMapError);
  const setSelectedSettlementId = useAppStore((s) => s.setSelectedSettlementId);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const initial = useAppStore.getState().camera;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container,
        style: buildTerraStyle(useAppStore.getState().presentDay),
        center: [initial.lng, initial.lat],
        zoom: initial.zoom,
        pitch: initial.pitch,
        bearing: initial.bearing,
        maxPitch: 80,
        attributionControl: false,
        canvasContextAttributes: { antialias: true },
        fadeDuration: 250,
      });
    } catch (err) {
      setMapError(err instanceof Error ? err.message : 'WebGL initialization failed');
      return;
    }

    mapRef.current = map;

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-left');

    const syncCamera = () => {
      const c = map.getCenter();
      setCamera({
        lng: Number(c.lng.toFixed(4)),
        lat: Number(c.lat.toFixed(4)),
        zoom: Number(map.getZoom().toFixed(2)),
        pitch: Number(map.getPitch().toFixed(1)),
        bearing: Number(map.getBearing().toFixed(1)),
      });
    };

    map.on('load', () => {
      ensureMacroLayers(map, (id) => setSelectedSettlementId(id));
      const snap = useAppStore.getState().snapshot;
      if (snap) {
        updateMacroLayers(map, snap);
        updateGlobeMotion(map, snap, useAppStore.getState().seed, getVisualTime());
      }
      setMapReady(true);
      onMapReady?.(map);

      // Lazy-load Three.js custom layer to keep initial JS lean
      void Promise.all([import('./threeLayer'), import('./microOverlay')]).then(
        ([{ createTerraThreeLayer }, { createMicroOverlay }]) => {
          if (!mapRef.current) return;
          const ctrl = createTerraThreeLayer();
          const micro = createMicroOverlay(() => useAppStore.getState().snapshot);
          ctrl.setMicroHook(micro);
          threeRef.current = ctrl;
          const st = useAppStore.getState();
          ctrl.setState(st.snapshot, st.seed, st.yearFraction, getVisualTime());
          map.addLayer(ctrl.layer);
          onThreeReady?.(ctrl);
        }
      );
    });

    map.on('moveend', syncCamera);

    map.on('error', (e) => {
      // Tile fetch errors shouldn't block the app UI permanently
      if (e.error && /WebGL/i.test(e.error.message)) {
        setMapError(e.error.message);
      }
    });

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
      const key = ev.key.toLowerCase();
      if (key === 'r') {
        map.flyTo({ center: [28, 24], zoom: 1.75, pitch: 0, bearing: 0, duration: 1100 });
      } else if (key === '+' || key === '=') {
        map.zoomIn({ duration: 250 });
      } else if (key === '-') {
        map.zoomOut({ duration: 250 });
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      threeRef.current?.dispose();
      threeRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [onMapReady, onThreeReady, setCamera, setMapError, setMapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !snapshot) return;
    updateMacroLayers(map, snapshot);
    updateGlobeMotion(map, snapshot, seed, getVisualTime());
  }, [snapshot, seed]);

  useEffect(() => {
    let lastCarrierPush = 0;
    return subscribeVisualTime((vt) => {
      const st = useAppStore.getState();
      threeRef.current?.setState(st.snapshot, st.seed, st.yearFraction, vt);
      const map = mapRef.current;
      if (!map || !st.snapshot) return;
      const now = performance.now();
      if (now - lastCarrierPush >= 33) {
        lastCarrierPush = now;
        updateGlobeMotion(map, st.snapshot, st.seed, vt);
      }
    });
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    updateBloodlineLayer(map, bloodline);
  }, [bloodline]);

  useEffect(() => {
    threeRef.current?.setState(snapshot, seed, yearFraction, getVisualTime());
  }, [snapshot, seed, yearFraction]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const vis = presentDay ? 'visible' : 'none';
    for (const id of PRESENT_DAY_LAYER_IDS) {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', vis);
      }
    }
  }, [presentDay]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    map.flyTo({
      center: [flyTarget.lng, flyTarget.lat],
      zoom: flyTarget.zoom,
      pitch: flyTarget.pitch,
      bearing: flyTarget.bearing,
      duration: 1400,
      essential: true,
    });
  }, [flyTarget]);

  return <div ref={containerRef} className="globe-container" />;
}
