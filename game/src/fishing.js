// Fishing mechanics: which fish is under the bobber, how it announces the bite
// (the read), and the fight — reel in the calm, give line in the surge.
// Mashing loses: reeling through a surge snaps the line, slack lets it shake free.

import { SPECIES, spotById } from './config.js';
import { currentPhase } from './state.js';
import { modifiers } from './economy.js';

// Weighted pick from the species that keep this spot and this hour.
// Lures bend the weights; expensive fish stay rarer than cheap ones.
export function pickSpecies(s) {
  const phase = currentPhase(s);
  const m = modifiers(s);
  let pool = SPECIES.filter((sp) => sp.spot === s.spotId && sp.hours.includes(phase.id));
  if (pool.length < 2) pool = SPECIES.filter((sp) => sp.spot === s.spotId);
  const weights = pool.map((sp) => {
    let w = 26 / (8 + sp.price * 0.55);
    if (m.speciesBoost[sp.id]) w *= m.speciesBoost[sp.id];
    if (m.edgeHours && (phase.id === 'dawn' || phase.id === 'dusk')) w *= 1.35;
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = s.rng() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

export function rollWeight(s, species) {
  const spot = spotById(s.spotId);
  const u = Math.pow(s.rng(), 1.35); // big fish are the tail, not the norm
  const kg = (species.kg[0] + u * (species.kg[1] - species.kg[0])) * spot.sizeBias;
  return Math.round(kg * 10) / 10;
}

// How long until something finds the lure: spot, hour and gear all matter.
export function biteDelay(s) {
  const m = modifiers(s);
  const phase = currentPhase(s);
  let delay = 2.4 + s.rng() * 3.4;
  if (m.spotBoost[s.spotId]) delay /= Math.sqrt(m.spotBoost[s.spotId]);
  delay *= m.biteSpeed;
  if (phase.id === 'night') delay *= m.nightBite;
  if (phase.id === 'noon') delay *= 1.3; // fish sulk under the noon sun
  return Math.max(0.9, delay);
}

// The bite script. `events` are bobber dips; only the last one is the hook moment.
// Hooking on a tease dip is the classic mistake this game teaches you not to make.
export function bitePlan(s, species) {
  const m = modifiers(s);
  const window = 0.85 * m.hookWindow;
  if (species.bite === 'nibble') {
    return {
      kind: 'nibble',
      read: 'A nibble — small fish. Hook on the dip!',
      events: [{ at: 0, dip: 0.32, label: 'nibble…' }],
      hookFrom: 0, hookUntil: window,
    };
  }
  if (species.bite === 'tap') {
    return {
      kind: 'tap',
      read: 'Tap… tap. Hook on the SECOND tap.',
      events: [
        { at: 0, dip: 0.22, label: 'tap…' },
        { at: 0.85, dip: 0.45, label: 'TAP — hook!' },
      ],
      hookFrom: 0.85, hookUntil: 0.85 + window,
    };
  }
  return {
    kind: 'pull',
    read: 'It is tasting the lure. Wait for the full PULL.',
    events: [
      { at: 0, dip: 0.16, label: 'tasting…' },
      { at: 0.7, dip: 0.24, label: 'tasting…' },
      { at: 1.35, dip: 0.85, label: 'PULL — hook!' },
    ],
    hookFrom: 1.35, hookUntil: 1.35 + window * 1.1,
  };
}

// The fight. Distance in metres, tension 0..cap, stamina drains as you work it.
export class FightSim {
  constructor(s, species, kg, startDistance) {
    this.species = species;
    this.kg = kg;
    this.distance = startDistance;
    this.startDistance = startDistance;
    this.tension = 32;
    this.stamina = 40 + species.fight * 55 + kg * 2.2;
    this.maxStamina = this.stamina;
    this.mode = 'calm'; // calm | telegraph | surge
    this.modeTime = 0;
    this.calmFor = 1.6 + s.rng() * 1.6;
    this.slackTime = 0;
    this.leapCooldown = 1.2;
    this.rng = s.rng;
    this.events = [];
  }

  get tired() { return this.stamina <= 0; }

  update(s, dt, reeling) {
    const m = modifiers(s);
    this.events = [];
    this.modeTime += dt;
    const fight = this.species.fight * (this.tired ? 0.45 : 1) / (m.bigTire > 1 && this.species.fight >= 1 ? m.bigTire : 1);

    if (this.mode === 'calm' && this.modeTime >= this.calmFor) {
      this.mode = 'telegraph';
      this.modeTime = 0;
      this.events.push('telegraph');
    } else if (this.mode === 'telegraph' && this.modeTime >= 0.65) {
      this.mode = 'surge';
      this.modeTime = 0;
      this.surgeFor = 1.0 + this.rng() * 0.9 * Math.min(1.6, fight);
      this.events.push('surge');
      if (this.distance < 16 && this.leapCooldown <= 0) this.events.push('leap');
    } else if (this.mode === 'surge' && this.modeTime >= this.surgeFor) {
      this.mode = 'calm';
      this.modeTime = 0;
      this.calmFor = (1.9 + this.rng() * 1.9) / Math.max(0.7, fight);
      this.events.push('calm');
    }
    this.leapCooldown -= dt;

    const reelRate = (2.5 * m.reel) / (0.55 + fight * 0.62) * (this.tired ? 1.8 : 1);
    if (this.mode === 'surge') {
      this.distance += fight * 3.4 * dt * (reeling ? 0.35 : 1);
      if (reeling) {
        this.tension += 46 * dt * m.snapResist * m.drag * Math.min(1.7, fight + 0.35);
      } else {
        this.tension -= 30 * dt;
      }
    } else if (reeling) {
      this.distance -= reelRate * dt;
      this.tension += (9 + fight * 7) * dt * m.snapResist;
      this.stamina -= dt * (7 + fight * 3);
    } else {
      this.distance += 0.4 * dt;
      this.tension -= 20 * dt;
      this.stamina -= dt * 1.2;
    }
    this.distance = Math.max(0, this.distance);
    this.tension = Math.max(0, this.tension);

    if (this.tension < 5 && this.mode !== 'surge') {
      this.slackTime += dt;
      if (this.slackTime > 1.4) this.events.push('slack-escape');
    } else {
      this.slackTime = 0;
    }
    if (this.tension >= m.tensionCap) this.events.push('snap');
    if (this.distance <= m.landRange) this.events.push('landed');
    return this.events;
  }
}
