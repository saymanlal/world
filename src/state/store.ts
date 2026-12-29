import { create } from 'zustand';
import { MIN_YEAR, type MacroSnapshot, type SimIntervention } from '../sim/types';
import type { ActiveEventFx } from '../sim/eventFx';
import type { ActiveVehicle } from '../sim/transport';
import type { LiveAnimalSample } from '../render/speciesOverlay';
import type { MapLayerMode } from '../render/macroLayers';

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
  seed: number;
  interventions: SimIntervention[];
  snapshot: MacroSnapshot | null;
  simReady: boolean;
  playing: boolean;
  reverse: boolean;
  speedId: string;
  yearFraction: number;
  selectedSettlementId: number | null;
  selectedPersonId: number | null;
  followingPersonId: number | null;
  selectedVehicle: ActiveVehicle | null;
  selectedAnimal: LiveAnimalSample | null;
  activeReplayEvent: ActiveEventFx | null;
  mapLayer: MapLayerMode;
  muted: boolean;
  compareMode: boolean;
  compareInterventions: SimIntervention[];
  compareSnapshot: MacroSnapshot | null;
  splitRatio: number;
  setCamera: (camera: CameraTarget) => void;
  setPresentDay: (presentDay: boolean) => void;
  setMapReady: (ready: boolean) => void;
  setMapError: (error: string | null) => void;
  setSnapshot: (snapshot: MacroSnapshot) => void;
  setSimReady: (ready: boolean) => void;
  setPlaying: (playing: boolean) => void;
  setReverse: (reverse: boolean) => void;
  setSpeedId: (speedId: string) => void;
  setYearFraction: (frac: number) => void;
  setSelectedSettlementId: (id: number | null) => void;
  setSelectedPersonId: (id: number | null) => void;
  setFollowingPersonId: (id: number | null) => void;
  setSelectedVehicle: (v: ActiveVehicle | null) => void;
  setSelectedAnimal: (a: LiveAnimalSample | null) => void;
  setActiveReplayEvent: (ev: ActiveEventFx | null) => void;
  setMapLayer: (mode: MapLayerMode) => void;
  setMuted: (muted: boolean) => void;
  setSeed: (seed: number) => void;
  setInterventions: (items: SimIntervention[]) => void;
  setCompareState: (active: boolean, items?: SimIntervention[], snap?: MacroSnapshot | null) => void;
  setSplitRatio: (ratio: number) => void;
}

export const useAppStore = create<AppState>((set) => ({
  camera: { lng: 28, lat: 24, zoom: 1.75, pitch: 0, bearing: 0 },
  presentDay: false,
  mapReady: false,
  mapError: null,
  seed: 42,
  interventions: [],
  snapshot: null,
  simReady: false,
  playing: true,
  reverse: false,
  speedId: '1y',
  yearFraction: 0.25,
  selectedSettlementId: null,
  selectedPersonId: null,
  followingPersonId: null,
  selectedVehicle: null,
  selectedAnimal: null,
  activeReplayEvent: null,
  mapLayer: 'default',
  muted: true,
  compareMode: false,
  compareInterventions: [],
  compareSnapshot: null,
  splitRatio: 0.5,
  setCamera: (camera) => set({ camera }),
  setPresentDay: (presentDay) => set({ presentDay }),
  setMapReady: (mapReady) => set({ mapReady }),
  setMapError: (mapError) => set({ mapError }),
  setSnapshot: (snapshot) => set({ snapshot }),
  setSimReady: (simReady) => set({ simReady }),
  setPlaying: (playing) => set({ playing }),
  setReverse: (reverse) => set({ reverse }),
  setSpeedId: (speedId) => set({ speedId }),
  setYearFraction: (yearFraction) => set({ yearFraction }),
  setSelectedSettlementId: (selectedSettlementId) => set({ selectedSettlementId }),
  setSelectedPersonId: (selectedPersonId) => set({ selectedPersonId }),
  setFollowingPersonId: (followingPersonId) => set({ followingPersonId }),
  setSelectedVehicle: (selectedVehicle) => set({ selectedVehicle }),
  setSelectedAnimal: (selectedAnimal) => set({ selectedAnimal }),
  setActiveReplayEvent: (activeReplayEvent) => set({ activeReplayEvent }),
  setMapLayer: (mapLayer) => set({ mapLayer }),
  setMuted: (muted) => set({ muted }),
  setSeed: (seed) => set({ seed }),
  setInterventions: (interventions) => set({ interventions }),
  setCompareState: (compareMode, compareInterventions, compareSnapshot) =>
    set((s) => ({
      compareMode,
      compareInterventions: compareInterventions ?? s.compareInterventions,
      compareSnapshot: compareSnapshot === undefined ? s.compareSnapshot : compareSnapshot,
    })),
  setSplitRatio: (splitRatio) => set({ splitRatio }),
}));

export function getDisplayYear(snapshot: MacroSnapshot | null): number {
  return snapshot ? snapshot.year : MIN_YEAR;
}
