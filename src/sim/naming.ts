import { createRng, hashSeeds, pick } from './prng';

export interface RegionSeed {
  region: string;
  lat: number;
  lng: number;
  languageName: string;
  color: string;
  syllables: string[];
  firstCity: string;
  tenet: string;
  religionName: string;
}

export const STARTING_REGIONS: readonly RegionSeed[] = [
  {
    region: 'Fertile Crescent',
    lat: 33.4,
    lng: 43.8,
    languageName: 'Proto-Mesopotamic',
    color: '#e8a848',
    syllables: ['ur', 'ki', 'shur', 'la', 'ba', 'el', 'ni', 'ma', 'su', 'ra', 'ak', 'du'],
    firstCity: 'Uruki',
    tenet: 'River Sky Order',
    religionName: 'Dawn of the Rivers',
  },
  {
    region: 'Nile Valley',
    lat: 29.8,
    lng: 31.2,
    languageName: 'Proto-Nilotic',
    color: '#e0d15c',
    syllables: ['ka', 'ne', 'ra', 'he', 'se', 'ta', 'me', 'nu', 'kh', 'pt', 'ab', 'an'],
    firstCity: 'Khemur',
    tenet: 'Eternal Flood Balance',
    religionName: 'Sun & Reed Covenant',
  },
  {
    region: 'Indus Valley',
    lat: 27.3,
    lng: 68.1,
    languageName: 'Proto-Indus',
    color: '#5cc796',
    syllables: ['mo', 'ha', 'va', 'ri', 'sa', 'pa', 'da', 'ka', 'lo', 'tu', 'na', 'bh'],
    firstCity: 'Varisa',
    tenet: 'Sacred Bath & Cycle',
    religionName: 'Waters of Dhara',
  },
  {
    region: 'Yellow River',
    lat: 34.7,
    lng: 112.4,
    languageName: 'Proto-Sinic',
    color: '#e06b6b',
    syllables: ['sha', 'lo', 'he', 'ya', 'zu', 'qi', 'mi', 'ta', 'we', 'li', 'fu', 'bo'],
    firstCity: 'Luohe',
    tenet: 'Harmony of Ancestors',
    religionName: 'Sky Mandate',
  },
  {
    region: 'Yangtze Basin',
    lat: 30.6,
    lng: 114.3,
    languageName: 'Proto-Southern',
    color: '#d97fa8',
    syllables: ['ji', 'an', 'wu', 'ch', 'li', 'hu', 'yu', 'pe', 'na', 'su', 'me', 'do'],
    firstCity: 'Wujiang',
    tenet: 'Green Mist Spirits',
    religionName: 'Mists of the Valley',
  },
  {
    region: 'Anatolia',
    lat: 37.8,
    lng: 32.8,
    languageName: 'Proto-Anatolic',
    color: '#7ab3e8',
    syllables: ['ca', 'ta', 'hu', 'ka', 'ne', 'sa', 'ar', 'za', 'li', 'ko', 'mu', 'pa'],
    firstCity: 'Catalha',
    tenet: 'Hearth & Obsidian',
    religionName: 'Mother of Stones',
  },
  {
    region: 'Danube Basin',
    lat: 45.2,
    lng: 19.8,
    languageName: 'Proto-European',
    color: '#8f9df0',
    syllables: ['vi', 'no', 'da', 'be', 'lo', 'ar', 'tu', 'si', 'ka', 're', 'mo', 'na'],
    firstCity: 'Vinoda',
    tenet: 'Oak & Solstice',
    religionName: 'Hearth of the Oaks',
  },
  {
    region: 'Niger Bend',
    lat: 13.8,
    lng: -4.2,
    languageName: 'Proto-Sahelian',
    color: '#5ec7d9',
    syllables: ['je', 'ga', 'so', 'ka', 'ni', 'ba', 'to', 'ma', 'ko', 'de', 'di', 'fa'],
    firstCity: 'Jenneka',
    tenet: 'Memory of the Elders',
    religionName: 'Drum of the Savannah',
  },
  {
    region: 'Mesoamerica',
    lat: 19.4,
    lng: -99.1,
    languageName: 'Proto-Nahua',
    color: '#9ad468',
    syllables: ['te', 'ca', 'xo', 'ma', 'tl', 'co', 'pa', 'qu', 'za', 'hu', 'ch', 'po'],
    firstCity: 'Texoca',
    tenet: 'Maize & Four Winds',
    religionName: 'Feathered Horizon',
  },
  {
    region: 'Central Andes',
    lat: -13.5,
    lng: -72.0,
    languageName: 'Proto-Quechua',
    color: '#c98be8',
    syllables: ['cu', 'sc', 'pa', 'wa', 'ti', 'ya', 'ma', 'ch', 'ko', 'ri', 'ta', 'pu'],
    firstCity: 'Cuspa',
    tenet: 'Peaks & Starlight',
    religionName: 'Condor & Peak',
  },
];

export function generateSettlementName(
  seed: number,
  settlementId: number,
  syllables: readonly string[]
): string {
  const rng = createRng(hashSeeds(seed, settlementId, 0x77b13));
  const count = (settlementId % 3 === 0) ? 3 : 2;
  let out = '';
  for (let i = 0; i < count; i++) {
    out += pick(rng, syllables);
  }
  return out.charAt(0).toUpperCase() + out.slice(1);
}
