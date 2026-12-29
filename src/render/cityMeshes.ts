import * as THREE from 'three';
import maplibregl from 'maplibre-gl';
import { generateCityLayout } from './cityLayout';
import type { SettlementState } from '../sim/types';

export interface ChunkMeshGroup {
  group: THREE.Group;
  materials: THREE.Material[];
  wallMat: THREE.MeshStandardMaterial;
  winMat: THREE.MeshBasicMaterial;
  originMerc: maplibregl.MercatorCoordinate;
  scale: number;
  lod: number;
}

export function buildSettlementGroup(
  seed: number,
  s: SettlementState,
  lod: 0 | 1 | 2,
  maxBuildings: number
): ChunkMeshGroup {
  const group = new THREE.Group();
  const originMerc = maplibregl.MercatorCoordinate.fromLngLat([s.lng, s.lat], 0);
  const scale = originMerc.meterInMercatorCoordinateUnits();
  const cap = lod === 0 ? maxBuildings : lod === 1 ? Math.min(72, maxBuildings) : 30;
  const layout = generateCityLayout(seed, s, cap);

  const materials: THREE.Material[] = [];
  const wallMat = new THREE.MeshStandardMaterial({ roughness: 0.84, metalness: 0.08, transparent: true, opacity: 0.1 });
  const roofMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.06, transparent: true, opacity: 0.1 });
  const groundMat = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0.0, transparent: true, opacity: 0.1 });
  const roadMat = new THREE.MeshStandardMaterial({
    color: layout.era === 'modern' ? 0x2f363d : 0x6b604e,
    roughness: 0.92,
    transparent: true,
    opacity: 0.1,
  });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd782, transparent: true, opacity: 0.65 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x3b2718, roughness: 0.9, transparent: true, opacity: 0.1 });
  const scafMat = new THREE.MeshBasicMaterial({ color: 0xc9a35b, wireframe: true, transparent: true, opacity: 0.55 });
  materials.push(wallMat, roofMat, groundMat, roadMat, winMat, doorMat, scafMat);

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const roofGeo = new THREE.ConeGeometry(0.76, 0.72, 4);
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  // Ground district plots & farmland pads (eliminates empty ground)
  const plotMesh = new THREE.InstancedMesh(boxGeo, groundMat, layout.plots.length);
  for (let i = 0; i < layout.plots.length; i++) {
    const p = layout.plots[i]!;
    dummy.position.set(p.x, p.y, i === 0 ? 0.05 : 0.12);
    dummy.rotation.set(0, 0, p.yaw);
    dummy.scale.set(p.w, p.d, 0.1);
    dummy.updateMatrix();
    plotMesh.setMatrixAt(i, dummy.matrix);
    tmpColor.setHex(p.color);
    plotMesh.setColorAt(i, tmpColor);
  }
  plotMesh.instanceMatrix.needsUpdate = true;
  if (plotMesh.instanceColor) plotMesh.instanceColor.needsUpdate = true;
  group.add(plotMesh);

  // Road grid & port pier
  const roadMesh = new THREE.InstancedMesh(boxGeo, roadMat, layout.roads.length);
  for (let i = 0; i < layout.roads.length; i++) {
    const r = layout.roads[i]!;
    const dx = r.x2 - r.x1;
    const dy = r.y2 - r.y1;
    const len = Math.max(0.5, Math.hypot(dx, dy));
    dummy.position.set((r.x1 + r.x2) * 0.5, (r.y1 + r.y2) * 0.5, r.kind === 'pier' ? 0.4 : 0.22);
    dummy.rotation.set(0, 0, Math.atan2(dy, dx));
    dummy.scale.set(len, r.width, r.kind === 'pier' ? 0.8 : 0.12);
    dummy.updateMatrix();
    roadMesh.setMatrixAt(i, dummy.matrix);
  }
  roadMesh.instanceMatrix.needsUpdate = true;
  group.add(roadMesh);

  // Buildings: walls, roofs, doors, windows, construction scaffolding
  const bs = layout.buildings;
  const walls = new THREE.InstancedMesh(boxGeo, wallMat, bs.length);
  const roofs = new THREE.InstancedMesh(roofGeo, roofMat, bs.length);
  const doors = new THREE.InstancedMesh(boxGeo, doorMat, bs.length);
  const scafs = new THREE.InstancedMesh(boxGeo, scafMat, bs.length);
  const maxWins = bs.length * 4;
  const wins = new THREE.InstancedMesh(boxGeo, winMat, maxWins);
  let winIdx = 0;

  for (let i = 0; i < bs.length; i++) {
    const b = bs[i]!;
    const hNow = b.height * b.constructionPct;
    dummy.position.set(b.x, b.y, hNow * 0.5);
    dummy.rotation.set(0, 0, b.yaw);
    dummy.scale.set(b.width, b.depth, hNow);
    dummy.updateMatrix();
    walls.setMatrixAt(i, dummy.matrix);
    tmpColor.setHex(b.color);
    walls.setColorAt(i, tmpColor);

    if (b.constructionPct < 0.99) {
      dummy.position.set(b.x, b.y, b.height * 0.5);
      dummy.scale.set(b.width + 1.1, b.depth + 1.1, b.height);
      dummy.updateMatrix();
      scafs.setMatrixAt(i, dummy.matrix);
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      roofs.setMatrixAt(i, dummy.matrix);
      doors.setMatrixAt(i, dummy.matrix);
      continue;
    }
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    scafs.setMatrixAt(i, dummy.matrix);

    if (lod <= 1 && b.roofStyle !== 'flat') {
      const rh = b.roofStyle === 'spire' ? Math.max(4.5, b.height * 0.65) : Math.max(2.0, b.height * 0.36);
      dummy.position.set(b.x, b.y, hNow + rh * 0.45);
      dummy.rotation.set(Math.PI * 0.5, b.yaw + Math.PI * 0.25, 0);
      dummy.scale.set(b.width * 1.06, rh, b.depth * 1.06);
    } else {
      dummy.scale.set(0, 0, 0);
    }
    dummy.updateMatrix();
    roofs.setMatrixAt(i, dummy.matrix);
    tmpColor.setHex(b.roofColor);
    roofs.setColorAt(i, tmpColor);

    if (lod === 0) {
      const fx = Math.cos(b.yaw);
      const fy = Math.sin(b.yaw);
      dummy.position.set(b.x + fx * (b.width * 0.5 + 0.08), b.y + fy * (b.width * 0.5 + 0.08), 1.3);
      dummy.rotation.set(0, 0, b.yaw);
      dummy.scale.set(0.24, 1.5, 2.4);
      dummy.updateMatrix();
      doors.setMatrixAt(i, dummy.matrix);
      if (b.hasWindowLight && winIdx + 2 <= maxWins) {
        for (const side of [-1, 1]) {
          dummy.position.set(
            b.x + fx * (b.width * 0.5 + 0.1) - fy * side * (b.depth * 0.26),
            b.y + fy * (b.width * 0.5 + 0.1) + fx * side * (b.depth * 0.26),
            Math.max(2.8, hNow * 0.62)
          );
          dummy.rotation.set(0, 0, b.yaw);
          dummy.scale.set(0.18, 1.35, 1.35);
          dummy.updateMatrix();
          wins.setMatrixAt(winIdx++, dummy.matrix);
        }
      }
    } else {
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      doors.setMatrixAt(i, dummy.matrix);
    }
  }
  wins.count = winIdx;
  for (const m of [walls, roofs, doors, scafs, wins]) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  group.add(walls, roofs, scafs);
  if (lod === 0) group.add(doors, wins);

  return { group, materials, wallMat, winMat, originMerc, scale, lod };
}
