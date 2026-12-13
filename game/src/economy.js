// Economy: what a fish is worth, the catch log, regulars' orders, the between-tide
// draft/shop, gear modifiers and set bonuses, and the dawn auction grade.

import { CAMPAIGN, GEAR, REGULARS, SET_BONUS, gearById, speciesById } from './config.js';
import { currentPhase, logIncident } from './state.js';

export function ownedGear(s) { return s.gear.map(gearById).filter(Boolean); }
export function hasGear(s, id) { return s.gear.includes(id); }

export function activeSets(s) {
  const counts = {};
  for (const g of ownedGear(s)) counts[g.set] = (counts[g.set] || 0) + 1;
  return Object.keys(counts).filter((set) => counts[set] >= 2);
}

// Fold every owned item + set bonus into one modifier bag the fishing code reads.
export function modifiers(s) {
  const m = {
    reel: 1, snapResist: 1, drag: 1, biteSpeed: 1, hookWindow: 1,
    tensionCap: 100, landRange: 2.2, priceMult: 1, nightPrice: 1,
    spotBoost: {}, speciesBoost: {}, seeFish: false, autoTap: false, bell: false,
    edgeHours: false, nightBite: 1, bigTire: 1, reefPrice: 1, missFree: false,
  };
  for (const g of ownedGear(s)) {
    const d = g.mods || {};
    if (d.reel) m.reel *= d.reel;
    if (d.snapResist) m.snapResist *= d.snapResist;
    if (d.drag) m.drag *= d.drag;
    if (d.biteSpeed) m.biteSpeed *= d.biteSpeed;
    if (d.hookWindow) m.hookWindow *= d.hookWindow;
    if (d.tensionCap) m.tensionCap += d.tensionCap;
    if (d.landRange) m.landRange += d.landRange;
    if (d.priceMult) m.priceMult *= d.priceMult;
    if (d.nightPrice) m.nightPrice *= d.nightPrice;
    if (d.nightBite) m.nightBite *= d.nightBite;
    if (d.spotBoost) m.spotBoost[d.spotBoost] = (m.spotBoost[d.spotBoost] || 1) * 1.9;
    if (d.speciesBoost) for (const id of d.speciesBoost) m.speciesBoost[id] = (m.speciesBoost[id] || 1) * 3.2;
    if (d.seeFish) m.seeFish = true;
    if (d.autoTap) m.autoTap = true;
    if (d.bell) m.bell = true;
    if (d.edgeHours) m.edgeHours = true;
  }
  for (const set of activeSets(s)) {
    if (set === 'Lantern') { m.nightPrice *= 1.2; m.hookWindow *= 1.25; }
    if (set === 'Reef') m.reefPrice = 1.25;
    if (set === 'Deep') m.bigTire = 1.25;
    if (set === 'Harbour') m.missFree = true;
  }
  return m;
}

export function fishPrice(s, species, kg) {
  const m = modifiers(s);
  const mid = (species.kg[0] + species.kg[1]) / 2;
  let price = species.price * (0.42 + 0.5 * (kg / mid)) * m.priceMult;
  if (currentPhase(s).id === 'night') price *= m.nightPrice;
  if (species.spot === 'reef') price *= m.reefPrice;
  return Math.max(2, Math.round(price));
}

// Count the catch: log it, sell it at the stall, feed any regular waiting on it.
export function recordCatch(s, species, kg) {
  const price = fishPrice(s, species, kg);
  const entry = {
    speciesId: species.id, name: species.name, kg: Math.round(kg * 10) / 10,
    price, tide: s.tide, phaseId: currentPhase(s).id, spotId: s.spotId,
  };
  s.log.unshift(entry);
  s.catchCount += 1;
  s.coins += price;
  s.earned += price;
  s.tideEarnings[s.tide - 1] += price;
  if (!s.speciesSeen[species.id] || kg > s.speciesSeen[species.id]) s.speciesSeen[species.id] = entry.kg;
  if (!s.bestFish || kg > s.bestFish.kg) s.bestFish = entry;
  logIncident(s, `Landed ${species.name} ${entry.kg} kg — sold ${price}c at the stall.`);

  const orderNotes = [];
  for (const order of s.orders) {
    const reg = REGULARS.find((r) => r.id === order.id);
    if (order.done || order.failed || reg.wants !== species.id) continue;
    order.filled += 1;
    if (order.filled >= reg.count) {
      order.done = true;
      s.coins += reg.reward;
      s.earned += reg.reward;
      s.tideEarnings[s.tide - 1] += reg.reward;
      orderNotes.push(`${reg.name} order complete +${reg.reward}c`);
      logIncident(s, `${reg.name}'s order filled (+${reg.reward}c). ${reg.thanks}`);
    } else {
      orderNotes.push(`${reg.name} ${order.filled}/${reg.count} ${species.name}`);
    }
  }
  return { entry, price, orderNotes };
}

export function expireOrders(s) {
  for (const order of s.orders) {
    const reg = REGULARS.find((r) => r.id === order.id);
    if (!order.done && !order.failed && s.tide > reg.byTide) {
      order.failed = true;
      logIncident(s, `${reg.name}'s order lapsed (${order.filled}/${reg.count}).`);
    }
  }
}

// Pick-1-of-3 draft between tides: three unowned items, rarer sets weighted up
// when the player is one piece from completing them.
export function draftChoices(s) {
  const pool = GEAR.filter((g) => !s.gear.includes(g.id));
  const counts = {};
  for (const g of ownedGear(s)) counts[g.set] = (counts[g.set] || 0) + 1;
  const scored = pool.map((g) => ({
    g, score: s.rng() + (counts[g.set] === 1 ? 0.55 : 0) + (g.price > 45 ? 0.12 : 0),
  })).sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map((x) => x.g);
}

export function buyGear(s, gearId) {
  const g = gearById(gearId);
  if (!g || s.gear.includes(gearId) || s.coins < g.price) return false;
  s.coins -= g.price;
  s.gear.push(gearId);
  logIncident(s, `Bought ${g.name} for ${g.price}c (${g.desc}).`);
  return true;
}

export function takeDraft(s, gearId) {
  if (s.gear.includes(gearId)) return false;
  s.gear.push(gearId);
  const g = gearById(gearId);
  logIncident(s, `Drafted ${g.name} (${g.set} set — ${g.desc}).`);
  return true;
}

export function shopStock(s) {
  return GEAR.filter((g) => !s.gear.includes(g.id))
    .sort((a, b) => a.price - b.price).slice(0, 6);
}

// The dawn auction grade: quota first, then species breadth, then regulars kept.
export function auctionGrade(s) {
  const speciesCount = Object.keys(s.speciesSeen).length;
  const ordersDone = s.orders.filter((o) => o.done).length;
  const score = s.earned + speciesCount * 18 + ordersDone * 45;
  let grade = 'D';
  if (score >= 1850) grade = 'S';
  else if (score >= 1550) grade = 'A';
  else if (score >= 1250) grade = 'B';
  else if (score >= 900) grade = 'C';
  return {
    grade, score, speciesCount, ordersDone,
    quotaMet: s.earned >= CAMPAIGN.festivalQuotaCoins,
    verdict: s.earned >= CAMPAIGN.festivalQuotaCoins
      ? 'The festival order is filled. Laras keeps the stall corner — and the ferry waits for her now.'
      : 'The festival order fell short. The stall corner goes to Joko this year; the bay keeps its secrets.',
  };
}

export { SET_BONUS, speciesById };
