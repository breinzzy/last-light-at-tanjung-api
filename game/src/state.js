// Campaign state for LAST LIGHT AT TANJUNG API: one object, seeded, resettable.
// The whole run is 7 tides x 6 casts; every cast is one hour of light spent.

import { CAMPAIGN, PHASES, REGULARS } from './config.js';

export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newCampaign(seed = 20261213) {
  return {
    seed,
    rng: makeRng(seed),
    tide: 1,                 // 1..7
    castInTide: 0,           // 0..5, index into PHASES
    phase: 'aim',            // aim | charging | cast | wait | bite | fight | landed | draft | debrief
    spotId: 'reef',
    coins: CAMPAIGN.startCoins,
    earned: 0,               // coins earned from fish + orders (the festival quota counts this)
    catchCount: 0,
    log: [],                 // {speciesId, name, kg, price, tide, phaseId, spotId}
    speciesSeen: {},         // speciesId -> best kg
    gear: [],                // gear ids owned
    orders: REGULARS.map((r) => ({ id: r.id, filled: 0, done: false, failed: false })),
    tideEarnings: [0, 0, 0, 0, 0, 0, 0],
    incidents: [],           // human-readable run log for the debrief recorder
    bestFish: null,
    castsMade: 0,
    missedBites: 0,
    snappedLines: 0,
    message: 'Pick a spot, hold to charge the cast, release to throw.',
    banner: '',
    bannerUntil: 0,
  };
}

export const currentPhase = (s) => PHASES[Math.min(s.castInTide, PHASES.length - 1)];
export const castsLeft = (s) =>
  (CAMPAIGN.tides - s.tide) * CAMPAIGN.castsPerTide + (CAMPAIGN.castsPerTide - s.castInTide);
export const quotaPct = (s) => Math.min(100, Math.round((s.earned / CAMPAIGN.festivalQuotaCoins) * 100));

export function logIncident(s, text) {
  s.incidents.push(`Tide ${s.tide} ${currentPhase(s).clock} — ${text}`);
  if (s.incidents.length > 40) s.incidents.shift();
}

// Advance one cast of light. Returns 'draft' at a tide boundary, 'debrief' at the end.
export function spendCast(s) {
  s.castsMade += 1;
  s.castInTide += 1;
  if (s.castInTide >= CAMPAIGN.castsPerTide) {
    if (s.tide >= CAMPAIGN.tides) return 'debrief';
    s.tide += 1;
    s.castInTide = 0;
    return 'draft';
  }
  return 'aim';
}
