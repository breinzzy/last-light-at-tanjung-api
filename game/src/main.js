// LAST LIGHT AT TANJUNG API — main loop and state machine.
// Aim (pick spot, charge cast) -> cast flight -> wait (read the water) ->
// bite (read the bobber) -> fight (reel the calm, give line in the surge) ->
// landed (counted, logged, sold) -> draft/shop between tides -> dawn auction.

import { CAMPAIGN, REGULARS, gearById, speciesById, spotById } from './config.js';
import { castsLeft, currentPhase, logIncident, newCampaign, quotaPct, spendCast } from './state.js';
import { auctionGrade, buyGear, draftChoices, expireOrders, modifiers, recordCatch, shopStock, takeDraft } from './economy.js';
import { FightSim, biteDelay, bitePlan, pickSpecies, rollWeight } from './fishing.js';
import { World } from './world3d.js';
import { HarbourAudio } from './audio.js';
import { esc, hideBanner, hideOverlay, renderBottom, renderLog, renderRight, renderTop, showBanner, showOverlay } from './hud.js';
import { applyShot } from './shots.js';

const THREE = window.THREE;
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261213;
const shotName = params.get('shot');

let s = newCampaign(seed);
const world = new World(THREE, document.getElementById('game'));
const audio = new HarbourAudio();

const SPOT_X = { mangrove: -10, reef: -1, deep: 6 };
let view = { power: 0, tension: 0, distance: null, bend: 0, lean: 0, lineSag: 0.8 };
let play = null; // per-cast working state
let reeling = false;
let chargeDir = 1;
let hudTimer = 0;
let bannerTimer = 0;
let reelClickTimer = 0;
let draftState = null;

function banner(text, kind = '', seconds = 1.5) {
  showBanner(text, kind);
  bannerTimer = seconds;
}

function refreshHud() {
  renderTop(s);
  renderLog(s);
  renderRight(s, (spotId) => {
    if (s.phase !== 'aim') return;
    s.spotId = spotId;
    const spot = spotById(spotId);
    s.message = `${spot.name}: ${spot.blurb}`;
    refreshHud();
  });
  renderBottom(s, view);
  document.getElementById('status').textContent =
    `Tide ${s.tide} of 7, ${currentPhase(s).name}. ${s.catchCount} fish counted, ${s.earned} of ${CAMPAIGN.festivalQuotaCoins} coins. ${s.message}`;
}

function setPhaseVisual() {
  world.setPhase(currentPhase(s));
}

function startAim(message) {
  s.phase = 'aim';
  play = null;
  reeling = false;
  view = { power: 0, tension: 0, distance: null, bend: 0, lean: 0, lineSag: 0.8,
    rodTip: new THREE.Vector3(0.1, 6.9, 4.2), cameraShift: SPOT_X[s.spotId] * 0.06 };
  world.setHeroFish(null);
  if (message) s.message = message;
  setPhaseVisual();
  refreshHud();
}

function beginCharge() {
  s.phase = 'charging';
  view.power = 0;
  chargeDir = 1;
  s.message = 'Charging… release to cast. Farther casts reach bigger water.';
}

function releaseCast() {
  const spot = spotById(s.spotId);
  const dist = spot.castRange[0] + view.power * (spot.castRange[1] - spot.castRange[0]);
  const targetX = SPOT_X[s.spotId] + (s.rng() - 0.5) * 4;
  const target = new THREE.Vector3(targetX, 0.12, 7 - dist * 0.82);
  s.phase = 'cast';
  play = { t: 0, from: world.rodTipPos ? world.rodTipPos.clone() : new THREE.Vector3(2.4, 6.6, 4.4),
    target, dist };
  audio.cast();
  s.message = `Cast ${Math.round(dist)} m into the ${spot.name}…`;
}

function landLure() {
  s.phase = 'wait';
  const species = pickSpecies(s);
  play.species = species;
  play.kg = rollWeight(s, species);
  play.waitFor = biteDelay(s);
  play.t = 0;
  play.rippleTimer = 0;
  world.splash(play.target, 26, 0.8);
  world.ripple(play.target, 1.2);
  audio.plip();
  const m = modifiers(s);
  s.message = m.seeFish
    ? `Something is circling — ${species.name} shape, ${species.bite} bite. Get ready.`
    : 'Bobber down. Watch it — nibble, tap-tap, or the slow pull?';
  refreshHud();
}

function startBite() {
  s.phase = 'bite';
  play.plan = bitePlan(s, play.species);
  play.t = 0;
  play.firedEvents = new Set();
  play.bellRung = false;
  s.message = play.plan.read;
  refreshHud();
}

function hookAttempt() {
  if (s.phase !== 'bite' || !play) return;
  const plan = play.plan;
  if (play.t >= plan.hookFrom && play.t <= plan.hookUntil) {
    startFight();
  } else if (play.t < plan.hookFrom) {
    // Hooked on the tease: the fish spooks or tears free. The cast is spent.
    s.missedBites += 1;
    audio.snap();
    world.splash(play.target, 34, 1);
    banner('TOO EARLY!', 'bad', 1.3);
    logIncident(s, `Hooked on the tease — the ${play.species.name} tore free.`);
    finishCast(`Too early — that was the tease. ${play.species.name} gone. Read the bobber.`);
  }
}

function startFight() {
  s.phase = 'fight';
  play.fight = new FightSim(s, play.species, play.kg, play.dist);
  play.leapT = -1;
  const len = 0.9 + Math.min(2.6, play.kg * 0.16);
  world.setHeroFish(play.species, len);
  play.fishLen = len;
  audio.hook();
  audio.splash(true);
  world.splash(play.target, 60, 1.4);
  banner('HOOKED!', 'good', 1.1);
  s.message = `${play.species.name}, ${play.kg} kg — hold to reel, let go when it surges!`;
  refreshHud();
}

function fishPosition() {
  const f = play.fight;
  const z = 6.5 - f.distance * 0.82;
  const x = play.target.x + Math.sin(world.time * 1.3) * Math.min(2.4, f.distance * 0.09);
  let y = 0.38 + Math.abs(Math.sin(world.time * 3.1)) * 0.22;
  let pitch = Math.sin(world.time * 3.1) * 0.35;
  if (play.leapT >= 0) {
    const u = play.leapT;
    y = 0.2 + Math.sin(u * Math.PI) * 2.6;
    pitch = Math.cos(u * Math.PI) * 0.95;
  }
  return { pos: new THREE.Vector3(x, y, z), pitch };
}

function landFish() {
  const { entry, price, orderNotes } = recordCatch(s, play.species, play.kg);
  s.phase = 'landed';
  play.landedEntry = entry;
  audio.splash(true);
  audio.catchChime(price >= 80);
  if (orderNotes.length) audio.coin();
  banner(`${play.species.name.toUpperCase()} ${entry.kg} KG`, 'good', 1.8);
  s.message = `Counted: catch #${s.catchCount}. Sold at the stall for ${price}c.`;
  showOverlay(
    '<div class="card catchCard">' +
    `<div class="sub">CATCH #${s.catchCount} · TIDE ${s.tide} ${currentPhase(s).name.toUpperCase()} · ${esc(spotById(s.spotId).name.toUpperCase())}</div>` +
    `<div class="species">${esc(play.species.name)}</div>` +
    `<div class="kg">${entry.kg} kg · ${esc(play.species.bite)} bite, read right</div>` +
    `<div class="sold">Sold at Laras's stall: +${price} coins · festival order ${s.earned}/${CAMPAIGN.festivalQuotaCoins}c (${quotaPct(s)}%)</div>` +
    (orderNotes.length ? `<div class="dialog">${orderNotes.map(esc).join('<br>')}</div>` : '') +
    '<button class="bigBtn" id="continueBtn">Back to the water</button></div>');
  document.getElementById('continueBtn').addEventListener('click', () => { hideOverlay(); finishCast(); });
  refreshHud();
}

function finishCast(message) {
  const next = spendCast(s);
  expireOrders(s);
  if (next === 'draft') return showDraft();
  if (next === 'debrief') return showDebrief();
  startAim(message || `Tide ${s.tide}, ${currentPhase(s).name}. ${castsLeft(s)} casts left — pick your water.`);
}

function regularDialog() {
  const open = s.orders.find((o) => !o.done && !o.failed);
  if (!open) return '“Every regular fed. The harbour owes you, Laras.” — Bu Sari';
  const reg = REGULARS.find((r) => r.id === open.id);
  return `${reg.ask} — ${reg.name}, ${reg.role} (${open.filled}/${reg.count} by tide ${reg.byTide}, ${reg.reward}c)`;
}

function showDraft() {
  s.phase = 'draft';
  play = null;
  world.setHeroFish(null);
  view = { power: 0, tension: 0, distance: null, bend: 0.1, lean: 0, lineSag: 0.8,
    rodTip: new THREE.Vector3(0.1, 6.9, 4.2), cameraShift: 0 };
  setPhaseVisual();
  draftState = { choices: draftChoices(s), picked: null };
  renderDraft();
  refreshHud();
}

function renderDraft() {
  const cards = draftState.choices.map((g) =>
    `<button class="draftCard ${draftState.picked === g.id ? 'picked' : ''}" data-draft="${g.id}">` +
    `<div class="kind">${esc(g.kind)} · draft free</div><div class="name">${esc(g.name)}</div>` +
    `<div class="desc">${esc(g.desc)}</div><div class="set">${esc(g.set)} set · worth ${g.price}c</div></button>`).join('');
  const shop = shopStock(s).map((g) =>
    `<button class="shopItem" data-buy="${g.id}" ${s.coins < g.price ? 'disabled' : ''}>` +
    `<b>${esc(g.name)} <span class="price">${g.price}c</span></b>${esc(g.desc)} · ${esc(g.set)} set</button>`).join('');
  showOverlay(
    '<div class="card">' +
    `<h1>DAWN MARKET — TIDE ${s.tide} OF 7</h1>` +
    `<div class="sub">Yesterday's catch sold. Festival order ${s.earned}/${CAMPAIGN.festivalQuotaCoins}c · purse ${s.coins}c · ${s.catchCount} fish counted · species ${Object.keys(s.speciesSeen).length}/24</div>` +
    `<div class="dialog">${esc(regularDialog())}</div>` +
    '<h2>DRAFT ONE — PICK 1 OF 3 (SETS OF TWO SWITCH A BONUS ON)</h2>' +
    `<div class="draftRow">${cards}</div>` +
    '<h2>STALL SHOP — SPEND COINS, KEEP THE CHANGE</h2>' +
    `<div class="shopGrid">${shop}</div>` +
    `<button class="bigBtn" id="draftGo" ${draftState.picked ? '' : 'disabled'}>Fish tide ${s.tide}</button></div>`);
  document.querySelectorAll('[data-draft]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (draftState.picked) return;
      draftState.picked = btn.dataset.draft;
      takeDraft(s, btn.dataset.draft);
      audio.ensure(); audio.draftPick();
      renderDraft(); refreshHud();
    });
  });
  document.querySelectorAll('[data-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.ensure();
      if (buyGear(s, btn.dataset.buy)) { audio.coin(); renderDraft(); refreshHud(); }
    });
  });
  document.getElementById('draftGo').addEventListener('click', () => {
    hideOverlay();
    draftState = null;
    startAim(`Tide ${s.tide}, dawn. The ferry is one tide closer.`);
  });
}

function showDebrief() {
  s.phase = 'debrief';
  play = null;
  world.setHeroFish(null);
  view = { power: 0, tension: 0, distance: null, bend: 0.1, lean: 0, lineSag: 0.8,
    rodTip: new THREE.Vector3(0.1, 6.9, 4.2), cameraShift: 0 };
  world.setPhase({ id: 'dawn', sky: [0x2b4a73, 0xf2a65a], sun: 0xffd9a0, fog: 0x8fb4c7, water: 0x1d6f7a });
  const g = auctionGrade(s);
  const maxTide = Math.max(...s.tideEarnings, 1);
  const chart = s.tideEarnings.map((v, i) =>
    `<div class="tideCol"><div>${v}c</div><div class="col" style="height:${Math.max(4, (v / maxTide) * 78)}px"></div>Tide ${i + 1}</div>`).join('');
  const incidents = s.incidents.slice(-7).map((t) => `<div>${esc(t)}</div>`).join('');
  showOverlay(
    '<div class="card">' +
    '<h1>THE DAWN AUCTION</h1>' +
    `<div class="sub">Seven tides fished. The festival ferry sounds its horn over Tanjung Api.</div>` +
    `<div class="dialog">${esc(g.verdict)}</div>` +
    '<div class="gradeRow">' +
    `<div class="grade">${g.grade}</div>` +
    '<div class="statGrid">' +
    `<div>Festival order <b>${s.earned}/${CAMPAIGN.festivalQuotaCoins}c ${g.quotaMet ? '✓' : ''}</b></div>` +
    `<div>Fish counted <b>${s.catchCount}</b></div>` +
    `<div>Species logged <b>${g.speciesCount}/24</b></div>` +
    `<div>Regulars fed <b>${g.ordersDone}/6</b></div>` +
    `<div>Best fish <b>${s.bestFish ? `${esc(s.bestFish.name)} ${s.bestFish.kg} kg` : '—'}</b></div>` +
    `<div>Gear owned <b>${s.gear.length}/30</b></div>` +
    `<div>Missed bites <b>${s.missedBites}</b></div>` +
    `<div>Snapped lines <b>${s.snappedLines}</b></div>` +
    '</div></div>' +
    '<h2>WHAT EACH TIDE WAS WORTH</h2>' +
    `<div class="tideChart">${chart}</div>` +
    '<h2>HARBOUR RECORDER</h2>' +
    `<div class="incidentLog">${incidents}<div>Seed ${s.seed} · casts ${s.castsMade}/42 · purse ${s.coins}c</div></div>` +
    '<button class="bigBtn" id="againBtn">Fish another seven tides</button></div>');
  document.getElementById('againBtn').addEventListener('click', () => {
    hideOverlay();
    s = newCampaign(seed + Math.floor(Math.random() * 100000));
    startAim('A new week of tides. The stall corner is yours to lose.');
  });
  refreshHud();
}

function press() {
  audio.ensure();
  if (s.phase === 'aim') beginCharge();
  else if (s.phase === 'bite') hookAttempt();
  else if (s.phase === 'fight') reeling = true;
  else if (s.phase === 'landed') { hideOverlay(); finishCast(); }
}

function release() {
  if (s.phase === 'charging') releaseCast();
  else if (s.phase === 'fight') reeling = false;
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); press(); }
  if (s.phase === 'aim' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
    const ids = ['mangrove', 'reef', 'deep'];
    s.spotId = ids[Number(e.code.slice(-1)) - 1];
    s.message = `${spotById(s.spotId).name}: ${spotById(s.spotId).blurb}`;
    refreshHud();
  }
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space') release(); });
const canvas = document.getElementById('game');
canvas.addEventListener('pointerdown', press);
window.addEventListener('pointerup', release);
window.addEventListener('resize', () => world.resize());

function step(dt, render = true) {
  if (shotName && (s.phase === 'fight' || s.phase === 'bite')) {
    // Screenshot states: the harbour animates, the moment does not pass.
    if (s.phase === 'fight') {
      play.leapT = (play.leapT + dt / 1.7) % 1;
      const { pos, pitch } = fishPosition();
      view.fishPos = pos; view.fishPitch = pitch; view.fishYaw = 0.18; view.fishEffort = 1.9;
      view.lineTarget = pos.clone().add(new THREE.Vector3(0.4, 0.15, 0));
      view.lineSag = 0.06; view.tension = play.fight.tension; view.distance = play.fight.distance;
      view.bend = 0.87; view.lean = -0.08;
      view.rodTip = new THREE.Vector3(0.7, 5.4, 4.4);
      view.cameraShift = 0;
      if (Math.random() < dt * 3) world.splash(pos, 14, 0.9);
    } else {
      view.bobberPos = play.target;
      view.bobberDip = 0.3 + Math.sin(world.time * 3.2) * 0.14;
      view.lineTarget = play.target; view.lineSag = 0.5; view.bend = 0.28;
      view.shadowsAround = play.target; view.shadowRadius = 0.85; view.shadowSpeed = 1.6;
      view.rodTip = new THREE.Vector3(0.1, 6.9, 4.2);
    }
    hudTimer -= dt;
    if (hudTimer <= 0) { hudTimer = 0.12; renderBottom(s, view); }
    if (render) world.update(dt, view);
    return;
  }
  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0 && !shotName) hideBanner();
  }
  hudTimer -= dt;
  if (hudTimer <= 0) { hudTimer = 0.12; renderBottom(s, view); }

  if (s.phase === 'charging') {
    view.power += chargeDir * dt * 0.95;
    if (view.power >= 1) { view.power = 1; chargeDir = -1; }
    if (view.power <= 0) { view.power = 0; chargeDir = 1; }
    view.bend = view.power * 0.45;
    view.rodTip = new THREE.Vector3(0.1 + view.power * 1.8, 6.9 - view.power * 1.2, 4.4);
    view.lineTarget = null;
  } else if (s.phase === 'cast' && play) {
    play.t += dt / 0.95;
    const u = Math.min(1, play.t);
    const pos = play.from.clone().lerp(play.target, u);
    pos.y += Math.sin(u * Math.PI) * 4.6;
    view.bobberPos = pos;
    view.lineTarget = pos;
    view.lineSag = 0.25;
    view.bend = 0.5 * (1 - u);
    view.rodTip = new THREE.Vector3(1.6 - u * 1.4, 5.8 + u * 1.1, 4.4);
    if (u >= 1) landLure();
  } else if (s.phase === 'wait' && play) {
    play.t += dt;
    play.rippleTimer -= dt;
    if (play.rippleTimer <= 0) { play.rippleTimer = 1.6; world.ripple(play.target, 0.8); }
    view.bobberPos = play.target;
    view.bobberDip = Math.max(0, Math.sin(world.time * 1.4)) * 0.05;
    view.lineTarget = play.target;
    view.lineSag = 0.9;
    view.bend = 0.06;
    view.shadowsAround = play.target;
    view.shadowRadius = Math.max(0.45, 1.15 - play.t / play.waitFor);
    view.shadowSpeed = 1 + play.t / play.waitFor;
    if (play.t >= play.waitFor) startBite();
  } else if (s.phase === 'bite' && play) {
    play.t += dt;
    const plan = play.plan;
    const m = modifiers(s);
    if (m.bell && !play.bellRung && play.t >= plan.hookFrom - 0.45) {
      play.bellRung = true;
      audio.bell();
    }
    let dip = 0.04;
    plan.events.forEach((ev, i) => {
      const age = play.t - ev.at;
      if (age >= 0 && age < 0.55) dip = Math.max(dip, ev.dip * Math.sin((age / 0.55) * Math.PI));
      if (age >= 0 && !play.firedEvents.has(i)) {
        play.firedEvents.add(i);
        world.ripple(play.target, 0.7 + ev.dip);
        if (ev.dip > 0.4) { audio.plip(); banner(ev.label, 'good', 0.8); }
        else audio.nibble();
      }
    });
    if (m.autoTap && plan.kind === 'tap' && play.t >= plan.hookFrom) { startFight(); }
    else if (play.t > plan.hookUntil) {
      s.missedBites += 1;
      banner('IT LET GO…', 'bad', 1.2);
      logIncident(s, `The ${play.species.name} let go — hook window missed.`);
      finishCast(`Too slow. The ${play.species.name} let go. Watch for the ${plan.kind === 'pull' ? 'full pull' : plan.kind === 'tap' ? 'second tap' : 'dip'}.`);
      return;
    }
    view.bobberPos = play.target;
    view.bobberDip = dip;
    view.lineTarget = play.target;
    view.lineSag = 0.55;
    view.bend = 0.12 + dip * 0.35;
    view.shadowsAround = play.target;
    view.shadowRadius = 0.42;
    view.shadowSpeed = 2.2;
  } else if (s.phase === 'fight' && play) {
    const events = play.fight.update(s, dt, reeling);
    if (play.leapT >= 0) {
      play.leapT += dt / 0.85;
      if (play.leapT >= 1) {
        play.leapT = -1;
        const { pos } = fishPosition();
        world.splash(pos, 55, 1.3);
        audio.splash();
      }
    }
    for (const ev of events) {
      if (ev === 'telegraph') { banner('SURGE INCOMING…', 'warn', 0.7); s.message = 'Rod loading — it is about to run. Let go!'; }
      if (ev === 'surge') { banner('SURGE — GIVE LINE!', 'warn', 1.0); audio.surge(); }
      if (ev === 'calm') { s.message = play.fight.tired ? 'It is tired — reel it home!' : 'Calm water. Reel!'; }
      if (ev === 'leap') { play.leapT = 0; const { pos } = fishPosition(); world.splash(pos, 45, 1.2); }
      if (ev === 'snap') {
        s.snappedLines += 1;
        audio.snap();
        banner('LINE SNAPPED!', 'bad', 1.4);
        logIncident(s, `Line snapped on a ${play.species.name} at ${play.fight.distance.toFixed(0)} m.`);
        finishCast(`Snapped! Reel the calm, give line in the surge — the ${play.species.name} keeps the lure.`);
        return;
      }
      if (ev === 'slack-escape') {
        banner('SHAKEN FREE!', 'bad', 1.4);
        logIncident(s, `Slack line — the ${play.species.name} shook the hook free.`);
        finishCast(`Slack line shakes free. Keep some tension on the ${play.species.name}.`);
        return;
      }
      if (ev === 'landed') { landFish(); return; }
    }
    if (reeling) {
      reelClickTimer -= dt;
      if (reelClickTimer <= 0) { reelClickTimer = 0.09; audio.reelClick(); }
    }
    const { pos, pitch } = fishPosition();
    view.fishPos = pos;
    view.fishPitch = pitch;
    view.fishYaw = Math.sin(world.time * 1.3) * 0.5 + 0.4;
    view.fishEffort = play.fight.mode === 'surge' ? 1.9 : 1.1;
    view.lineTarget = pos.clone().add(new THREE.Vector3(0.4, 0.15, 0));
    view.lineSag = 0.06;
    view.bobberPos = null;
    view.shadowsAround = null;
    view.tension = play.fight.tension;
    view.distance = play.fight.distance;
    view.bend = Math.min(1, play.fight.tension / 85);
    view.lean = -view.bend * 0.09;
    view.rodTip = new THREE.Vector3(0.1 + view.bend * 0.7, 6.9 - view.bend * 1.7, 4.4);
    view.cameraShift = pos.x * 0.1;
    if (Math.random() < dt * 2.2) world.splash(pos, 12, 0.8);
  } else if (s.phase === 'landed' && play) {
    // The catch held up beside Laras, dripping, while the card counts it.
    const pos = new THREE.Vector3(4.1, 3.1 + Math.sin(world.time * 2.2) * 0.12, 7.6);
    view.fishPos = pos;
    view.fishPitch = -0.5 + Math.sin(world.time * 5) * 0.18;
    view.fishYaw = 0.9;
    view.fishEffort = 1.6;
    view.lineTarget = pos;
    view.lineSag = 0.15;
    view.bend = 0.3;
    view.tension = 18;
  } else {
    view.shadowsAround = null;
    if (s.phase === 'aim') {
      view.bobberPos = null;
      view.lineTarget = null;
      view.fishPos = null;
      view.bend = 0.05 + Math.sin(world.time * 1.6) * 0.02;
      view.rodTip = new THREE.Vector3(0.1, 6.9 + Math.sin(world.time * 1.6) * 0.08, 4.4);
      view.cameraShift = SPOT_X[s.spotId] * 0.06;
    }
  }
  if (render) world.update(dt, view);
}

// Deterministic test hooks (develop-web-game skill): read state without pixels,
// and step the simulation without wall-clock rAF.
window.render_game_to_text = () => JSON.stringify({
  title: CAMPAIGN.title,
  phase: s.phase,
  tide: s.tide,
  light: currentPhase(s).name,
  spot: s.spotId,
  coins: s.coins,
  earned: s.earned,
  quota: CAMPAIGN.festivalQuotaCoins,
  catchCount: s.catchCount,
  species: Object.keys(s.speciesSeen).length,
  gear: s.gear,
  orders: s.orders.map((o) => `${o.id}:${o.done ? 'done' : o.failed ? 'failed' : o.filled}`),
  castsLeft: castsLeft(s),
  fight: play && play.fight ? {
    species: play.species.name, kg: play.kg,
    distance: Math.round(play.fight.distance * 10) / 10,
    tension: Math.round(play.fight.tension), mode: play.fight.mode,
  } : null,
  message: s.message,
  coords: 'x right, z toward camera, y up; pier at z 7..16, water z<7',
});
window.advanceTime = (ms) => {
  const steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < steps; i++) step(1 / 60, false);
  world.update(ms / 1000, view);
};

// Boot: either a screenshot state or a fresh campaign.
const shot = shotName ? applyShot(s, shotName) : null;
if (shot) {
  world.setPhase(currentPhase(s), true);
  if (shot.mode === 'fight') {
    const species = speciesById(shot.speciesId);
    s.phase = 'fight';
    play = { species, kg: shot.kg, dist: shot.distance, target: new THREE.Vector3(0.2, 0.12, 0.5), leapT: 0.42 };
    play.fight = new FightSim(s, species, shot.kg, shot.distance);
    play.fight.tension = shot.tension;
    play.fight.mode = 'surge';
    world.setHeroFish(species, 5.15);
    reeling = false;
    view.tension = shot.tension;
    view.distance = shot.distance;
    view.bend = 0.87;
    banner(shot.banner, shot.bannerKind, 99);
  } else if (shot.mode === 'bite') {
    const species = speciesById(shot.speciesId);
    s.phase = 'bite';
    play = { species, kg: shot.kg, dist: 14, target: new THREE.Vector3(-0.6, 0.3, -4.6) };
    play.plan = bitePlan(s, species);
    play.t = 0.9;
    play.firedEvents = new Set([0, 1]);
    play.bellRung = true;
    banner(shot.banner, shot.bannerKind, 99);
  } else if (shot.mode === 'draft') {
    showDraft();
  } else if (shot.mode === 'debrief') {
    showDebrief();
  }
  refreshHud();
} else {
  startAim('Tide 1, dawn. Laras, the stall, seven tides of light. Pick a spot and cast.');
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
