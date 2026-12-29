import * as THREE from 'three';
import { deriveAnimalAtTime, derivePersonAtTime, visiblePersonCountForSettlement } from '../sim/people';
import type { MacroSnapshot, SettlementState } from '../sim/types';
import type { MicroOverlayHook } from './threeLayer';

export const MAX_RENDERED_PEOPLE = 500;
export const MAX_RENDERED_ANIMALS = 64;

export interface VisiblePersonSample {
  personId: number;
  settlementId: number;
  name: string;
  job: string;
  activity: string;
  x: number;
  y: number;
  lat: number;
  lng: number;
}

export function createMicroOverlay(
  getSnapshot: () => MacroSnapshot | null
): MicroOverlayHook & { lastSamples: VisiblePersonSample[] } {
  const group = new THREE.Group();
  const bodyGeo = new THREE.CapsuleGeometry(0.45, 1.1, 3, 6);
  const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.05 });
  const peopleMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, MAX_RENDERED_PEOPLE);
  peopleMesh.count = 0;

  const animalGeo = new THREE.BoxGeometry(1.1, 0.7, 0.75);
  const animalMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.02 });
  const animalMesh = new THREE.InstancedMesh(animalGeo, animalMat, MAX_RENDERED_ANIMALS);
  animalMesh.count = 0;

  group.add(peopleMesh);
  group.add(animalMesh);

  let attached = false;
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const lastSamples: VisiblePersonSample[] = [];

  return {
    lastSamples,
    update(scene, settlements, seed, year, yearFraction, camLat, camLng, zoom, microVisible) {
      if (!attached) {
        scene.add(group);
        attached = true;
      }

      if (!microVisible || zoom < 10.5 || settlements.length === 0) {
        peopleMesh.count = 0;
        animalMesh.count = 0;
        lastSamples.length = 0;
        return;
      }

      const snap = getSnapshot();
      // Pick closest settlement to camera for street-level micro scene
      let nearest: SettlementState | null = null;
      let bestDist = Infinity;
      for (const s of settlements) {
        const dl = s.lat - camLat;
        const dn = s.lng - camLng;
        const d2 = dl * dl + dn * dn;
        if (d2 < bestDist) {
          bestDist = d2;
          nearest = s;
        }
      }
      if (!nearest || bestDist > 16) {
        peopleMesh.count = 0;
        animalMesh.count = 0;
        return;
      }

      const lang = snap?.languages.find((l) => l.id === nearest!.languageId);
      const rel = snap?.religions.find((r) => r.id === nearest!.religionId);
      const pCount = Math.min(MAX_RENDERED_PEOPLE, visiblePersonCountForSettlement(nearest, 120));
      lastSamples.length = 0;

      for (let i = 0; i < pCount; i++) {
        const p = derivePersonAtTime(seed, nearest, lang, rel, i + 1, year, yearFraction);
        const bob = p.walkPhase > 0 ? Math.abs(Math.sin(p.walkPhase)) * 0.22 : 0;
        dummy.position.set(p.x, p.y, 1.0 + bob);
        dummy.rotation.set(Math.PI * 0.5, p.facing, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        peopleMesh.setMatrixAt(i, dummy.matrix);

        tmpColor.set(
          p.activity === 'work'
            ? '#e8b55a'
            : p.activity === 'learn'
              ? '#7ab3e8'
              : p.activity === 'worship'
                ? '#c98be8'
                : p.activity === 'socialise'
                  ? '#5cc796'
                  : p.activity === 'sleep'
                    ? '#4d5c6e'
                    : '#edf4fb'
        );
        peopleMesh.setColorAt(i, tmpColor);

        if (i < 16) {
          lastSamples.push({
            personId: i + 1,
            settlementId: nearest.id,
            name: p.name,
            job: p.job,
            activity: p.activity,
            x: p.x,
            y: p.y,
            lat: nearest.lat + p.y / 111320,
            lng: nearest.lng + p.x / (111320 * Math.max(0.2, Math.cos((nearest.lat * Math.PI) / 180))),
          });
        }
      }
      peopleMesh.count = pCount;
      peopleMesh.instanceMatrix.needsUpdate = true;
      if (peopleMesh.instanceColor) peopleMesh.instanceColor.needsUpdate = true;

      const aCount = Math.min(MAX_RENDERED_ANIMALS, 16);
      for (let i = 0; i < aCount; i++) {
        const a = deriveAnimalAtTime(seed, nearest, i + 1, year, yearFraction);
        dummy.position.set(a.x, a.y, 0.45);
        dummy.rotation.set(0, 0, a.facing);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        animalMesh.setMatrixAt(i, dummy.matrix);
        tmpColor.setHex(a.color);
        animalMesh.setColorAt(i, tmpColor);
      }
      animalMesh.count = aCount;
      animalMesh.instanceMatrix.needsUpdate = true;
      if (animalMesh.instanceColor) animalMesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      bodyGeo.dispose();
      bodyMat.dispose();
      animalGeo.dispose();
      animalMat.dispose();
    },
  };
}
