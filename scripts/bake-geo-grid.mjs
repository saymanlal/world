// Offline coarse Earth geography grid generator (public-domain approximate outlines).
// Outputs public/world-grid.bin (180x90, 2-degree resolution, 4 bytes per cell).
// Cell layout (Uint8 x 4):
//   [0] flags: bit0=land, bit1=river, bit2=coastal, bit3=freshwater
//   [1] biome: 0=ocean,1=ice,2=tundra,3=boreal,4=temperate,5=grassland,6=desert,7=savanna,8=tropical,9=mountain
//   [2] elevation: 0..255 mapped to 0..5100m (20m per step)
//   [3] fertility: 0..255

import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const WIDTH = 180;
const HEIGHT = 90;

// Polygons in [lng, lat]
const LAND_POLYGONS = [
  // North America
  [[-168,66],[-162,70],[-140,70],[-126,70],[-110,68],[-96,68],[-82,63],[-78,56],[-70,58],[-55,52],[-60,46],[-67,44],[-75,35],[-81,25],[-83,30],[-97,26],[-97,19],[-90,21],[-87,16],[-83,10],[-78,8],[-84,10],[-92,15],[-106,20],[-110,24],[-117,32],[-124,42],[-126,50],[-136,58],[-150,60],[-162,56],[-168,61]],
  // Greenland
  [[-55,60],[-42,60],[-22,70],[-18,80],[-38,83],[-60,81],[-70,76],[-54,68]],
  // South America
  [[-78,9],[-71,12],[-60,8],[-50,2],[-35,-6],[-38,-15],[-42,-23],[-49,-27],[-54,-34],[-62,-40],[-67,-54],[-74,-52],[-73,-42],[-71,-30],[-72,-18],[-81,-5],[-78,3]],
  // Europe
  [[-9,37],[-9,43],[-2,43],[-4,48],[2,51],[8,54],[10,58],[5,61],[10,65],[20,70],[31,70],[42,67],[60,68],[60,50],[46,46],[38,44],[28,41],[24,37],[20,39],[14,45],[16,38],[10,44],[4,43],[0,39],[-5,36]],
  // Africa
  [[-17,15],[-13,28],[-6,36],[10,37],[12,33],[24,32],[32,31],[36,24],[43,12],[51,12],[49,5],[41,-2],[40,-15],[35,-24],[28,-33],[18,-35],[12,-18],[12,-6],[9,4],[-8,5],[-14,9]],
  // Asia
  [[28,41],[40,42],[44,38],[54,42],[60,50],[60,68],[78,73],[106,76],[138,72],[170,66],[162,56],[142,54],[136,44],[129,35],[121,39],[122,31],[120,22],[109,20],[108,11],[103,2],[98,16],[90,22],[80,14],[77,8],[72,20],[66,25],[57,26],[50,30],[44,13],[36,19],[35,31],[36,37]],
  // Australia
  [[114,-22],[122,-16],[132,-12],[142,-11],[146,-19],[153,-26],[150,-37],[140,-38],[130,-32],[115,-34],[113,-27]],
  // UK & Ireland
  [[-6,50],[1,51],[1,54],[-2,58],[-6,57],[-6,52]],
  // Japan
  [[130,31],[136,34],[141,38],[145,44],[141,45],[136,37],[131,34]],
  // Madagascar
  [[44,-25],[48,-25],[50,-14],[47,-13],[44,-20]],
  // Indonesia / Borneo / Sumatra / New Guinea
  [[95,5],[105,-6],[108,-6],[98,4]],
  [[109,-3],[117,-3],[119,6],[112,4]],
  [[132,-3],[141,-3],[148,-10],[141,-9],[132,-6]],
  // New Zealand
  [[167,-46],[172,-43],[178,-37],[174,-35],[170,-42]],
  // Caribbean
  [[-84,22],[-74,20],[-74,18],[-82,21]],
  // Antarctica
  [[-180,-72],[-120,-73],[-62,-65],[-40,-72],[0,-70],[60,-68],[120,-67],[180,-71],[180,-90],[-180,-90]],
];

const WATER_HOLES = [
  // Mediterranean Sea
  [[-5,36],[3,38],[10,37],[15,38],[16,35],[25,35],[35,36],[35,32],[25,31],[15,32],[10,34],[2,36]],
  // Red Sea
  [[33,28],[40,20],[43,13],[41,13],[38,20],[32,27]],
  // Black Sea
  [[28,42],[41,42],[41,46],[30,46]],
  // Caspian Sea
  [[47,46],[53,46],[54,37],[48,37]],
  // Persian Gulf
  [[48,30],[56,26],[55,24],[48,28]],
  // Hudson Bay
  [[-94,63],[-78,62],[-78,52],[-88,52],[-94,58]],
];

// Major river polylines [lng, lat]
const RIVERS = [
  [[32,0],[32,10],[33,15],[31,24],[31,31]], // Nile
  [[39,38],[44,33],[48,30]], // Euphrates
  [[42,38],[45,35],[48,30]], // Tigris
  [[78,34],[72,30],[68,25]], // Indus
  [[78,30],[84,26],[90,22]], // Ganges
  [[96,35],[104,36],[112,35],[118,37]], // Yellow
  [[96,31],[106,30],[114,31],[121,31]], // Yangtze
  [[10,48],[18,47],[24,44],[29,45]], // Danube
  [[7,47],[6,51]], // Rhine
  [[34,57],[44,53],[48,46]], // Volga
  [[13,12],[4,13],[6,5]], // Niger
  [[25,-8],[18,-2],[12,-6]], // Congo
  [[24,-14],[32,-17],[36,-19]], // Zambezi
  [[-95,46],[-90,39],[-90,30]], // Mississippi
  [[-76,-4],[-66,-3],[-56,-2],[-50,0]], // Amazon
  [[-55,-20],[-58,-29],[-58,-35]], // Parana
  [[148,-36],[140,-35]], // Murray
];

const MOUNTAIN_BOXES = [
  // [minLng, maxLng, minLat, maxLat, peakMeters]
  [70, 102, 27, 40, 4800], // Himalayas / Tibet
  [-78, -66, -50, 5, 4200], // Andes
  [-122, -104, 32, 60, 3200], // Rockies
  [5, 17, 43, 48, 3000], // Alps
  [35, 42, 6, 15, 2700], // Ethiopian Highlands
  [38, 49, 40, 44, 3200], // Caucasus
  [58, 63, 52, 67, 1500], // Urals
  [-8, 5, 31, 36, 2600], // Atlas
];

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function isNearRiver(lng, lat) {
  for (const r of RIVERS) {
    for (let i = 0; i < r.length - 1; i++) {
      if (distToSegment(lng, lat, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]) < 1.9) return true;
    }
  }
  return false;
}

const data = new Uint8Array(WIDTH * HEIGHT * 4);
const landMask = new Uint8Array(WIDTH * HEIGHT);
let landCells = 0;

for (let row = 0; row < HEIGHT; row++) {
  const lat = 89 - row * 2;
  for (let col = 0; col < WIDTH; col++) {
    const lng = -179 + col * 2;
    let land = false;
    for (const p of LAND_POLYGONS) {
      if (pointInPoly(lng, lat, p)) {
        land = true;
        break;
      }
    }
    if (land) {
      for (const h of WATER_HOLES) {
        if (pointInPoly(lng, lat, h)) {
          land = false;
          break;
        }
      }
    }
    landMask[row * WIDTH + col] = land ? 1 : 0;
    if (land) landCells++;
  }
}

for (let row = 0; row < HEIGHT; row++) {
  const lat = 89 - row * 2;
  const absLat = Math.abs(lat);
  for (let col = 0; col < WIDTH; col++) {
    const lng = -179 + col * 2;
    const idx = row * WIDTH + col;
    const off = idx * 4;
    const land = landMask[idx] === 1;

    if (!land) {
      data[off] = 0;
      data[off + 1] = 0;
      data[off + 2] = 0;
      data[off + 3] = 0;
      continue;
    }

    let coastal = false;
    for (let dr = -1; dr <= 1 && !coastal; dr++) {
      const nr = row + dr;
      if (nr < 0 || nr >= HEIGHT) continue;
      for (let dc = -1; dc <= 1; dc++) {
        const nc = (col + dc + WIDTH) % WIDTH;
        if (landMask[nr * WIDTH + nc] === 0) {
          coastal = true;
          break;
        }
      }
    }

    const river = isNearRiver(lng, lat);
    let elev = coastal ? 100 : 280;
    for (const [x0, x1, y0, y1, peak] of MOUNTAIN_BOXES) {
      if (lng >= x0 && lng <= x1 && lat >= y0 && lat <= y1) {
        const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5;
        const rx = (x1 - x0) * 0.5, ry = (y1 - y0) * 0.5;
        const d = Math.hypot((lng - cx) / rx, (lat - cy) / ry);
        elev = Math.max(elev, Math.round(peak * Math.max(0.25, 1 - d * 0.7)));
      }
    }
    if (lat < -65) elev = Math.max(elev, 2000);
    if (lat > 62 && lng > -60 && lng < -20) elev = Math.max(elev, 1800);

    // Desert belt (Sahara, Arabia, Outback, Central Asia, SW US)
    const inSaharaArabia = lng > -16 && lng < 60 && lat > 15 && lat < 33;
    const inCentralAsia = lng > 52 && lng < 105 && lat > 36 && lat < 47;
    const inOutback = lng > 116 && lng < 142 && lat < -18 && lat > -32;
    const inSwUs = lng > -118 && lng < -100 && lat > 23 && lat < 37;
    const desert = inSaharaArabia || inCentralAsia || inOutback || inSwUs;

    let biome = 4; // temperate
    if (lat < -64 || (lat > 65 && lng > -65 && lng < -18)) biome = 1; // ice
    else if (elev >= 2600) biome = 9; // mountain
    else if (absLat >= 62) biome = 2; // tundra
    else if (absLat >= 50) biome = 3; // boreal
    else if (desert && !river) biome = 6; // desert
    else if (absLat < 12) biome = 8; // tropical
    else if (absLat < 24) biome = 7; // savanna
    else if (desert && river) biome = 5; // fertile river oasis
    else if (absLat >= 24 && absLat < 48 && !coastal) biome = 5; // grassland

    let fertility = 120;
    if (biome === 1) fertility = 0;
    else if (biome === 2) fertility = 25;
    else if (biome === 6) fertility = 18;
    else if (biome === 9) fertility = 45;
    else if (biome === 3) fertility = 75;
    else if (biome === 7) fertility = 135;
    else if (biome === 8) fertility = 155;
    else if (biome === 5) fertility = 165;
    else if (biome === 4) fertility = 185;
    if (river) fertility = Math.min(255, fertility + 75);
    if (coastal) fertility = Math.min(255, fertility + 25);

    const flags = 1 | (river ? 2 : 0) | (coastal ? 4 : 0) | (river ? 8 : 0);
    data[off] = flags;
    data[off + 1] = biome;
    data[off + 2] = Math.max(0, Math.min(255, Math.round(elev / 20)));
    data[off + 3] = fertility;
  }
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, '..', 'public');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'world-grid.bin'), data);
writeFileSync(
  join(outDir, 'world-grid.json'),
  JSON.stringify({ width: WIDTH, height: HEIGHT, resolutionDeg: 2, landCells, bytesPerCell: 4 }, null, 2) + '\n'
);
console.log(`Baked ${WIDTH}x${HEIGHT} grid (${landCells} land cells, ${data.byteLength} bytes)`);
