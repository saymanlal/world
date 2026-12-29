import { hashSeeds } from './prng';
import { TECH_GRAPH, techCapacityMultiplier } from './techGraph';
import { registerCultureHook } from './macroSim';
import type { GeoGrid } from './geoGrid';
import type { MacroSnapshot, SettlementState, TradeRoute } from './types';

function distMan(a: SettlementState, b: SettlementState): number {
  let dl = Math.abs(a.lng - b.lng);
  if (dl > 180) dl = 360 - dl;
  return Math.abs(a.lat - b.lat) + dl;
}

export function stepCultureAndSystems(state: MacroSnapshot, _grid: GeoGrid): void {
  const year = state.year;
  const settlements = state.settlements;

  // 1. Schools, discovery, tech loss during collapse, economy
  for (const s of settlements) {
    const hasWriting = s.techIds.includes('writing');
    s.schools = hasWriting
      ? Math.max(1, Math.min(20, Math.floor(s.population / (s.techIds.includes('printing') ? 1800 : 3500)) + 1))
      : 0;
    s.coinage = s.techIds.includes('coinage');
    s.hasRail = s.techIds.includes('rail');
    s.hasAir = s.techIds.includes('aviation');
    s.wealth = Math.max(
      1,
      Math.floor((s.population / 80) * (s.coinage ? 2.1 : 1) * (1 + s.techIds.length * 0.25))
    );

    // Discovery check (boosted by schools!)
    const schoolBoost = 1 + Math.min(5, s.schools);
    const freq = Math.max(4, Math.floor(28 / schoolBoost));
    if (hashSeeds(state.rngState, s.id, year, 0x7ec4) % freq === 0) {
      for (const node of TECH_GRAPH) {
        if (s.techIds.includes(node.id)) continue;
        if (year < node.minYear || s.population < node.minPop) continue;
        if (!node.prereqs.every((p) => s.techIds.includes(p))) continue;
        s.techIds.push(node.id);
        // Log global first discovery
        const alreadyKnown = settlements.some((o) => o.id !== s.id && o.techIds.includes(node.id));
        if (!alreadyKnown) {
          state.events.push({
            id: state.nextEventId++,
            year,
            kind: 'tech',
            title: `${node.name} discovered`,
            detail: `First achieved in ${s.name} (${s.region}).`,
            lat: s.lat,
            lng: s.lng,
            settlementId: s.id,
          });
        }
        break;
      }
    }

    // Rare tech loss during severe war/plague collapse
    if ((s.diseaseYears > 0 || s.warYears > 0) && s.population < 40 && s.techIds.length > 3) {
      if (hashSeeds(state.rngState, s.id, year, 0x1055) % 120 === 0) {
        const lost = s.techIds.pop();
        if (lost) {
          state.events.push({
            id: state.nextEventId++,
            year,
            kind: 'tech',
            title: `${lost} lost in ${s.name}`,
            detail: 'Crisis disrupted the transmission of craft knowledge.',
            lat: s.lat,
            lng: s.lng,
            settlementId: s.id,
          });
        }
      }
    }

    // Rare periodic war & disease outbreaks
    if (year % 5 === 0) {
      if (s.diseaseYears === 0 && s.population > 1500 && !s.techIds.includes('medicine')) {
        if (hashSeeds(state.rngState, s.id, year, 0xd15) % 260 === 0) {
          s.diseaseYears = 3 + (hashSeeds(state.seed, s.id, year) % 4);
          state.events.push({
            id: state.nextEventId++,
            year,
            kind: 'disease',
            title: `Plague strikes ${s.name}`,
            detail: 'Crowded streets accelerate sickness across the region.',
            lat: s.lat,
            lng: s.lng,
            settlementId: s.id,
          });
        }
      }
      if (s.warYears === 0 && s.population > 800 && hashSeeds(state.rngState, s.id, year, 0xbad) % 340 === 0) {
        s.warYears = 2 + (hashSeeds(state.seed, year, s.id) % 3);
        state.events.push({
          id: state.nextEventId++,
          year,
          kind: 'war',
          title: `Conflict near ${s.name}`,
          detail: 'Border rivalries flare into open conflict.',
          lat: s.lat,
          lng: s.lng,
          settlementId: s.id,
        });
      }
    }
  }

  // 2. Trade routes, tech diffusion, language & religion spread (recomputed every 10 years for speed)
  if (year % 10 === 0) {
    const routes: TradeRoute[] = [];
    for (const s of settlements) s.tradePartnerIds = [];

    for (let i = 0; i < settlements.length; i++) {
      const a = settlements[i]!;
      const maxRange = a.hasAir ? 90 : a.hasRail ? 48 : a.techIds.includes('sailing') && a.hasPort ? 36 : a.techIds.includes('wheel') ? 22 : 12;
      let links = 0;
      for (let j = i + 1; j < settlements.length && links < 3; j++) {
        const b = settlements[j]!;
        const d = distMan(a, b);
        if (d > maxRange) continue;
        const mode: TradeRoute['mode'] =
          a.hasAir && b.hasAir && d > 35
            ? 'air'
            : a.hasRail && b.hasRail
              ? 'rail'
              : (a.hasPort && b.hasPort && (a.techIds.includes('sailing') || b.techIds.includes('sailing')))
                ? 'ship'
                : (a.techIds.includes('wheel') || b.techIds.includes('wheel'))
                  ? 'cart'
                  : 'foot';
        const vol = Math.min(200, Math.max(2, Math.floor((a.wealth + b.wealth) / 14)));
        routes.push({ fromId: a.id, toId: b.id, mode, volume: vol });
        a.tradePartnerIds.push(b.id);
        b.tradePartnerIds.push(a.id);
        links++;

        // Tech diffusion over trade link
        for (const t of a.techIds) {
          if (!b.techIds.includes(t) && hashSeeds(state.rngState, a.id, b.id, year) % 4 === 0) {
            b.techIds.push(t);
            break;
          }
        }
        for (const t of b.techIds) {
          if (!a.techIds.includes(t) && hashSeeds(state.rngState, b.id, a.id, year) % 4 === 0) {
            a.techIds.push(t);
            break;
          }
        }

        // Religion spread along thriving trade links
        if (a.population > b.population * 1.8 && hashSeeds(state.rngState, a.id, year, b.id) % 9 === 0) {
          b.religionId = a.religionId;
        }
      }
    }
    state.tradeRoutes = routes;

    // 3. Language & religion branching over millennia
    if (year > -6000 && year % 500 === 0 && state.languages.length < 28 && settlements.length > 12) {
      const pickS = settlements[hashSeeds(state.rngState, year, 7) % settlements.length]!;
      const parent = state.languages.find((l) => l.id === pickS.languageId);
      if (parent) {
        const nid = state.languages.length + 1;
        state.languages.push({
          id: nid,
          name: `${pickS.name}ic`,
          color: parent.color,
          rootYear: year,
          parentId: parent.id,
          extinctYear: null,
          syllables: parent.syllables.slice().reverse(),
        });
        pickS.languageId = nid;
        state.events.push({
          id: state.nextEventId++,
          year,
          kind: 'language',
          title: `${pickS.name}ic language branches`,
          detail: `Diverges from ${parent.name}.`,
          lat: pickS.lat,
          lng: pickS.lng,
          settlementId: pickS.id,
        });
      }
    }

    if (year > -3000 && year % 700 === 0 && state.religions.length < 22 && settlements.length > 15) {
      const pickS = settlements[hashSeeds(state.rngState, year, 19) % settlements.length]!;
      const nid = state.religions.length + 1;
      const rName = `Way of ${pickS.name}`;
      state.religions.push({
        id: nid,
        name: rName,
        color: '#f0b86e',
        foundedYear: year,
        parentId: pickS.religionId,
        followers: pickS.population,
        tenet: 'Compassion & Inquiry',
      });
      pickS.religionId = nid;
      state.events.push({
        id: state.nextEventId++,
        year,
        kind: 'religion',
        title: `${rName} founded`,
        detail: `A new faith emerges in ${pickS.name}.`,
        lat: pickS.lat,
        lng: pickS.lng,
        settlementId: pickS.id,
      });
    }
  }
}

registerCultureHook(stepCultureAndSystems, (s) => techCapacityMultiplier(s.techIds));
