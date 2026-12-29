import * as THREE from 'three';
import { wrap01 } from '../sim/motion';

export type WeatherKind = 'clear' | 'clouds' | 'rain' | 'snow';

export interface AtmosphereController {
  group: THREE.Group;
  update: (visualTime: number, lat: number, weather: WeatherKind, maxParticles: number) => void;
  dispose: () => void;
}

const MAX_CLOUDS = 16;
const MAX_PRECIP = 160;

export function pickWeatherForLat(lat: number, yearFraction: number, drought: boolean): WeatherKind {
  if (drought) return 'clear';
  const aLat = Math.abs(lat);
  const season = Math.sin(yearFraction * Math.PI * 2);
  if (aLat > 52 && season < 0.2) return 'snow';
  if (aLat < 16 || (season > 0.35 && aLat < 45)) return 'rain';
  return 'clouds';
}

export function createAtmosphereOverlay(): AtmosphereController {
  const group = new THREE.Group();

  const cloudGeo = new THREE.SphereGeometry(14, 7, 5);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xeaf2fa,
    roughness: 0.96,
    transparent: true,
    opacity: 0.32,
  });
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, MAX_CLOUDS);

  const dropGeo = new THREE.BoxGeometry(0.18, 0.18, 2.2);
  const dropMat = new THREE.MeshBasicMaterial({ color: 0x9bd6ff, transparent: true, opacity: 0.55 });
  const precip = new THREE.InstancedMesh(dropGeo, dropMat, MAX_PRECIP);

  group.add(clouds, precip);
  const dummy = new THREE.Object3D();

  return {
    group,
    update(visualTime, _lat, weather, maxParticles) {
      const cCount = Math.min(MAX_CLOUDS, Math.max(4, Math.floor(maxParticles / 10)));
      for (let i = 0; i < cCount; i++) {
        const x = ((i * 53 + visualTime * 9) % 420) - 210;
        const y = ((i * 71) % 360) - 180;
        const z = 88 + (i % 3) * 14;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, i * 0.4);
        dummy.scale.set(1.8 + (i % 3) * 0.6, 1.0, 0.32);
        dummy.updateMatrix();
        clouds.setMatrixAt(i, dummy.matrix);
      }
      clouds.count = cCount;
      clouds.instanceMatrix.needsUpdate = true;

      if (weather === 'rain' || weather === 'snow') {
        const pCount = Math.min(MAX_PRECIP, maxParticles);
        const isSnow = weather === 'snow';
        dropMat.color.setHex(isSnow ? 0xffffff : 0x9bd6ff);
        dropMat.opacity = isSnow ? 0.72 : 0.48;
        const fallSpeed = isSnow ? 0.18 : 0.78;
        for (let i = 0; i < pCount; i++) {
          const u = wrap01(visualTime * fallSpeed + (i * 0.067));
          const x = ((i * 37) % 240) - 120 + (isSnow ? Math.sin(visualTime * 1.6 + i) * 5 : 0);
          const y = ((i * 61) % 240) - 120;
          const z = 95 * (1 - u);
          dummy.position.set(x, y, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(isSnow ? 2.4 : 0.8, isSnow ? 2.4 : 0.8, isSnow ? 0.28 : 1.0);
          dummy.updateMatrix();
          precip.setMatrixAt(i, dummy.matrix);
        }
        precip.count = pCount;
        precip.instanceMatrix.needsUpdate = true;
      } else {
        precip.count = 0;
      }
    },
    dispose() {
      cloudGeo.dispose();
      cloudMat.dispose();
      dropGeo.dispose();
      dropMat.dispose();
    },
  };
}
