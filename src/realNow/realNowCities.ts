export interface RealCityPreset {
  id: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  alt: number;
  headingDeg: number;
  pitchDeg: number;
}

export const REAL_CITY_PRESETS: readonly RealCityPreset[] = [
  { id: 'nyc', name: 'New York', country: 'USA', lat: 40.7061, lng: -74.0087, alt: 1450, headingDeg: 35, pitchDeg: -32 },
  { id: 'london', name: 'London', country: 'UK', lat: 51.5072, lng: -0.1276, alt: 1200, headingDeg: 20, pitchDeg: -32 },
  { id: 'tokyo', name: 'Tokyo', country: 'Japan', lat: 35.6762, lng: 139.6503, alt: 1500, headingDeg: 10, pitchDeg: -34 },
  { id: 'paris', name: 'Paris', country: 'France', lat: 48.8584, lng: 2.2945, alt: 1100, headingDeg: 45, pitchDeg: -30 },
  { id: 'sf', name: 'San Francisco', country: 'USA', lat: 37.7955, lng: -122.3937, alt: 1400, headingDeg: -25, pitchDeg: -30 },
  { id: 'dubai', name: 'Dubai', country: 'UAE', lat: 25.1972, lng: 55.2744, alt: 1650, headingDeg: -15, pitchDeg: -32 },
  { id: 'sydney', name: 'Sydney', country: 'Australia', lat: -33.8568, lng: 151.2153, alt: 1350, headingDeg: -40, pitchDeg: -32 },
  { id: 'rio', name: 'Rio de Janeiro', country: 'Brazil', lat: -22.9519, lng: -43.2105, alt: 1850, headingDeg: 30, pitchDeg: -28 },
  { id: 'rome', name: 'Rome', country: 'Italy', lat: 41.8902, lng: 12.4922, alt: 1150, headingDeg: 15, pitchDeg: -34 },
  { id: 'istanbul', name: 'Istanbul', country: 'Turkey', lat: 41.0082, lng: 28.9784, alt: 1500, headingDeg: 20, pitchDeg: -32 },
  { id: 'cairo', name: 'Cairo', country: 'Egypt', lat: 30.0444, lng: 31.2357, alt: 1600, headingDeg: 10, pitchDeg: -34 },
  { id: 'mumbai', name: 'Mumbai', country: 'India', lat: 18.922, lng: 72.8347, alt: 1500, headingDeg: 25, pitchDeg: -32 },
  { id: 'singapore', name: 'Singapore', country: 'Singapore', lat: 1.2834, lng: 103.8607, alt: 1400, headingDeg: -10, pitchDeg: -32 },
  { id: 'toronto', name: 'Toronto', country: 'Canada', lat: 43.6426, lng: -79.3871, alt: 1350, headingDeg: 20, pitchDeg: -32 },
  { id: 'capetown', name: 'Cape Town', country: 'South Africa', lat: -33.9249, lng: 18.4241, alt: 1950, headingDeg: -30, pitchDeg: -28 },
];

export function filterRealCities(query: string): readonly RealCityPreset[] {
  const q = query.trim().toLowerCase();
  if (!q) return REAL_CITY_PRESETS;
  return REAL_CITY_PRESETS.filter(
    (c) => c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q)
  );
}
