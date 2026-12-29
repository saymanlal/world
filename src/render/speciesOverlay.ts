import * as THREE from 'three';
import { hashSeeds } from '../sim/prng';
import { wrap01 } from '../sim/motion';
import { behaviorForAnimal, SPECIES_CATALOG, type AnimalBehavior, type SpeciesProfile } from '../sim/speciesCatalog';
import type { SettlementState } from '../sim/types';

export interface LiveAnimalSample {
  id: number;
  speciesId: string;
  name: string;
  habitat: string;
  ageYears: number;
  hunger: number;
  behavior: AnimalBehavior;
  speed: number;
  lat: number;
  lng: number;
  population: number;
  extinct: boolean;
}

export interface SpeciesOverlayController {
  group: THREE.Group;
  lastAnimals: LiveAnimalSample[];
  update: (
    settlement: SettlementState,
    seed: number,
    visualTime: number,
    maxCount: number,
    fleeing: boolean,
    speciesPopMap: Map<string, { population: number; extinct: boolean }>
  ) => void;
  dispose: () => void;
}

const MAX_ANIMALS = 96;

function pickSpeciesForSettlement(s: SettlementState, idx: number): SpeciesProfile {
  const latAbs = Math.abs(s.lat);
  const pool = SPECIES_CATALOG.filter((sp) => {
    if (sp.isFlying) return true;
    if (sp.isAquatic) return s.hasPort || sp.habitat === 'freshwater';
    if (sp.habitat === 'domestic') return true;
    if (sp.habitat === 'polar') return latAbs >= 50;
    if (sp.habitat === 'desert') return latAbs >= 12 && latAbs <= 36;
    if (sp.habitat === 'savanna') return latAbs <= 35;
    if (sp.habitat === 'mountain') return true;
    return true;
  });
  return pool[idx % pool.length] ?? SPECIES_CATALOG[0]!;
}

export function createSpeciesOverlay(): SpeciesOverlayController {
  const group = new THREE.Group();
  const bodyGeo = new THREE.BoxGeometry(1.4, 0.7, 0.8);
  const headGeo = new THREE.BoxGeometry(0.6, 0.52, 0.52);
  const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.04 });
  const headMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.04 });

  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, MAX_ANIMALS);
  const heads = new THREE.InstancedMesh(headGeo, headMat, MAX_ANIMALS);
  bodies.count = 0;
  heads.count = 0;
  group.add(bodies, heads);

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const lastAnimals: LiveAnimalSample[] = [];

  return {
    group,
    lastAnimals,
    update(settlement, seed, visualTime, maxCount, fleeing, speciesPopMap) {
      const count = Math.min(MAX_ANIMALS, maxCount);
      lastAnimals.length = 0;

      for (let i = 0; i < count; i++) {
        const sp = pickSpeciesForSettlement(settlement, i);
        const h = hashSeeds(seed, settlement.id, i + 1, 0xa11a);
        const phase = wrap01(((h % 1000) / 1000) + visualTime * (0.04 + sp.speed * 0.008));
        const hunger = 15 + ((h >>> 6) + Math.floor(phase * 100)) % 82;
        const behavior = behaviorForAnimal(sp.id, phase, hunger, fleeing);
        const speedMult = behavior === 'flee' ? 1.9 : behavior === 'hunt' ? 1.55 : behavior === 'sleep' ? 0.0 : behavior === 'graze' ? 0.25 : 1.0;

        // Habitat placement around settlement
        const ring = sp.isAquatic ? 160 : sp.habitat === 'domestic' ? 58 : sp.isFlying ? 95 : 118;
        const baseAng = ((h % 360) * Math.PI) / 180;
        const orbitAng = baseAng + visualTime * (0.05 + sp.speed * 0.012) * speedMult * (i % 2 === 0 ? 1 : -1);
        const wobble = Math.sin(visualTime * 1.4 + i) * (behavior === 'herd' ? 3 : 9);

        let x = Math.cos(orbitAng) * (ring + wobble);
        let y = Math.sin(orbitAng) * (ring + wobble);
        let z = sp.relativeSize * 0.42;
        if (sp.isAquatic) {
          y = -Math.abs(y) - 90;
          z = sp.id === 'whale' ? 0.55 : 0.3;
        } else if (sp.isFlying) {
          z = 16 + Math.sin(visualTime * 2.1 + i) * 3.5;
        } else if (behavior === 'sleep') {
          z = sp.relativeSize * 0.2;
        }

        const facing = orbitAng + Math.PI * 0.5;
        const sc = sp.relativeSize;
        dummy.position.set(x, y, z);
        dummy.rotation.set(behavior === 'sleep' ? 0.15 : 0, 0, facing);
        dummy.scale.set(
          sc * (sp.isFlying ? 0.8 + Math.abs(Math.sin(visualTime * 7 + i)) * 0.5 : 1),
          sc * (sp.isFlying ? 1.5 : 1),
          sc
        );
        dummy.updateMatrix();
        bodies.setMatrixAt(i, dummy.matrix);
        tmpColor.setHex(behavior === 'die' ? 0x555555 : sp.color);
        bodies.setColorAt(i, tmpColor);

        dummy.position.set(
          x + Math.cos(facing) * 0.8 * sc,
          y + Math.sin(facing) * 0.8 * sc,
          z + (sp.id === 'camel' || sp.id === 'elephant' ? 0.45 * sc : 0.18 * sc)
        );
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        heads.setMatrixAt(i, dummy.matrix);
        tmpColor.setHex(sp.accentColor);
        heads.setColorAt(i, tmpColor);

        const popInfo = speciesPopMap.get(sp.id);
        lastAnimals.push({
          id: settlement.id * 1000 + i + 1,
          speciesId: sp.id,
          name: sp.name,
          habitat: sp.habitat,
          ageYears: 1 + ((h >>> 10) % 14),
          hunger,
          behavior,
          speed: Number((sp.speed * speedMult).toFixed(1)),
          lat: settlement.lat + y / 111320,
          lng: settlement.lng + x / (111320 * Math.max(0.2, Math.cos((settlement.lat * Math.PI) / 180))),
          population: popInfo?.population ?? sp.initialPop,
          extinct: popInfo?.extinct ?? false,
        });
      }

      bodies.count = count;
      heads.count = count;
      bodies.instanceMatrix.needsUpdate = true;
      heads.instanceMatrix.needsUpdate = true;
      if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
      if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
    },
    dispose() {
      bodyGeo.dispose();
      headGeo.dispose();
      bodyMat.dispose();
      headMat.dispose();
    },
  };
}
