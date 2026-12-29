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
import type { LiveAnimalSample } from './speciesOverlay';
import type { VisiblePersonSample } from './microOverlay';
import { probeGlbModels } from './modelLoader';
import { updateAmbientForZoom } from '../state/ambientAudio';
import { useAppStore, type CameraTarget } from '../state/store';
import { getVisualTime, subscribeVisualTime } from '../state/visualClock';

export interface LiveTelemetryHandle {
  getPeople: () => VisiblePersonSample[];
  getAnimals: () => LiveAnimalSample[];
  getFps: () => number;
  getQualityTier: () => string;
  projectPoint: (lng: number, lat: number) => { x: number; y: number } | null;
}

interface GlobeViewProps {
  flyTarget: CameraTarget | null;
  bloodline?: readonly BloodlineNode[];
  onTelemetryReady?: (handle: LiveTelemetryHandle) => void;
}

export function GlobeView({ flyTarget, bloodline = [], onTelemetryReady }: GlobeViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const threeRef = useRef<TerraThreeController | null>(null);
  const microRef = useRef<{ lastSamples: VisiblePersonSample[]; lastAnimals: LiveAnimalSample[] } | null>(null);

  const presentDay = useAppStore((s) => s.presentDay);
  const snapshot = useAppStore((s) => s.snapshot);
  const seed = useAppStore((s) => s.seed);
  const yearFraction = useAppStore((s) => s.yearFraction);
  const mapLayer = useAppStore((s) => s.mapLayer);
  const setCamera = useAppStore((s) => s.setCamera);
  const setMapReady = useAppStore((s) => s.setMapReady);
  const setMapError = useAppStore((s) => s.setMapError);
  const setSelectedSettlementId = useAppStore((s) => s.setSelectedSettlementId);
  const setSelectedPersonId = useAppStore((s) => s.setSelectedPersonId);
  const setSelectedVehicle = useAppStore((s) => s.setSelectedVehicle);
  const setSelectedAnimal = useAppStore((s) => s.setSelectedAnimal);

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
      const z = Number(map.getZoom().toFixed(2));
      updateAmbientForZoom(z);
      setCamera({
        lng: Number(c.lng.toFixed(4)),
        lat: Number(c.lat.toFixed(4)),
        zoom: z,
        pitch: Number(map.getPitch().toFixed(1)),
        bearing: Number(map.getBearing().toFixed(1)),
      });
    };

    map.on('load', () => {
      void probeGlbModels();
      ensureMacroLayers(
        map,
        (id, flyToStreet) => {
          setSelectedVehicle(null);
          setSelectedAnimal(null);
          setSelectedPersonId(null);
          setSelectedSettlementId(id);
          if (flyToStreet) {
            const st = useAppStore.getState().snapshot?.settlements.find((s) => s.id === id);
            if (st) {
              map.flyTo({ center: [st.lng, st.lat], zoom: 13.6, pitch: 58, bearing: -10, duration: 1500, essential: true });
            }
          }
        },
        (vehicle) => {
          setSelectedAnimal(null);
          setSelectedSettlementId(null);
          setSelectedPersonId(null);
          setSelectedVehicle(vehicle);
        }
      );

      const st0 = useAppStore.getState();
      if (st0.snapshot) {
        updateMacroLayers(map, st0.snapshot, st0.seed, st0.mapLayer);
        updateGlobeMotion(map, st0.snapshot, st0.seed, getVisualTime());
      }
      setMapReady(true);

      void Promise.all([import('./threeLayer'), import('./microOverlay')]).then(
        ([{ createTerraThreeLayer }, { createMicroOverlay }]) => {
          if (!mapRef.current) return;
          const ctrl = createTerraThreeLayer();
          const micro = createMicroOverlay(
            () => useAppStore.getState().snapshot,
            () => useAppStore.getState().activeReplayEvent
          );
          ctrl.setMicroHook(micro);
          threeRef.current = ctrl;
          microRef.current = micro;
          const st = useAppStore.getState();
          ctrl.setState(st.snapshot, st.seed, st.yearFraction, getVisualTime());
          map.addLayer(ctrl.layer);
          onTelemetryReady?.({
            getPeople: () => micro.lastSamples,
            getAnimals: () => micro.lastAnimals,
            getFps: () => ctrl.getFps(),
            getQualityTier: () => ctrl.getQualityTier(),
            projectPoint: (lng, lat) => {
              const p = map.project([lng, lat]);
              return Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null;
            },
          });
        }
      );
    });

    map.on('moveend', syncCamera);
    map.on('error', (e) => {
      if (e.error && /WebGL/i.test(e.error.message)) setMapError(e.error.message);
    });

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
      const key = ev.key.toLowerCase();
      if (key === 'r') map.flyTo({ center: [28, 24], zoom: 1.75, pitch: 0, bearing: 0, duration: 1100 });
      else if (key === '+' || key === '=') map.zoomIn({ duration: 250 });
      else if (key === '-') map.zoomOut({ duration: 250 });
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      threeRef.current?.dispose();
      threeRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [onTelemetryReady, setCamera, setMapError, setMapReady, setSelectedAnimal, setSelectedPersonId, setSelectedSettlementId, setSelectedVehicle]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !snapshot) return;
    updateMacroLayers(map, snapshot, seed, mapLayer);
    updateGlobeMotion(map, snapshot, seed, getVisualTime());
  }, [snapshot, seed, mapLayer]);

  useEffect(() => {
    let lastCarrierPush = 0;
    let lastFollowPush = 0;
    return subscribeVisualTime((vt) => {
      const st = useAppStore.getState();
      threeRef.current?.setState(st.snapshot, st.seed, st.yearFraction, vt);
      const map = mapRef.current;
      if (!map || !st.snapshot) return;
      const now = performance.now();
      if (now - lastCarrierPush >= 40) {
        lastCarrierPush = now;
        updateGlobeMotion(map, st.snapshot, st.seed, vt);
      }
      // Smoothly track followed person when PersonInspector Follow is active
      if (st.followingPersonId !== null && now - lastFollowPush >= 220) {
        const target = microRef.current?.lastSamples.find((p) => p.personId === st.followingPersonId);
        if (target) {
          lastFollowPush = now;
          map.easeTo({ center: [target.lng, target.lat], zoom: Math.max(15.2, map.getZoom()), duration: 210 });
        }
      }
    });
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (map) updateBloodlineLayer(map, bloodline);
  }, [bloodline]);

  useEffect(() => {
    threeRef.current?.setState(snapshot, seed, yearFraction, getVisualTime());
  }, [snapshot, seed, yearFraction]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const vis = presentDay ? 'visible' : 'none';
    for (const id of PRESENT_DAY_LAYER_IDS) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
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
