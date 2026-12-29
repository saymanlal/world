import * as THREE from 'three';
import maplibregl from 'maplibre-gl';
import { generateBuildings, pickLodLevel, type BuildingInstance } from './buildings';
import { ChunkStreamer } from './chunkStreamer';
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
    zoom: number
  ) => number | null;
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
  const localHour = ((hourUtc + lng / 15) % 24 + 24) % 24;
  const angle = ((localHour - 12) / 12) * Math.PI;
  const elev = Math.cos(angle) * (0.85 - Math.abs(lat) * 0.005);
  const daylight = Math.max(0, Math.min(1, (elev + 0.12) / 0.65));

  const sunDir = new THREE.Vector3(Math.sin(angle) * 0.9, Math.max(-0.2, elev), 0.45).normalize();
  return {
    sunDir,
    sunIntensity: 0.25 + daylight * 1.45,
    ambientIntensity: 0.35 + daylight * 0.45,
    windowGlow: Math.max(0, Math.min(1, 1 - daylight * 1.4)),
    fogColor: daylight > 0.35 ? 0x1e3852 : 0x091321,
  };
}

interface ChunkMeshGroup {
  group: THREE.Group;
  wallMat: THREE.MeshStandardMaterial;
  roofMat: THREE.MeshStandardMaterial;
  originMerc: maplibregl.MercatorCoordinate;
  scale: number;
  lod: number;
}

export interface TerraThreeController {
  layer: maplibregl.CustomLayerInterface;
  setState: (snap: MacroSnapshot | null, seed: number, yearFraction: number, visualTime: number) => void;
  setMicroHook: (hook: MicroOverlayHook | null) => void;
  dispose: () => void;
}

function buildSettlementGroup(
  seed: number,
  s: SettlementState,
  lod: 0 | 1 | 2
): ChunkMeshGroup {
  const group = new THREE.Group();
  const originMerc = maplibregl.MercatorCoordinate.fromLngLat([s.lng, s.lat], 0);
  const scale = originMerc.meterInMercatorCoordinateUnits();
  const maxBuildings = lod === 0 ? 110 : lod === 1 ? 65 : 28;
  const buildings: BuildingInstance[] = generateBuildings(seed, s, maxBuildings);

  const wallGeo = new THREE.BoxGeometry(1, 1, 1);
  const roofGeo = new THREE.ConeGeometry(0.75, 0.7, 4);
  const wallMat = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    metalness: 0.1,
    transparent: true,
    opacity: 0.1,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    roughness: 0.78,
    metalness: 0.08,
    transparent: true,
    opacity: 0.1,
  });

  const walls = new THREE.InstancedMesh(wallGeo, wallMat, buildings.length);
  const roofs = new THREE.InstancedMesh(roofGeo, roofMat, buildings.length);
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i]!;
    dummy.position.set(b.x, b.y, b.height * 0.5);
    dummy.rotation.set(0, 0, b.yaw);
    dummy.scale.set(b.width, b.depth, b.height);
    dummy.updateMatrix();
    walls.setMatrixAt(i, dummy.matrix);
    tmpColor.setHex(b.color);
    walls.setColorAt(i, tmpColor);

    if (lod === 0 && b.roofStyle !== 'flat') {
      dummy.position.set(b.x, b.y, b.height + Math.max(1.5, b.height * 0.2));
      dummy.rotation.set(Math.PI * 0.5, b.yaw + Math.PI * 0.25, 0);
      dummy.scale.set(b.width, Math.max(1.8, b.height * 0.35), b.depth);
    } else {
      dummy.scale.set(0, 0, 0);
    }
    dummy.updateMatrix();
    roofs.setMatrixAt(i, dummy.matrix);
    tmpColor.setHex(b.roofColor);
    roofs.setColorAt(i, tmpColor);
  }

  walls.instanceMatrix.needsUpdate = true;
  if (walls.instanceColor) walls.instanceColor.needsUpdate = true;
  roofs.instanceMatrix.needsUpdate = true;
  if (roofs.instanceColor) roofs.instanceColor.needsUpdate = true;

  group.add(walls);
  if (lod === 0) group.add(roofs);

  return { group, wallMat, roofMat, originMerc, scale, lod };
}

export function createTerraThreeLayer(): TerraThreeController {
  let map: maplibregl.Map | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  const camera = new THREE.Camera();
  const scene = new THREE.Scene();

  const ambient = new THREE.AmbientLight(0xd9e8ff, 0.72);
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.35);
  sun.position.set(0.5, 0.7, 0.8);
  scene.add(ambient);
  scene.add(sun);

  const streamer = new ChunkStreamer(8, 2, 14);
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
      if (obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
      }
    });
    cg.wallMat.dispose();
    cg.roofMat.dispose();
    chunks.delete(id);
  };

  const layer: maplibregl.CustomLayerInterface = {
    id: 'terra-three-layer',
    type: 'custom',
    renderingMode: '3d',
    onAdd(mapInstance, gl) {
      map = mapInstance;
      renderer = new THREE.WebGLRenderer({
        canvas: mapInstance.getCanvas(),
        context: gl,
        antialias: true,
      });
      renderer.autoClear = false;
    },
    render(_gl, options) {
      if (!map || !renderer || !snapshot) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastFrame) / 1000);
      lastFrame = now;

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

      const sky = computeSunState(center.lat, center.lng, yearFraction);
      sun.position.copy(sky.sunDir);
      sun.intensity = sky.sunIntensity;
      ambient.intensity = sky.ambientIntensity;

      const stream = streamer.update(center.lat, center.lng, zoom, snapshot.settlements, dt);
      for (const id of stream.toUnload) clearChunk(id);
      for (const s of stream.toLoad) {
        clearChunk(s.id);
        const cg = buildSettlementGroup(seed, s, lod);
        chunks.set(s.id, cg);
        scene.add(cg.group);
      }

      const m = new THREE.Matrix4().fromArray(options.defaultProjectionData.mainMatrix);
      renderer.resetState();

      const microTargetId = microHook
        ? microHook.update(
            scene,
            snapshot.settlements,
            seed,
            snapshot.year,
            yearFraction,
            visualTime,
            center.lat,
            center.lng,
            zoom
          )
        : null;

      for (const ac of stream.active) {
        const cg = chunks.get(ac.settlementId);
        if (!cg) continue;
        cg.wallMat.opacity = ac.opacity;
        cg.roofMat.opacity = ac.opacity;
        cg.wallMat.emissive.setHex(0xffc966);
        cg.wallMat.emissiveIntensity = sky.windowGlow * 0.25;

        const l = new THREE.Matrix4()
          .makeTranslation(cg.originMerc.x, cg.originMerc.y, cg.originMerc.z)
          .scale(new THREE.Vector3(cg.scale, -cg.scale, cg.scale));
        camera.projectionMatrix = m.clone().multiply(l);
        for (const other of chunks.values()) {
          other.group.visible = other === cg;
        }
        microHook?.setVisible(microTargetId === ac.settlementId);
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
    dispose() {
      for (const id of Array.from(chunks.keys())) clearChunk(id);
      microHook?.dispose();
      renderer?.dispose();
    },
  };
}
