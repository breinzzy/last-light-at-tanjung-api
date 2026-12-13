// Deterministic screenshot states (?shot=cover|bite|draft|debrief&seed=N).
// Each is a real late-game moment of the game's own code: a tide-6 tuna fight,
// a dawn reef bite being read, the between-tide draft and shop, and the dawn
// auction debrief. The maker takes screenshots/ from these; players never see them.

import { SPECIES } from './config.js';
import { recordCatch } from './economy.js';

function fillLog(s, picks) {
  for (const [speciesId, kg] of picks) {
    const sp = SPECIES.find((x) => x.id === speciesId);
    s.spotId = sp.spot;
    recordCatch(s, sp, kg);
  }
}

const COVER_LOG = [
  ['snapper-juv', 1.8], ['clown', 0.3], ['archer', 0.9], ['parrot', 2.4],
  ['mackerel', 3.6], ['trevally', 4.8], ['catfish', 2.9], ['surgeon', 1.2],
  ['grouper', 5.4], ['mahi', 6.8], ['snapper-juv', 2.1], ['barracuda', 5.2],
  ['clown', 0.2], ['mackerel', 4.1], ['lionfish', 1.5], ['eel', 2.2],
  ['trevally', 5.5], ['goby', 0.3], ['parrot', 2.9], ['mackerel', 3.9],
  ['grouper', 6.1], ['catfish', 3.2], ['mahi', 7.4],
];

export function applyShot(s, shot) {
  if (shot === 'cover') {
    s.tide = 6; s.castInTide = 4; // dusk, deep channel
    s.gear = ['squid', 'wire', 'carbon', 'lantern', 'glowjig', 'net', 'knife'];
    fillLog(s, COVER_LOG);
    s.tideEarnings = [168, 214, 196, 262, 284, 96, 0];
    s.spotId = 'deep';
    s.message = 'Emberfin tuna on — reel the calm, give line in the surge!';
    return { mode: 'fight', speciesId: 'tuna', kg: 13.6, distance: 7.4, tension: 74, banner: 'SURGE — GIVE LINE!', bannerKind: 'warn' };
  }
  if (shot === 'bite') {
    s.tide = 3; s.castInTide = 0; // dawn, reef shelf
    s.gear = ['crab', 'spoon', 'float', 'bamboo'];
    fillLog(s, COVER_LOG.slice(0, 9));
    s.tideEarnings = [148, 163, 38, 0, 0, 0, 0];
    s.spotId = 'reef';
    s.message = 'Tap… tap. Hook on the SECOND tap.';
    return { mode: 'bite', speciesId: 'trevally', kg: 4.2, banner: 'TAP — HOOK!', bannerKind: 'good' };
  }
  if (shot === 'draft') {
    s.tide = 4; s.castInTide = 0;
    s.gear = ['shrimp', 'lantern', 'crab', 'bamboo', 'chum'];
    fillLog(s, COVER_LOG.slice(0, 14));
    s.tideEarnings = [186, 214, 211, 0, 0, 0, 0];
    s.coins = 186;
    s.spotId = 'reef';
    s.message = 'Tide 3 done. The dawn market: draft one, buy what the stall can afford.';
    return { mode: 'draft' };
  }
  if (shot === 'debrief') {
    s.tide = 7; s.castInTide = 5;
    s.gear = ['squid', 'wire', 'carbon', 'lantern', 'glowjig', 'net', 'knife', 'drag', 'ice', 'deepjig'];
    fillLog(s, [...COVER_LOG, ['tuna', 13.6], ['oarfish', 9.8], ['sword', 17.5], ['mackerel', 4.4], ['trevally', 5.1]]);
    s.tideEarnings = [118, 164, 142, 205, 188, 231, 264];
    s.earned = 1312; s.coins = 428; s.castsMade = 42; s.missedBites = 3; s.snappedLines = 1;
    s.spotId = 'deep';
    s.message = 'The ferry horn. The auctioneer lifts the first crate.';
    return { mode: 'debrief' };
  }
  return null;
}
