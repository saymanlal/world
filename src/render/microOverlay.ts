import * as THREE from 'three';
import { deriveSmokeParticle, wrap01 } from '../sim/motion';
import { derivePersonAtTime, visiblePersonCountForSettlement } from '../sim/people';
import type { ActiveEventFx } from '../sim/eventFx';
import type { MacroSnapshot, SettlementState } from '../sim/types';
import { createAtmosphereOverlay, pickWeatherForLat } from './atmosphere';
import { getSettlementEra } from './cityLayout';
import { createEventsOverlay } from './eventsOverlay';
import { activityToAnim, createArticulatedHumanRig } from './humanModels';
import { createSpeciesOverlay, type LiveAnimalSample } from './speciesOverlay';
import { createTrafficOverlay } from './transportOverlay';
import type { QualityBudget } from './quality';
import type { MicroOverlayHook } from './threeLayer';

export const MAX_RENDERED_PEOPLE = 260;
export const MAX_SMOKE_PARTICLES = 24;
export const MAX_WATER_RIPPLES = 14;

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

export interface MicroUpdateResult {
  settlementId: number | null;
  skyDarken: number;
  shakeX: number;
  shakeY: number;
}

export function createMicroOverlay(
  getSnapshot: () => MacroSnapshot | null,
  getForcedEvent: () => ActiveEventFx | null
): MicroOverlayHook & { lastSamples: VisiblePersonSample[]; lastAnimals: LiveAnimalSample[] } {
  const group = new THREE.Group();
  const humans = createArticulatedHumanRig(MAX_RENDERED_PEOPLE);
  const species = createSpeciesOverlay();
  const traffic = createTrafficOverlay();
  const events = createEventsOverlay();
  const atmosphere = createAtmosphereOverlay();

  const smokeGeo = new THREE.SphereGeometry(0.95, 6, 5);
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ec,
    roughness: 0.96,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE_PARTICLES);

  const waterGeo = new THREE.RingGeometry(1.5, 2.3, 14);
  const waterMat = new THREE.MeshBasicMaterial({
    color: 0x74d4f2,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
  });
  const waterMesh = new THREE.InstancedMesh(waterGeo, waterMat, MAX_WATER_RIPPLES);

  group.add(
    humans.group,
    species.group,
    traffic.group,
    events.group,
    atmosphere.group,
    smokeMesh,
    waterMesh
  );

  let attached = false;
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const lastSamples: VisiblePersonSample[] = [];

  return {
    lastSamples,
    lastAnimals: species.lastAnimals,
    setVisible(visible: boolean) {
      group.visible = visible;
    },
    update(
      scene,
      settlements,
      seed,
      year,
      yearFraction,
      visualTime,
      camLat,
      camLng,
      zoom,
      budget: QualityBudget
    ): MicroUpdateResult {
      if (!attached) {
        scene.add(group);
        attached = true;
      }

      if (zoom < 6.0 || settlements.length === 0) {
        humans.updateCount(0);
        smokeMesh.count = 0;
        waterMesh.count = 0;
        lastSamples.length = 0;
        return { settlementId: null, skyDarken: 0, shakeX: 0, shakeY: 0 };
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
      if (!nearest || bestDist > 30) {
        humans.updateCount(0);
        smokeMesh.count = 0;
        waterMesh.count = 0;
        return { settlementId: null, skyDarken: 0, shakeX: 0, shakeY: 0 };
      }

      const era = getSettlementEra(nearest);
      const cityRadius = era === 'modern' ? 190 : era === 'industrial' ? 165 : nearest.tier === 'camp' ? 70 : 140;

      // Active event FX (forced replay or local disease/war/drought)
      const forced = getForcedEvent();
      let localEvent = forced;
      if (!localEvent) {
        const autoKind = nearest.diseaseYears > 0 ? 'plague' : nearest.warYears > 0 ? 'war' : nearest.droughtYears > 0 ? 'drought' : null;
        if (autoKind) {
          localEvent = {
            id: `${autoKind}-${nearest.id}`, kind: autoKind, title: `${autoKind} in ${nearest.name}`,
            warning: `${autoKind} active`, lat: nearest.lat, lng: nearest.lng, severity: 2,
            phase: 'impact', progress: wrap01(visualTime * 0.11), settlementId: nearest.id,
          };
        }
      }
      const evState = events.update(localEvent, visualTime);

      // Rising hearth/chimney smoke with per-instance fade-tint
      for (let i = 0; i < MAX_SMOKE_PARTICLES; i++) {
        const sp = deriveSmokeParticle(seed, nearest.id, i + 1, visualTime);
        dummy.position.set(sp.x, sp.y, sp.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(sp.scale, sp.scale, sp.scale);
        dummy.updateMatrix();
        smokeMesh.setMatrixAt(i, dummy.matrix);
        const shade = Math.max(0.45, 0.95 - (1 - sp.opacity * 2) * 0.25);
        tmpColor.setRGB(shade * 0.88, shade * 0.9, shade * 0.94);
        smokeMesh.setColorAt(i, tmpColor);
      }
      smokeMesh.count = MAX_SMOKE_PARTICLES;
      smokeMesh.instanceMatrix.needsUpdate = true;
      if (smokeMesh.instanceColor) smokeMesh.instanceColor.needsUpdate = true;

      // Animated water ripples
      for (let i = 0; i < MAX_WATER_RIPPLES; i++) {
        const phase = wrap01(visualTime * 0.28 + i / MAX_WATER_RIPPLES);
        const rx = -cityRadius * 0.52 + (i % 5) * 20;
        const ry = -cityRadius * 0.78 - Math.floor(i / 5) * 20;
        const sc = 0.65 + phase * 2.5;
        dummy.position.set(rx, ry, 0.35);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(sc, sc, 1);
        dummy.updateMatrix();
        waterMesh.setMatrixAt(i, dummy.matrix);
      }
      waterMesh.count = MAX_WATER_RIPPLES;
      waterMesh.instanceMatrix.needsUpdate = true;

      // Clouds + climate rain/snow
      const weather = pickWeatherForLat(nearest.lat, yearFraction, nearest.droughtYears > 0);
      atmosphere.update(visualTime, nearest.lat, weather, budget.maxParticles);

      // City/street lane traffic
      traffic.update(visualTime, cityRadius, era, nearest.hasPort, zoom >= 9.0);

      // People & 26 species at city/street/human zoom
      if (zoom < 9.0) {
        humans.updateCount(0);
        species.group.visible = false;
        lastSamples.length = 0;
        return { settlementId: nearest.id, ...evState };
      }
      species.group.visible = true;

      const lang = snap?.languages.find((l) => l.id === nearest!.languageId);
      const rel = snap?.religions.find((r) => r.id === nearest!.religionId);
      const pCount = Math.min(
        MAX_RENDERED_PEOPLE,
        budget.maxPeople,
        visiblePersonCountForSettlement(nearest, 140)
      );
      const detailed = zoom >= 12.6 && budget.detailedHumans;
      const visualDayFrac = wrap01(yearFraction + visualTime * 0.00018);
      const sickSettlement = nearest.diseaseYears > 0;
      lastSamples.length = 0;

      for (let i = 0; i < pCount; i++) {
        const p = derivePersonAtTime(seed, nearest, lang, rel, i + 1, year, visualDayFrac);
        const speedMult = evState.fleeing ? 2.4 : sickSettlement ? 0.55 : 1.0;
        const localPhase = visualTime * 2.4 * speedMult + i * 0.7;
        const moveRadius = evState.fleeing ? 18 : 4.2;
        const strollX = p.activity === 'sleep' && !evState.fleeing ? 0 : Math.sin(localPhase * 0.45) * moveRadius;
        const strollY = p.activity === 'sleep' && !evState.fleeing ? 0 : Math.cos(localPhase * 0.45) * moveRadius;
        const px = p.x + strollX;
        const py = p.y + strollY;
        const anim = activityToAnim(p.activity, evState.fleeing, sickSettlement, i + 1);
        const facing = evState.fleeing ? Math.atan2(strollY, strollX) : p.facing + localPhase * 0.14;

        humans.setPose(
          i,
          px,
          py,
          facing,
          anim,
          localPhase,
          era,
          nearest.lat,
          p.age,
          seed + nearest.id * 97,
          detailed
        );

        if (i < 16) {
          lastSamples.push({
            personId: i + 1,
            settlementId: nearest.id,
            name: p.name,
            job: p.job,
            activity: evState.fleeing ? 'flee' : p.activity,
            x: px,
            y: py,
            lat: nearest.lat + py / 111320,
            lng: nearest.lng + px / (111320 * Math.max(0.2, Math.cos((nearest.lat * Math.PI) / 180))),
          });
        }
      }
      humans.updateCount(pCount);
      humans.commit();

      const popMap = new Map<string, { population: number; extinct: boolean }>();
      if (snap) {
        for (const sp of snap.species) popMap.set(sp.id, { population: sp.population, extinct: sp.extinct });
      }
      species.update(nearest, seed, visualTime, budget.maxAnimals, evState.fleeing, popMap);

      return { settlementId: nearest.id, ...evState };
    },
    dispose() {
      humans.dispose();
      species.dispose();
      traffic.dispose();
      events.dispose();
      atmosphere.dispose();
      smokeGeo.dispose();
      smokeMat.dispose();
      waterGeo.dispose();
      waterMat.dispose();
    },
  };
}
