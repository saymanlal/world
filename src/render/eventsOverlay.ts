import * as THREE from 'three';
import type { ActiveEventFx } from '../sim/eventFx';

export interface EventsOverlayController {
  group: THREE.Group;
  update: (event: ActiveEventFx | null, visualTime: number) => {
    skyDarken: number;
    shakeX: number;
    shakeY: number;
    fleeing: boolean;
  };
  dispose: () => void;
}

export function createEventsOverlay(): EventsOverlayController {
  const group = new THREE.Group();

  // Meteor streak & flash
  const streakGeo = new THREE.ConeGeometry(2.2, 34, 8);
  const streakMat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.92 });
  const streak = new THREE.Mesh(streakGeo, streakMat);

  // Expanding shockwave / quarantine / seismic ring
  const ringGeo = new THREE.RingGeometry(4, 9, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xff6b35,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);

  // Crater / flood water sheet / volcanic ash cone
  const discGeo = new THREE.CircleGeometry(1, 24);
  const discMat = new THREE.MeshBasicMaterial({ color: 0x1a1512, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
  const disc = new THREE.Mesh(discGeo, discMat);

  // Fire / ash / battle embers
  const emberGeo = new THREE.SphereGeometry(1.1, 6, 5);
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.85 });
  const embers = new THREE.InstancedMesh(emberGeo, emberMat, 36);

  group.add(streak, ring, disc, embers);
  group.visible = false;
  const dummy = new THREE.Object3D();

  return {
    group,
    update(ev, visualTime) {
      if (!ev) {
        group.visible = false;
        return { skyDarken: 0, shakeX: 0, shakeY: 0, fleeing: false };
      }

      group.visible = true;
      const u = ev.progress;
      let skyDarken = 0;
      let shakeX = 0;
      let shakeY = 0;
      let fleeing = false;

      streak.visible = false;
      ring.visible = false;
      disc.visible = false;
      embers.count = 0;

      if (ev.kind === 'meteor') {
        fleeing = true;
        if (u < 0.28) {
          const drop = u / 0.28;
          streak.visible = true;
          streak.position.set(160 * (1 - drop), 80 * (1 - drop), 260 * (1 - drop) + 6);
          streak.rotation.set(-0.6, 0.4, 0.5);
          streakMat.color.setHex(drop > 0.85 ? 0xffffff : 0xffb347);
        } else {
          const post = (u - 0.28) / 0.72;
          skyDarken = Math.max(0, 0.7 * (1 - post * 0.75));
          if (post < 0.25) {
            shakeX = Math.sin(visualTime * 48) * 1.6 * (1 - post * 4);
            shakeY = Math.cos(visualTime * 42) * 1.4 * (1 - post * 4);
          }
          // Expanding shockwave
          ring.visible = true;
          ring.position.set(0, 0, 1.4);
          const sc = 1 + post * 22;
          ring.scale.set(sc, sc, 1);
          ringMat.color.setHex(post < 0.15 ? 0xfff5d6 : 0xff6b35);
          ringMat.opacity = Math.max(0.08, 0.85 * (1 - post));
          // Crater
          disc.visible = true;
          disc.position.set(0, 0, 0.55);
          disc.scale.set(22, 22, 1);
          discMat.color.setHex(0x1e1612);
          discMat.opacity = 0.78;
          // Fires & rising smoke embers
          embers.count = 30;
          emberMat.color.setHex(post > 0.55 ? 0x5c5c5c : 0xff5a1f);
          for (let i = 0; i < 30; i++) {
            const ang = (i / 30) * Math.PI * 2 + visualTime * 0.2;
            const rad = 8 + (i % 5) * 11;
            const rise = ((visualTime * 14 + i * 7) % 45);
            dummy.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad, 2 + rise);
            const s = 1.2 + (rise / 45) * 3.5;
            dummy.scale.set(s, s, s);
            dummy.updateMatrix();
            embers.setMatrixAt(i, dummy.matrix);
          }
          embers.instanceMatrix.needsUpdate = true;
        }
      } else if (ev.kind === 'plague') {
        ring.visible = true;
        ring.position.set(0, 0, 1.0);
        const pulse = 10 + Math.sin(visualTime * 2.2) * 2.5 + u * 8;
        ring.scale.set(pulse, pulse, 1);
        ringMat.color.setHex(0x8bc34a);
        ringMat.opacity = 0.52;
        disc.visible = true;
        disc.position.set(0, 0, 0.45);
        disc.scale.set(85, 85, 1);
        discMat.color.setHex(0x3a4a2a);
        discMat.opacity = 0.22;
      } else if (ev.kind === 'war') {
        fleeing = true;
        ring.visible = true;
        ring.position.set(0, 0, 1.2);
        ring.scale.set(12, 12, 1);
        ringMat.color.setHex(0xe25353);
        ringMat.opacity = 0.55;
        embers.count = 24;
        emberMat.color.setHex(0xff7043);
        for (let i = 0; i < 24; i++) {
          const team = i % 2 === 0 ? -1 : 1;
          const march = (u - 0.5) * 40;
          const spread = ((i % 6) - 2.5) * 9;
          dummy.position.set(team * (55 - Math.abs(march)), spread, 2.2 + Math.abs(Math.sin(visualTime * 6 + i)) * 2);
          dummy.scale.set(1.5, 1.5, 2.0);
          dummy.updateMatrix();
          embers.setMatrixAt(i, dummy.matrix);
        }
        embers.instanceMatrix.needsUpdate = true;
      } else if (ev.kind === 'flood') {
        fleeing = true;
        disc.visible = true;
        disc.position.set(0, 0, 0.8 + Math.sin(visualTime * 1.4) * 0.6 + u * 2.5);
        disc.scale.set(220, 220, 1);
        discMat.color.setHex(0x1f6ca8);
        discMat.opacity = 0.48;
      } else if (ev.kind === 'drought') {
        disc.visible = true;
        disc.position.set(0, 0, 0.45);
        disc.scale.set(210, 210, 1);
        discMat.color.setHex(0x9c7b3c);
        discMat.opacity = 0.34;
        skyDarken = 0.14;
      } else if (ev.kind === 'earthquake') {
        fleeing = true;
        shakeX = Math.sin(visualTime * 36) * 1.4;
        shakeY = Math.cos(visualTime * 29) * 1.2;
        ring.visible = true;
        ring.position.set(0, 0, 1.0);
        const s = 4 + ((visualTime * 12) % 24);
        ring.scale.set(s, s, 1);
        ringMat.color.setHex(0xd4a373);
        ringMat.opacity = 0.6;
      } else if (ev.kind === 'volcano') {
        fleeing = true;
        skyDarken = 0.55;
        embers.count = 36;
        emberMat.color.setHex(0x4a4643);
        for (let i = 0; i < 36; i++) {
          const rise = (visualTime * 18 + i * 5) % 90;
          dummy.position.set(
            Math.sin(i * 2.1 + visualTime * 0.4) * (15 + rise * 0.9),
            Math.cos(i * 1.7 + visualTime * 0.3) * (15 + rise * 0.9),
            6 + rise
          );
          const sc = 2.0 + (rise / 90) * 5.0;
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          embers.setMatrixAt(i, dummy.matrix);
        }
        embers.instanceMatrix.needsUpdate = true;
      }

      return { skyDarken, shakeX, shakeY, fleeing };
    },
    dispose() {
      streakGeo.dispose();
      ringGeo.dispose();
      discGeo.dispose();
      emberGeo.dispose();
      streakMat.dispose();
      ringMat.dispose();
      discMat.dispose();
      emberMat.dispose();
    },
  };
}
