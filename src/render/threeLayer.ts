import * as THREE from 'three';
import maplibregl from 'maplibre-gl';
import { pickLodLevel } from './cityLayout';
import { buildSettlementGroup, type ChunkMeshGroup } from './cityMeshes';
import { ChunkStreamer } from './chunkStreamer';
import { AdaptiveQualityController, type QualityBudget } from './quality';
import type { MacroSnapshot, SettlementState } from '../sim/types';

export interface MicroOverlayHook {
  update: (
    scene: THREE.Scene,
    settlements: readonly SettlementState[],
    seed: number,
    year: number,
    yearFraction: number,
    visualTime: number,
    camLat: number,
    camLng: number,
    zoom: number,
    budget: QualityBudget
  ) => { settlementId: number | null; skyDarken: number; shakeX: number; shakeY: number };
  setVisible: (visible: boolean) => void;
  dispose: () => void;
}

export interface SkyState {
  sunDir: THREE.Vector3;
  sunIntensity: number;
  ambientIntensity: number;
  windowGlow: number;
  fogColor: number;
}

export function computeSunState(lat: number, lng: number, yearFraction: number): SkyState {
  const dayFloat = yearFraction * 365;
  const hourUtc = (dayFloat - Math.floor(dayFloat)) * 24;
  const localHour = (((hourUtc + lng / 15) % 24) + 24) % 24;
  const angle = ((localHour - 12) / 12) * Math.PI;
  const elev = Math.cos(angle) * (0.85 - Math.abs(lat) * 0.005);
  const daylight = Math.max(0, Math.min(1, (elev + 0.12) / 0.65));

  const sunDir = new THREE.Vector3(Math.sin(angle) * 0.9, Math.max(-0.2, elev), 0.45).normalize();
  return {
    sunDir,
    sunIntensity: 0.28 + daylight * 1.45,
    ambientIntensity: 0.36 + daylight * 0.46,
    windowGlow: Math.max(0, Math.min(1, 1 - daylight * 1.35)),
    fogColor: daylight > 0.35 ? 0x1e3852 : 0x091321,
  };
}

export interface TerraThreeController {
  layer: maplibregl.CustomLayerInterface;
  setState: (snap: MacroSnapshot | null, seed: number, yearFraction: number, visualTime: number) => void;
  setMicroHook: (hook: MicroOverlayHook | null) => void;
  getFps: () => number;
  getQualityTier: () => string;
  dispose: () => void;
}

export function createTerraThreeLayer(): TerraThreeController {
  let map: maplibregl.Map | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  const camera = new THREE.Camera();
  const scene = new THREE.Scene();

  const ambient = new THREE.AmbientLight(0xd9e8ff, 0.72);
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.35);
  sun.position.set(0.5, 0.7, 0.8);
  scene.add(ambient, sun);

  const streamer = new ChunkStreamer(6, 2, 12);
  const quality = new AdaptiveQualityController();
  const chunks = new Map<number, ChunkMeshGroup>();
  let snapshot: MacroSnapshot | null = null;
  let seed = 42;
  let yearFraction = 0.35;
  let visualTime = 0;
  let microHook: MicroOverlayHook | null = null;
  let lastFrame = performance.now();

  const clearChunk = (id: number) => {
    const cg = chunks.get(id);
    if (!cg) return;
    scene.remove(cg.group);
    cg.group.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) obj.geometry.dispose();
    });
    for (const m of cg.materials) m.dispose();
    chunks.delete(id);
  };

  const layer: maplibregl.CustomLayerInterface = {
    id: 'terra-three-layer',
    type: 'custom',
    renderingMode: '3d',
    onAdd(mapInstance, gl) {
      map = mapInstance;
      renderer = new THREE.WebGLRenderer({ canvas: mapInstance.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
    },
    render(_gl, options) {
      if (!map || !renderer || !snapshot) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastFrame) / 1000);
      lastFrame = now;
      const budget = quality.pushFrame(dt, now);

      const center = map.getCenter();
      const zoom = map.getZoom();
      const lod = pickLodLevel(zoom);
      if (lod === -1) {
        if (chunks.size > 0) {
          for (const id of Array.from(chunks.keys())) clearChunk(id);
          streamer.clear();
        }
        return;
      }

      const stream = streamer.update(center.lat, center.lng, zoom, snapshot.settlements, dt);
      for (const id of stream.toUnload) clearChunk(id);
      for (const s of stream.toLoad) {
        clearChunk(s.id);
        const cg = buildSettlementGroup(seed, s, lod, budget.maxBuildings);
        chunks.set(s.id, cg);
        scene.add(cg.group);
      }

      const microState = microHook
        ? microHook.update(scene, snapshot.settlements, seed, snapshot.year, yearFraction, visualTime, center.lat, center.lng, zoom, budget)
        : { settlementId: null, skyDarken: 0, shakeX: 0, shakeY: 0 };

      const sky = computeSunState(center.lat, center.lng, yearFraction);
      sun.position.copy(sky.sunDir);
      sun.intensity = Math.max(0.1, sky.sunIntensity * (1 - microState.skyDarken * 0.7));
      ambient.intensity = Math.max(0.14, sky.ambientIntensity * (1 - microState.skyDarken * 0.65));

      const m = new THREE.Matrix4().fromArray(options.defaultProjectionData.mainMatrix);
      renderer.resetState();

      for (const ac of stream.active) {
        const cg = chunks.get(ac.settlementId);
        if (!cg) continue;
        for (const mat of cg.materials) {
          if ('opacity' in mat && mat !== cg.winMat) {
            (mat as THREE.MeshStandardMaterial).opacity = ac.opacity;
          }
        }
        cg.winMat.opacity = Math.min(ac.opacity, 0.28 + sky.windowGlow * 0.72);
        const l = new THREE.Matrix4()
          .makeTranslation(cg.originMerc.x + microState.shakeX * cg.scale, cg.originMerc.y + microState.shakeY * cg.scale, cg.originMerc.z)
          .scale(new THREE.Vector3(cg.scale, -cg.scale, cg.scale));
        camera.projectionMatrix = m.clone().multiply(l);
        for (const other of chunks.values()) other.group.visible = other === cg;
        microHook?.setVisible(microState.settlementId === ac.settlementId);
        renderer.render(scene, camera);
      }
      map.triggerRepaint();
    },
  };

  return {
    layer,
    setState(snap, nextSeed, nextFrac, nextVisualTime) {
      snapshot = snap;
      seed = nextSeed;
      yearFraction = nextFrac;
      visualTime = nextVisualTime;
    },
    setMicroHook(hook) {
      microHook = hook;
    },
    getFps: () => quality.getFps(),
    getQualityTier: () => quality.getBudget().tier,
    dispose() {
      for (const id of Array.from(chunks.keys())) clearChunk(id);
      microHook?.dispose();
      renderer?.dispose();
    },
  };
}
