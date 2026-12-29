export interface TechNode {
  id: string;
  name: string;
  prereqs: readonly string[];
  minYear: number;
  minPop: number;
  capacityBonus: number;
  era: 'stone' | 'bronze' | 'classical' | 'industrial' | 'modern';
}

export const TECH_GRAPH: readonly TechNode[] = [
  { id: 'fire', name: 'Fire', prereqs: [], minYear: -10000, minPop: 10, capacityBonus: 1, era: 'stone' },
  { id: 'stone_tools', name: 'Stone Tools', prereqs: [], minYear: -10000, minPop: 10, capacityBonus: 1, era: 'stone' },
  { id: 'farming', name: 'Farming', prereqs: ['stone_tools'], minYear: -8800, minPop: 45, capacityBonus: 3, era: 'bronze' },
  { id: 'husbandry', name: 'Animal Husbandry', prereqs: ['fire'], minYear: -8200, minPop: 40, capacityBonus: 2, era: 'bronze' },
  { id: 'pottery', name: 'Pottery', prereqs: ['fire'], minYear: -7800, minPop: 55, capacityBonus: 1, era: 'bronze' },
  { id: 'weaving', name: 'Weaving', prereqs: ['farming'], minYear: -7200, minPop: 70, capacityBonus: 1, era: 'bronze' },
  { id: 'wheel', name: 'Wheel & Carts', prereqs: ['farming', 'husbandry'], minYear: -3800, minPop: 180, capacityBonus: 2, era: 'bronze' },
  { id: 'sailing', name: 'Sailing Ships', prereqs: ['weaving'], minYear: -3600, minPop: 160, capacityBonus: 2, era: 'bronze' },
  { id: 'bronze', name: 'Bronze Metallurgy', prereqs: ['pottery'], minYear: -3400, minPop: 220, capacityBonus: 2, era: 'bronze' },
  { id: 'writing', name: 'Writing', prereqs: ['pottery', 'farming'], minYear: -3200, minPop: 350, capacityBonus: 3, era: 'classical' },
  { id: 'coinage', name: 'Coinage & Markets', prereqs: ['bronze', 'writing'], minYear: -700, minPop: 700, capacityBonus: 4, era: 'classical' },
  { id: 'iron', name: 'Ironworking', prereqs: ['bronze'], minYear: -1300, minPop: 500, capacityBonus: 4, era: 'classical' },
  { id: 'mathematics', name: 'Mathematics', prereqs: ['writing'], minYear: -600, minPop: 600, capacityBonus: 2, era: 'classical' },
  { id: 'printing', name: 'Printing Press', prereqs: ['writing', 'iron'], minYear: 1440, minPop: 2500, capacityBonus: 6, era: 'industrial' },
  { id: 'steam', name: 'Steam Engine', prereqs: ['iron', 'mathematics'], minYear: 1765, minPop: 5000, capacityBonus: 14, era: 'industrial' },
  { id: 'rail', name: 'Railways', prereqs: ['steam', 'wheel'], minYear: 1825, minPop: 6500, capacityBonus: 12, era: 'industrial' },
  { id: 'electricity', name: 'Electricity', prereqs: ['steam', 'mathematics'], minYear: 1880, minPop: 8500, capacityBonus: 20, era: 'industrial' },
  { id: 'medicine', name: 'Modern Medicine', prereqs: ['printing', 'electricity'], minYear: 1920, minPop: 10000, capacityBonus: 18, era: 'industrial' },
  { id: 'aviation', name: 'Aviation', prereqs: ['electricity', 'rail'], minYear: 1915, minPop: 12000, capacityBonus: 10, era: 'modern' },
  { id: 'computing', name: 'Computing', prereqs: ['electricity', 'mathematics'], minYear: 1955, minPop: 16000, capacityBonus: 35, era: 'modern' },
  { id: 'spaceflight', name: 'Spaceflight', prereqs: ['aviation', 'computing'], minYear: 1965, minPop: 25000, capacityBonus: 12, era: 'modern' },
];

export const TECH_BY_ID: Record<string, TechNode> = Object.fromEntries(
  TECH_GRAPH.map((t) => [t.id, t])
);

export function techCapacityMultiplier(techIds: readonly string[]): number {
  let sum = 1;
  for (const id of techIds) {
    sum += TECH_BY_ID[id]?.capacityBonus ?? 0;
  }
  return sum;
}
