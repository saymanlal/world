import type { MacroSnapshot } from './types';

export function applyYearInterventions(state: MacroSnapshot): void {
  for (const iv of state.interventions) {
    if (iv.year !== state.year) continue;
    for (const s of state.settlements) {
      const dist = Math.abs(s.lat - iv.lat) + Math.abs(s.lng - iv.lng);
      if (iv.type === 'early_electricity' && dist < 35) {
        if (!s.techIds.includes('electricity')) s.techIds.push('electricity');
      } else if (iv.type === 'plague' && dist < 30 + iv.severity * 10) {
        s.diseaseYears = Math.max(s.diseaseYears, 4 + iv.severity * 3);
      } else if (iv.type === 'drought' && dist < 35 + iv.severity * 10) {
        s.droughtYears = Math.max(s.droughtYears, 5 + iv.severity * 4);
      } else if (iv.type === 'meteor' && dist < 25 + iv.severity * 12) {
        s.population = Math.max(15, Math.floor(s.population * (0.45 - iv.severity * 0.08)));
        s.droughtYears = Math.max(s.droughtYears, 6);
      } else if (iv.type === 'prophet' && dist < 30) {
        const rid = state.religions.length + 1;
        state.religions.push({
          id: rid,
          name: iv.label || `Order of ${s.name}`,
          color: '#f5b942',
          foundedYear: state.year,
          parentId: s.religionId,
          followers: s.population,
          tenet: 'Prophetic Revelation',
          prophetYear: state.year,
        });
        s.religionId = rid;
      }
    }
    state.events.push({
      id: state.nextEventId++,
      year: state.year,
      kind: 'intervention',
      title: `What If: ${iv.label || iv.type}`,
      detail: `Intervention (${iv.type}, severity ${iv.severity}) alters history.`,
      lat: iv.lat,
      lng: iv.lng,
    });
  }
}
