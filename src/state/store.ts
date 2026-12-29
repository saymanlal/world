import { create } from 'zustand';

export interface CameraTarget {
  lng: number;
  lat: number;
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface CameraPreset {
  id: string;
  label: string;
  target: CameraTarget;
}

export const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'globe', label: 'Globe', target: { lng: 28, lat: 24, zoom: 1.75, pitch: 0, bearing: 0 } },
  { id: 'fertile', label: 'Fertile Crescent', target: { lng: 43.2, lat: 33.4, zoom: 6.2, pitch: 48, bearing: -12 } },
  { id: 'nile', label: 'Nile Valley', target: { lng: 31.2, lat: 29.8, zoom: 7.4, pitch: 52, bearing: 10 } },
  { id: 'indus', label: 'Indus', target: { lng: 68.1, lat: 27.3, zoom: 6.4, pitch: 46, bearing: 0 } },
  { id: 'yellow', label: 'Yellow River', target: { lng: 112.4, lat: 34.7, zoom: 6.2, pitch: 48, bearing: 15 } },
  { id: 'andes', label: 'Andes', target: { lng: -72.0, lat: -13.5, zoom: 6.6, pitch: 56, bearing: -25 } },
];

interface AppState {
  camera: CameraTarget;
  presentDay: boolean;
  mapReady: boolean;
  mapError: string | null;
  setCamera: (camera: CameraTarget) => void;
  setPresentDay: (presentDay: boolean) => void;
  setMapReady: (ready: boolean) => void;
  setMapError: (error: string | null) => void;
}

export const useAppStore = create<AppState>((set) => ({
  camera: { lng: 28, lat: 24, zoom: 1.75, pitch: 0, bearing: 0 },
  presentDay: false,
  mapReady: false,
  mapError: null,
  setCamera: (camera) => set({ camera }),
  setPresentDay: (presentDay) => set({ presentDay }),
  setMapReady: (mapReady) => set({ mapReady }),
  setMapError: (mapError) => set({ mapError }),
}));
