import * as THREE from 'three';
import { hashSeeds } from '../sim/prng';
import type { BuildingEra } from './cityLayout';

export type HumanAnim = 'idle' | 'walk' | 'run' | 'work' | 'talk' | 'sit' | 'sleep' | 'carry' | 'mourn';

const SKIN_TONES = [0xf2cfb3, 0xe0b18a, 0xc68e62, 0x9c6b45, 0x6e472b, 0x4b2f1c] as const;

const CLOTH_BY_ERA: Record<BuildingEra, readonly number[]> = {
  stone: [0x8b6a4a, 0x6b5239, 0xa1835e, 0x735c44],
  bronze: [0xc2a278, 0xa8643e, 0x5c7361, 0xd4c39b],
  classical: [0xe6dfd3, 0x8f342b, 0x3b5878, 0xc99c4c],
  industrial: [0x3d4854, 0x5c4a3e, 0x737b82, 0x4a5e4b],
  modern: [0x3d7ea6, 0xd95f43, 0x4c956c, 0x5c6773, 0xe0b248, 0x8c5ca3],
};

export function climateTint(lat: number, baseHex: number): number {
  const aLat = Math.abs(lat);
  const c = new THREE.Color(baseHex);
  if (aLat > 55) c.lerp(new THREE.Color(0xc9d6e2), 0.35); // cold fur/coat tint
  else if (aLat < 22) c.lerp(new THREE.Color(0xf0dfc2), 0.22); // warm/light fabric
  return c.getHex();
}

export function activityToAnim(activity: string, fleeing: boolean, sick: boolean, id: number): HumanAnim {
  if (fleeing) return 'run';
  if (sick && id % 3 === 0) return 'mourn';
  switch (activity) {
    case 'sleep':
      return 'sleep';
    case 'eat':
      return 'sit';
    case 'work':
      return id % 3 === 0 ? 'carry' : 'work';
    case 'learn':
      return 'sit';
    case 'worship':
      return id % 4 === 0 ? 'mourn' : 'idle';
    case 'trade':
      return 'talk';
    case 'socialise':
      return 'talk';
    case 'travel':
      return 'walk';
    default:
      return 'walk';
  }
}

export interface ArticulatedHumanRig {
  group: THREE.Group;
  updateCount: (count: number) => void;
  setPose: (
    index: number,
    x: number,
    y: number,
    facing: number,
    anim: HumanAnim,
    phase: number,
    era: BuildingEra,
    lat: number,
    age: number,
    personSeed: number,
    detailed: boolean
  ) => void;
  commit: () => void;
  dispose: () => void;
}

export function createArticulatedHumanRig(maxPeople: number): ArticulatedHumanRig {
  const group = new THREE.Group();

  const torsoGeo = new THREE.BoxGeometry(0.56, 0.34, 0.72);
  const headGeo = new THREE.SphereGeometry(0.24, 6, 5);
  const limbGeo = new THREE.BoxGeometry(0.18, 0.18, 0.66);

  const torsoMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.04 });
  const skinMat = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.02 });
  const legMat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.02 });

  const torsos = new THREE.InstancedMesh(torsoGeo, torsoMat, maxPeople);
  const heads = new THREE.InstancedMesh(headGeo, skinMat, maxPeople);
  const armL = new THREE.InstancedMesh(limbGeo, skinMat, maxPeople);
  const armR = new THREE.InstancedMesh(limbGeo, skinMat, maxPeople);
  const legL = new THREE.InstancedMesh(limbGeo, legMat, maxPeople);
  const legR = new THREE.InstancedMesh(limbGeo, legMat, maxPeople);

  group.add(torsos, heads, armL, armR, legL, legR);

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);

  return {
    group,
    updateCount(count) {
      torsos.count = count;
      heads.count = count;
      armL.count = count;
      armR.count = count;
      legL.count = count;
      legR.count = count;
    },
    setPose(i, x, y, facing, anim, phase, era, lat, age, personSeed, detailed) {
      const h = hashSeeds(personSeed, i, 0x391);
      const heightScale = age < 14 ? 0.68 : age > 62 ? 0.94 : 0.92 + ((h % 18) / 100);
      const s = heightScale;

      const skin = SKIN_TONES[(h >>> 4) % SKIN_TONES.length]!;
      const eraPalette = CLOTH_BY_ERA[era];
      const cloth = climateTint(lat, eraPalette[(h >>> 8) % eraPalette.length]!);

      // Compute limb swings & torso pitch per animation state
      let legSwing = 0;
      let armSwing = 0;
      let bodyZ = 1.05 * s;
      let pitch = 0;
      let bob = 0;

      if (anim === 'walk') {
        legSwing = Math.sin(phase * 4.5) * 0.65;
        armSwing = -legSwing * 0.85;
        bob = Math.abs(Math.sin(phase * 4.5)) * 0.14;
      } else if (anim === 'run') {
        legSwing = Math.sin(phase * 8.5) * 1.05;
        armSwing = -legSwing * 1.0;
        pitch = 0.22;
        bob = Math.abs(Math.sin(phase * 8.5)) * 0.26;
      } else if (anim === 'work') {
        armSwing = 0.9 + Math.sin(phase * 5.2) * 0.65;
        pitch = 0.16;
      } else if (anim === 'talk') {
        armSwing = 0.45 + Math.sin(phase * 3.8) * 0.35;
        bob = Math.abs(Math.sin(phase * 1.6)) * 0.05;
      } else if (anim === 'carry') {
        legSwing = Math.sin(phase * 3.8) * 0.5;
        armSwing = 1.15;
        pitch = 0.12;
      } else if (anim === 'sit') {
        bodyZ = 0.7 * s;
        legSwing = 1.1;
      } else if (anim === 'sleep') {
        bodyZ = 0.32 * s;
        pitch = Math.PI * 0.48;
      } else if (anim === 'mourn') {
        bodyZ = 0.86 * s;
        pitch = 0.45 + Math.sin(phase * 1.8) * 0.08;
        armSwing = 0.95;
      } else {
        bob = Math.sin(phase * 1.4) * 0.03;
      }

      const cosF = Math.cos(facing);
      const sinF = Math.sin(facing);
      const rx = -sinF;
      const ry = cosF;

      // Torso
      dummy.position.set(x, y, bodyZ + bob);
      dummy.rotation.set(pitch, 0, facing);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      torsos.setMatrixAt(i, dummy.matrix);
      tmpColor.setHex(cloth);
      torsos.setColorAt(i, tmpColor);

      // Head
      const headOff = anim === 'sleep' ? 0.55 * s : 0.58 * s;
      dummy.position.set(
        x + (anim === 'sleep' ? cosF * headOff : 0),
        y + (anim === 'sleep' ? sinF * headOff : 0),
        anim === 'sleep' ? bodyZ + 0.06 : bodyZ + bob + headOff
      );
      dummy.rotation.set(0, 0, facing);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);
      tmpColor.setHex(skin);
      heads.setColorAt(i, tmpColor);

      if (!detailed) {
        armL.setMatrixAt(i, hide);
        armR.setMatrixAt(i, hide);
        legL.setMatrixAt(i, hide);
        legR.setMatrixAt(i, hide);
        return;
      }

      // Arms
      dummy.position.set(x + rx * 0.38 * s, y + ry * 0.38 * s, bodyZ + bob + 0.04);
      dummy.rotation.set(armSwing, 0, facing);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      armL.setMatrixAt(i, dummy.matrix);
      armL.setColorAt(i, tmpColor);

      dummy.position.set(x - rx * 0.38 * s, y - ry * 0.38 * s, bodyZ + bob + 0.04);
      dummy.rotation.set(anim === 'carry' || anim === 'mourn' ? armSwing : -armSwing, 0, facing);
      dummy.updateMatrix();
      armR.setMatrixAt(i, dummy.matrix);
      armR.setColorAt(i, tmpColor);

      // Legs
      tmpColor.setHex(cloth).multiplyScalar(0.65);
      dummy.position.set(x + rx * 0.16 * s, y + ry * 0.16 * s, Math.max(0.32, bodyZ - 0.62 * s) + bob * 0.4);
      dummy.rotation.set(legSwing, 0, facing);
      dummy.updateMatrix();
      legL.setMatrixAt(i, dummy.matrix);
      legL.setColorAt(i, tmpColor);

      dummy.position.set(x - rx * 0.16 * s, y - ry * 0.16 * s, Math.max(0.32, bodyZ - 0.62 * s) + bob * 0.4);
      dummy.rotation.set(anim === 'sit' ? legSwing : -legSwing, 0, facing);
      dummy.updateMatrix();
      legR.setMatrixAt(i, dummy.matrix);
      legR.setColorAt(i, tmpColor);
    },
    commit() {
      for (const m of [torsos, heads, armL, armR, legL, legR]) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      torsoGeo.dispose();
      headGeo.dispose();
      limbGeo.dispose();
      torsoMat.dispose();
      skinMat.dispose();
      legMat.dispose();
    },
  };
}
