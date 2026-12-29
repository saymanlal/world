import {
  generateCityLayout,
  getSettlementEra,
  pickLodLevel,
  type BuildingEra,
  type BuildingInstance,
  type RoofStyle,
} from './cityLayout';
import type { SettlementState } from '../sim/types';

export type { BuildingEra, BuildingInstance, RoofStyle };
export { getSettlementEra, pickLodLevel };

export function generateBuildings(
  seed: number,
  s: SettlementState,
  maxCount = 120
): BuildingInstance[] {
  return generateCityLayout(seed, s, maxCount).buildings;
}
