import { hashSeeds } from '../sim/prng';
import { wrap01 } from '../sim/motion';

export interface OsmRoadPolyline {
  id: number;
  points: [number, number][]; // [lon, lat]
  kind: 'foot' | 'road';
}

export interface SimulatedStreetAgent {
  id: string;
  label: string; // Anonymous role only — never a real person's identity
  kind: 'pedestrian' | 'vehicle';
  lat: number;
  lon: number;
  thought: string;
  conversation: string[];
}

const ANON_ROLES = [
  'Simulated Commuter',
  'Simulated Walker',
  'Simulated Courier',
  'Simulated Visitor',
  'Simulated Cyclist',
  'Simulated Driver',
] as const;

const THOUGHTS = [
  'Checking traffic at the next crossing.',
  'Heading toward the city center plaza.',
  'Nice breeze along this avenue today.',
  'Running a few minutes behind schedule.',
  'Looking for the nearest transit stop.',
  'Enjoying the sunlight between buildings.',
] as const;

const CONV_A = [
  'Is this street usually this busy?',
  'Do you know if the next bus is on time?',
  'Clear weather for walking today.',
] as const;

const CONV_B = [
  'Usually picks up around midday.',
  'Should be arriving in a few minutes.',
  'Yes, great visibility down the avenue.',
] as const;

/** Fetch real OpenStreetMap roads near camera via public Overpass API. */
export async function fetchOsmRoadsNear(lat: number, lon: number): Promise<{
  ok: boolean;
  roads: OsmRoadPolyline[];
  error: string | null;
  fetchedAt: string | null;
}> {
  const delta = 0.0045; // ~500m box around city center
  const query = `[out:json][timeout:10];way["highway"~"^(primary|secondary|tertiary|residential|pedestrian|footway)$"](${(lat - delta).toFixed(5)},${(lon - delta).toFixed(5)},${(lat + delta).toFixed(5)},${(lon + delta).toFixed(5)});out geom 35;`;
  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
    });
    if (!res.ok) return { ok: false, roads: [], error: `Overpass HTTP ${res.status}`, fetchedAt: null };
    const json = (await res.json()) as {
      elements?: { id: number; tags?: { highway?: string }; geometry?: { lat: number; lon: number }[] }[];
    };
    const roads: OsmRoadPolyline[] = (json.elements ?? [])
      .filter((e) => (e.geometry?.length ?? 0) >= 2)
      .map((e) => ({
        id: e.id,
        points: e.geometry!.map((g) => [g.lon, g.lat] as [number, number]),
        kind: e.tags?.highway === 'footway' || e.tags?.highway === 'pedestrian' ? 'foot' : 'road',
      }));
    return { ok: true, roads, error: null, fetchedAt: new Date().toISOString() };
  } catch (err) {
    return { ok: false, roads: [], error: err instanceof Error ? err.message : 'Overpass unreachable', fetchedAt: null };
  }
}

export function deriveStreetAgentsOnRoads(
  roads: readonly OsmRoadPolyline[],
  simTimeSec: number,
  maxAgents = 32
): SimulatedStreetAgent[] {
  if (roads.length === 0) return [];
  const out: SimulatedStreetAgent[] = [];
  const count = Math.min(maxAgents, roads.length * 2);

  for (let i = 0; i < count; i++) {
    const road = roads[i % roads.length]!;
    if (road.points.length < 2) continue;
    const h = hashSeeds(road.id, i + 1, 0x51a);
    const speed = road.kind === 'foot' ? 0.025 : 0.065;
    const dir = (i & 1) === 0 ? 1 : -1;
    const u = wrap01(((h % 1000) / 1000) + simTimeSec * speed * dir);
    const t = u < 0.5 ? u * 2 : 2 - u * 2;

    const segFloat = t * (road.points.length - 1);
    const idx = Math.min(road.points.length - 2, Math.floor(segFloat));
    const localT = segFloat - idx;
    const a = road.points[idx]!;
    const b = road.points[idx + 1]!;
    const role = ANON_ROLES[h % ANON_ROLES.length]!;
    const cIdx = (h >>> 4) % CONV_A.length;

    out.push({
      id: `sim-agent-${road.id}-${i}`,
      label: `${role} #${i + 1}`,
      kind: road.kind === 'foot' ? 'pedestrian' : 'vehicle',
      lon: a[0] + (b[0] - a[0]) * localT,
      lat: a[1] + (b[1] - a[1]) * localT,
      thought: THOUGHTS[(h >>> 6) % THOUGHTS.length]!,
      conversation: [
        `${role} #${i + 1}: “${CONV_A[cIdx]}”`,
        `Nearby Agent: “${CONV_B[cIdx]}”`,
      ],
    });
  }
  return out;
}
