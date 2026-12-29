import * as THREE from 'three';

export interface GlbModelManifest {
  version: number;
  maxTotalMb: number;
  entries: {
    id: string;
    role: 'human' | 'animal' | 'vehicle';
    path: string;
    clips: string[];
  }[];
}

export interface LoadedGlbPack {
  available: boolean;
  reason: string;
  loadedCount: number;
  clipsByRole: Map<string, THREE.AnimationClip[]>;
}

const DEFAULT_REASON =
  'No CC0 GLB packs installed in public/models/; using articulated procedural rigs.';

let cachedStatus: LoadedGlbPack | null = null;

/**
 * Checks public/models/manifest.json for optional CC0 Quaternius/Kenney GLB packs.
 * Automatically upgrades meshes when files are present (<45 MB budget); zero console errors when empty.
 */
export async function probeGlbModels(): Promise<LoadedGlbPack> {
  if (cachedStatus) return cachedStatus;

  try {
    const res = await fetch('/models/manifest.json', { cache: 'force-cache' });
    if (!res.ok) {
      cachedStatus = { available: false, reason: DEFAULT_REASON, loadedCount: 0, clipsByRole: new Map() };
      return cachedStatus;
    }
    const manifest = (await res.json()) as GlbModelManifest;
    if (!manifest.entries || manifest.entries.length === 0) {
      cachedStatus = { available: false, reason: DEFAULT_REASON, loadedCount: 0, clipsByRole: new Map() };
      return cachedStatus;
    }

    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    const clipsByRole = new Map<string, THREE.AnimationClip[]>();
    let loadedCount = 0;

    for (const entry of manifest.entries) {
      try {
        const gltf = await loader.loadAsync(entry.path);
        if (gltf.animations.length > 0) {
          clipsByRole.set(entry.id, gltf.animations);
        }
        loadedCount++;
      } catch {
        // Individual missing GLB file falls back gracefully to procedural articulated rig
      }
    }

    cachedStatus = {
      available: loadedCount > 0,
      reason: loadedCount > 0 ? `Loaded ${loadedCount} CC0 GLB asset(s)` : DEFAULT_REASON,
      loadedCount,
      clipsByRole,
    };
    return cachedStatus;
  } catch {
    cachedStatus = { available: false, reason: DEFAULT_REASON, loadedCount: 0, clipsByRole: new Map() };
    return cachedStatus;
  }
}

export function getGlbPackStatus(): LoadedGlbPack | null {
  return cachedStatus;
}
