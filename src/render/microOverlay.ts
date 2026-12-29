import * as THREE from 'three';
import { deriveSmokeParticle, wrap01 } from '../sim/motion';
import { deriveAnimalAtTime, derivePersonAtTime, visiblePersonCountForSettlement } from '../sim/people';
import type { MacroSnapshot, SettlementState } from '../sim/types';
import type { MicroOverlayHook } from './threeLayer';

export const MAX_RENDERED_PEOPLE = 500;
export const MAX_RENDERED_ANIMALS = 64;
export const MAX_SMOKE_PARTICLES = 24;
export const MAX_WATER_RIPPLES = 12;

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

  const smokeGeo = new THREE.SphereGeometry(0.85, 6, 5);
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0ea,
    roughness: 0.95,
    transparent: true,
    opacity: 0.42,
  });
  const smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE_PARTICLES);
  smokeMesh.count = 0;

  const waterGeo = new THREE.RingGeometry(1.4, 2.2, 16);
  const waterMat = new THREE.MeshBasicMaterial({
    color: 0x6fd0f0,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
  });
  const waterMesh = new THREE.InstancedMesh(waterGeo, waterMat, MAX_WATER_RIPPLES);
  waterMesh.count = 0;

  group.add(peopleMesh, animalMesh, smokeMesh, waterMesh);

  let attached = false;
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const lastSamples: VisiblePersonSample[] = [];

  return {
    lastSamples,
    setVisible(visible: boolean) {
      group.visible = visible;
    },
    update(scene, settlements, seed, year, yearFraction, visualTime, camLat, camLng, zoom) {
      if (!attached) {
        scene.add(group);
        attached = true;
      }

      if (zoom < 7.2 || settlements.length === 0) {
        peopleMesh.count = 0;
        animalMesh.count = 0;
        smokeMesh.count = 0;
        waterMesh.count = 0;
        lastSamples.length = 0;
        return null;
      }

      const snap = getSnapshot();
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
      if (!nearest || bestDist > 25) {
        peopleMesh.count = 0;
        animalMesh.count = 0;
        smokeMesh.count = 0;
        waterMesh.count = 0;
        return null;
      }

      // 1. Rising chimney / hearth smoke (visible at city & street zoom)
      for (let i = 0; i < MAX_SMOKE_PARTICLES; i++) {
        const sp = deriveSmokeParticle(seed, nearest.id, i + 1, visualTime);
        dummy.position.set(sp.x, sp.y, sp.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(sp.scale, sp.scale, sp.scale);
        dummy.updateMatrix();
        smokeMesh.setMatrixAt(i, dummy.matrix);
      }
      smokeMesh.count = MAX_SMOKE_PARTICLES;
      smokeMesh.instanceMatrix.needsUpdate = true;

      // 2. Water ripples near settlement river/harbor edge
      for (let i = 0; i < MAX_WATER_RIPPLES; i++) {
        const phase = wrap01(visualTime * 0.25 + i / MAX_WATER_RIPPLES);
        const rx = -75 + (i % 4) * 26;
        const ry = -65 + Math.floor(i / 4) * 22;
        const sc = 0.6 + phase * 2.4;
        dummy.position.set(rx, ry, 0.3);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(sc, sc, 1);
        dummy.updateMatrix();
        waterMesh.setMatrixAt(i, dummy.matrix);
      }
      waterMesh.count = MAX_WATER_RIPPLES;
      waterMesh.instanceMatrix.needsUpdate = true;

      // 3. People & animals at street/city zoom (>= 9.5), driven by visualTime
      if (zoom < 9.5) {
        peopleMesh.count = 0;
        animalMesh.count = 0;
        lastSamples.length = 0;
        return nearest.id;
      }

      const lang = snap?.languages.find((l) => l.id === nearest!.languageId);
      const rel = snap?.religions.find((r) => r.id === nearest!.religionId);
      const pCount = Math.min(MAX_RENDERED_PEOPLE, visiblePersonCountForSettlement(nearest, 120));
      lastSamples.length = 0;

      // Combine macro yearFraction with continuous visualTime so people walk at ANY sim speed
      const visualDayFrac = wrap01(yearFraction + visualTime * 0.00018);

      for (let i = 0; i < pCount; i++) {
        const p = derivePersonAtTime(seed, nearest, lang, rel, i + 1, year, visualDayFrac);
        const localPhase = visualTime * 3.2 + i * 0.7;
        const strollX = p.activity === 'sleep' ? 0 : Math.sin(localPhase * 0.45) * 3.5;
        const strollY = p.activity === 'sleep' ? 0 : Math.cos(localPhase * 0.45) * 3.5;
        const bob = p.activity === 'sleep' ? 0 : Math.abs(Math.sin(localPhase * 1.4)) * 0.25;

        dummy.position.set(p.x + strollX, p.y + strollY, 1.0 + bob);
        dummy.rotation.set(Math.PI * 0.5, p.facing + localPhase * 0.12, 0);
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
            x: p.x + strollX,
            y: p.y + strollY,
            lat: nearest.lat + (p.y + strollY) / 111320,
            lng:
              nearest.lng +
              (p.x + strollX) / (111320 * Math.max(0.2, Math.cos((nearest.lat * Math.PI) / 180))),
          });
        }
      }
      peopleMesh.count = pCount;
      peopleMesh.instanceMatrix.needsUpdate = true;
      if (peopleMesh.instanceColor) peopleMesh.instanceColor.needsUpdate = true;

      const aCount = Math.min(MAX_RENDERED_ANIMALS, 18);
      for (let i = 0; i < aCount; i++) {
        const a = deriveAnimalAtTime(seed, nearest, i + 1, year, visualDayFrac);
        const graze = Math.sin(visualTime * 1.4 + i) * 2.4;
        dummy.position.set(a.x + graze, a.y + Math.cos(visualTime * 1.1 + i) * 1.8, 0.45);
        dummy.rotation.set(0, 0, a.facing + visualTime * 0.25);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        animalMesh.setMatrixAt(i, dummy.matrix);
        tmpColor.setHex(a.color);
        animalMesh.setColorAt(i, tmpColor);
      }
      animalMesh.count = aCount;
      animalMesh.instanceMatrix.needsUpdate = true;
      if (animalMesh.instanceColor) animalMesh.instanceColor.needsUpdate = true;

      return nearest.id;
    },
    dispose() {
      bodyGeo.dispose();
      bodyMat.dispose();
      animalGeo.dispose();
      animalMat.dispose();
      smokeGeo.dispose();
      smokeMat.dispose();
      waterGeo.dispose();
      waterMat.dispose();
    },
  };
}
