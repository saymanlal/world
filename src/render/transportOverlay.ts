import * as THREE from 'three';
import { wrap01 } from '../sim/motion';
import type { BuildingEra } from './cityLayout';

export interface TrafficOverlayController {
  group: THREE.Group;
  update: (
    visualTime: number,
    cityRadius: number,
    era: BuildingEra,
    hasPort: boolean,
    visible: boolean
  ) => void;
  dispose: () => void;
}

const MAX_TRAFFIC = 28;
const MAX_WAKES = 12;

export function createTrafficOverlay(): TrafficOverlayController {
  const group = new THREE.Group();
  const bodyGeo = new THREE.BoxGeometry(3.6, 1.8, 1.35);
  const cabinGeo = new THREE.BoxGeometry(1.9, 1.5, 0.85);
  const wakeGeo = new THREE.RingGeometry(0.9, 1.8, 10);

  const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.25 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xd9ecff, roughness: 0.2, metalness: 0.35 });
  const wakeMat = new THREE.MeshBasicMaterial({ color: 0x9be7ff, transparent: true, opacity: 0.36, side: THREE.DoubleSide });

  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, MAX_TRAFFIC);
  const cabins = new THREE.InstancedMesh(cabinGeo, cabinMat, MAX_TRAFFIC);
  const wakes = new THREE.InstancedMesh(wakeGeo, wakeMat, MAX_WAKES);
  group.add(bodies, cabins, wakes);

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const CAR_COLORS = [0xe63946, 0x457b9d, 0xf4a261, 0xe9ecef, 0x2a9d8f, 0x264653];
  const CART_COLORS = [0x9c7246, 0x7f5a38, 0xb08654];

  return {
    group,
    update(visualTime, cityRadius, era, hasPort, visible) {
      group.visible = visible;
      if (!visible) return;

      const isModern = era === 'modern' || era === 'industrial';
      const activeCount = era === 'stone' ? 4 : isModern ? 24 : 14;
      const laneOffset = 2.4;

      for (let i = 0; i < MAX_TRAFFIC; i++) {
        if (i >= activeCount) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          bodies.setMatrixAt(i, dummy.matrix);
          cabins.setMatrixAt(i, dummy.matrix);
          continue;
        }
        const axis = i % 2; // 0 = east-west avenue, 1 = north-south avenue
        const dir = (Math.floor(i / 2) % 2) === 0 ? 1 : -1;
        const speed = isModern ? 0.14 : 0.065;
        let u = wrap01(visualTime * speed * dir + (i * 0.137));

        // Brief intersection stop around center crosswalk
        const distFromCenter = Math.abs(u - 0.5);
        if (distFromCenter < 0.025 && (i % 3 === 0)) u = 0.5 + (dir > 0 ? -0.03 : 0.03);

        const pos = (u - 0.5) * cityRadius * 1.9;
        const x = axis === 0 ? pos : dir * laneOffset;
        const y = axis === 0 ? -dir * laneOffset : pos;
        const facing = axis === 0 ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);

        dummy.position.set(x, y, isModern ? 0.8 : 0.72);
        dummy.rotation.set(0, 0, facing);
        dummy.scale.set(isModern ? 1.05 : 0.85, isModern ? 1.0 : 0.78, isModern ? 1.0 : 0.7);
        dummy.updateMatrix();
        bodies.setMatrixAt(i, dummy.matrix);
        const palette = isModern ? CAR_COLORS : CART_COLORS;
        tmpColor.setHex(palette[i % palette.length]!);
        bodies.setColorAt(i, tmpColor);

        dummy.position.set(x, y, 1.55);
        dummy.scale.set(isModern ? 1 : 0, isModern ? 1 : 0, isModern ? 1 : 0);
        dummy.updateMatrix();
        cabins.setMatrixAt(i, dummy.matrix);
      }

      // Coastal boat wake rings near pier
      for (let w = 0; w < MAX_WAKES; w++) {
        if (!hasPort) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          wakes.setMatrixAt(w, dummy.matrix);
          continue;
        }
        const phase = wrap01(visualTime * 0.35 + w / MAX_WAKES);
        const bx = -cityRadius * 0.45 + 14 + Math.sin(visualTime * 0.4) * 18;
        const by = -cityRadius * 1.1 - phase * 24;
        dummy.position.set(bx, by, 0.35);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.6 + phase * 2.2, 0.6 + phase * 2.2, 1);
        dummy.updateMatrix();
        wakes.setMatrixAt(w, dummy.matrix);
      }

      bodies.count = activeCount;
      cabins.count = activeCount;
      bodies.instanceMatrix.needsUpdate = true;
      cabins.instanceMatrix.needsUpdate = true;
      wakes.instanceMatrix.needsUpdate = true;
      if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    },
    dispose() {
      bodyGeo.dispose();
      cabinGeo.dispose();
      wakeGeo.dispose();
      bodyMat.dispose();
      cabinMat.dispose();
      wakeMat.dispose();
    },
  };
}
