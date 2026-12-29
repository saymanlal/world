import type * as CesiumType from 'cesium';
import type { LiveEarthquake, LiveFlight } from './liveFeeds';
import { interpolateFlight } from './liveFeeds';
import type { SatellitePosition } from './satellites';
import type { SimulatedStreetAgent } from './streetLife';

export interface SelectedRealEntity {
  badge: 'LIVE' | 'SIMULATED';
  title: string;
  subtitle: string;
  details: [string, string][];
  conversation?: string[];
}

export class CesiumLiveLayerManager {
  private flightDs: CesiumType.CustomDataSource;
  private quakeDs: CesiumType.CustomDataSource;
  private satDs: CesiumType.CustomDataSource;
  private streetDs: CesiumType.CustomDataSource;
  private entityMeta = new Map<string, SelectedRealEntity>();
  private Cesium: typeof CesiumType;

  constructor(Cesium: typeof CesiumType, viewer: CesiumType.Viewer) {
    this.Cesium = Cesium;
    this.flightDs = new Cesium.CustomDataSource('realnow-flights');
    this.quakeDs = new Cesium.CustomDataSource('realnow-quakes');
    this.satDs = new Cesium.CustomDataSource('realnow-satellites');
    this.streetDs = new Cesium.CustomDataSource('realnow-street');
    void viewer.dataSources.add(this.flightDs);
    void viewer.dataSources.add(this.quakeDs);
    void viewer.dataSources.add(this.satDs);
    void viewer.dataSources.add(this.streetDs);
  }

  setVisibility(opts: { flights: boolean; quakes: boolean; sats: boolean; street: boolean }): void {
    this.flightDs.show = opts.flights;
    this.quakeDs.show = opts.quakes;
    this.satDs.show = opts.sats;
    this.streetDs.show = opts.street;
  }

  getMetaByEntity(entity: CesiumType.Entity | undefined): SelectedRealEntity | null {
    if (!entity || !entity.id) return null;
    return this.entityMeta.get(entity.id) ?? null;
  }

  updateFlights(flights: readonly LiveFlight[], elapsedSec: number): void {
    const C = this.Cesium;
    this.flightDs.entities.removeAll();
    for (const f of flights) {
      const id = `fl-${f.hex}`;
      const pos = interpolateFlight(f, elapsedSec);
      const altM = Math.max(20, f.altFt * 0.3048);
      const headingRad = C.Math.toRadians(f.trackDeg);
      const cart = C.Cartesian3.fromDegrees(pos.lon, pos.lat, altM);
      const orientation = C.Transforms.headingPitchRollQuaternion(
        cart,
        new C.HeadingPitchRoll(headingRad - Math.PI * 0.5, 0, 0)
      );
      this.flightDs.entities.add({
        id,
        position: cart,
        orientation,
        box: {
          dimensions: new C.Cartesian3(240, 80, 35),
          material: C.Color.CYAN.withAlpha(0.92),
          outline: true,
          outlineColor: C.Color.BLACK,
        },
        label: {
          text: f.callsign,
          font: '11px sans-serif',
          fillColor: C.Color.WHITE,
          outlineColor: C.Color.BLACK,
          outlineWidth: 2,
          style: C.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new C.Cartesian2(0, -16),
          distanceDisplayCondition: new C.DistanceDisplayCondition(0, 600_000),
        },
      });
      this.entityMeta.set(id, {
        badge: 'LIVE',
        title: `Flight ${f.callsign}`,
        subtitle: 'adsb.lol (ODbL 1.0)',
        details: [
          ['ICAO Hex', f.hex],
          ['Altitude', `${Math.round(f.altFt).toLocaleString()} ft`],
          ['Heading', `${Math.round(f.trackDeg)}°`],
          ['Ground Speed', `${Math.round(f.gsKnots)} kt`],
        ],
      });
    }
  }

  updateQuakes(quakes: readonly LiveEarthquake[]): void {
    const C = this.Cesium;
    this.quakeDs.entities.removeAll();
    for (const q of quakes) {
      const id = `eq-${q.id}`;
      const mag = Math.max(0.5, q.mag);
      const color = mag >= 5 ? C.Color.RED : mag >= 3.5 ? C.Color.ORANGE : C.Color.YELLOW;
      this.quakeDs.entities.add({
        id,
        position: C.Cartesian3.fromDegrees(q.lon, q.lat, 500),
        point: {
          pixelSize: Math.min(26, Math.max(6, mag * 3.8)),
          color: color.withAlpha(0.85),
          outlineColor: C.Color.BLACK,
          outlineWidth: 1.5,
        },
      });
      this.entityMeta.set(id, {
        badge: 'LIVE',
        title: `M ${q.mag.toFixed(1)} Earthquake`,
        subtitle: q.place,
        details: [
          ['Depth', `${q.depthKm.toFixed(1)} km`],
          ['Time', new Date(q.timeMs).toLocaleString()],
          ['Source', 'USGS all_day.geojson'],
        ],
      });
    }
  }

  updateSatellites(sats: readonly SatellitePosition[]): void {
    const C = this.Cesium;
    this.satDs.entities.removeAll();
    for (const s of sats) {
      const id = `sat-${s.name}`;
      this.satDs.entities.add({
        id,
        position: C.Cartesian3.fromDegrees(s.lon, s.lat, Math.max(50_000, s.altKm * 1000)),
        point: {
          pixelSize: 7,
          color: C.Color.LIME,
          outlineColor: C.Color.BLACK,
          outlineWidth: 1.5,
        },
        label: {
          text: s.name,
          font: '11px sans-serif',
          fillColor: C.Color.LIME,
          outlineColor: C.Color.BLACK,
          outlineWidth: 2,
          style: C.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new C.Cartesian2(0, -14),
        },
      });
      this.entityMeta.set(id, {
        badge: 'LIVE',
        title: s.name,
        subtitle: 'CelesTrak GP · SGP4 orbit',
        details: [
          ['Latitude', `${s.lat.toFixed(2)}°`],
          ['Longitude', `${s.lon.toFixed(2)}°`],
          ['Altitude', `${Math.round(s.altKm).toLocaleString()} km`],
        ],
      });
    }
  }

  updateStreetAgents(agents: readonly SimulatedStreetAgent[]): void {
    const C = this.Cesium;
    this.streetDs.entities.removeAll();
    for (const a of agents) {
      this.streetDs.entities.add({
        id: a.id,
        position: C.Cartesian3.fromDegrees(a.lon, a.lat, 0),
        point: {
          pixelSize: a.kind === 'vehicle' ? 9 : 7,
          color: a.kind === 'vehicle' ? C.Color.GOLD : C.Color.SPRINGGREEN,
          outlineColor: C.Color.BLACK,
          outlineWidth: 1.5,
          heightReference: C.HeightReference.CLAMP_TO_GROUND,
        },
      });
      this.entityMeta.set(a.id, {
        badge: 'SIMULATED',
        title: a.label,
        subtitle: 'Anonymous agent on real OSM road (not a real person)',
        details: [['Thought', `“${a.thought}”`]],
        conversation: a.conversation,
      });
    }
  }

  dispose(): void {
    this.flightDs.entities.removeAll();
    this.quakeDs.entities.removeAll();
    this.satDs.entities.removeAll();
    this.streetDs.entities.removeAll();
  }
}
