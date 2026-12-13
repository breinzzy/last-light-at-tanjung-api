// HUD: edge panels only, so the water stays clear in the middle of the frame.
// Left = catch log + what the day was worth. Right = spot, light, gear, orders.
// Top = tide, clock, coins, catch count, festival quota. Bottom = rules + meters.

import { CAMPAIGN, PHASES, REGULARS, SPOTS, SPECIES, gearById, speciesById, spotById } from './config.js';
import { castsLeft, currentPhase, quotaPct } from './state.js';
import { activeSets, modifiers } from './economy.js';
import { SET_BONUS } from './config.js';

const el = (id) => document.getElementById(id);
export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function renderTop(s) {
  const phase = currentPhase(s);
  el('topbar').innerHTML =
    '<div class="brand"><div class="title">LAST LIGHT AT TANJUNG API</div>' +
    '<div class="spec">7 tides · 18 species · 6 regulars · 24 lures &amp; gear · 1 dawn auction</div></div>' +
    '<div class="topStats">' +
    `<span class="stat big">TIDE ${s.tide}/7</span>` +
    `<span class="stat">${phase.name} ${phase.clock}</span>` +
    `<span class="stat">${castsLeft(s)} casts left</span>` +
    `<span class="stat gold">${s.coins} coins</span>` +
    `<span class="stat">Catch <b>${s.catchCount}</b></span>` +
    `<span class="stat quota">Festival order <b>${s.earned}/${CAMPAIGN.festivalQuotaCoins}c</b>` +
    `<span class="quotaBar"><span style="width:${quotaPct(s)}%"></span></span></span>` +
    '</div>';
}

export function renderLog(s) {
  const seen = Object.keys(s.speciesSeen).length;
  const recent = s.log.slice(0, 7).map((e) =>
    `<div class="logRow"><span>${esc(e.name)}</span><span>${e.kg} kg · <b>${e.price}c</b></span></div>`).join('');
  const checklist = SPECIES.map((sp) => {
    const got = s.speciesSeen[sp.id];
    return `<span class="chip ${got ? 'got' : ''}" title="${esc(sp.name)}">${got ? '✓' : '·'} ${esc(sp.name.split(' ').pop())}</span>`;
  }).join('');
  const dayWorth = s.tideEarnings[s.tide - 1];
  el('logPanel').innerHTML =
    `<h2>CATCH LOG <span class="h2sub">${s.catchCount} counted</span></h2>` +
    (recent || '<div class="dim">Nothing landed yet. The stall is empty, the ferry is coming.</div>') +
    `<div class="dayWorth">This tide so far <b>${dayWorth}c</b> · all tides <b>${s.earned}c</b></div>` +
    `<h3>SPECIES ${seen}/18</h3><div class="chips">${checklist}</div>` +
    (s.bestFish ? `<div class="best">Best: ${esc(s.bestFish.name)} ${s.bestFish.kg} kg (${s.bestFish.price}c)</div>` : '');
}

export function renderRight(s, onSpot) {
  const phase = currentPhase(s);
  const spot = spotById(s.spotId);
  const spots = SPOTS.map((sp, i) =>
    `<button class="spotBtn ${sp.id === s.spotId ? 'active' : ''}" data-spot="${sp.id}">` +
    `<b>${i + 1} ${esc(sp.name.replace(' Mouth', '').replace(' Shelf', '').replace(' Channel', ''))}</b><span>${sp.depth}</span></button>`).join('');
  const clock = PHASES.map((p, i) =>
    `<span class="phaseDot ${i === s.castInTide ? 'now' : i < s.castInTide ? 'done' : ''}">${p.name}</span>`).join('');
  const gear = s.gear.length
    ? s.gear.map((id) => { const g = gearById(id); return `<span class="gearChip" title="${esc(g.desc)}">${esc(g.name)}</span>`; }).join('')
    : '<span class="dim">bare hands and a borrowed rod</span>';
  const sets = activeSets(s).map((set) => `<div class="setBonus">${esc(SET_BONUS[set])}</div>`).join('');
  const orders = s.orders.map((o) => {
    const reg = REGULARS.find((r) => r.id === o.id);
    const sp = speciesById(reg.wants);
    const cls = o.done ? 'done' : o.failed ? 'failed' : '';
    const mark = o.done ? '✓' : o.failed ? '✗' : `${o.filled}/${reg.count}`;
    return `<div class="order ${cls}"><b>${esc(reg.name)}</b> <span class="orderWant">${mark} ${esc(sp.name)} · tide ${reg.byTide} · ${reg.reward}c</span></div>`;
  }).join('');
  el('rightPanel').innerHTML =
    `<h2>SPOT &amp; LIGHT</h2><div class="spots">${spots}</div>` +
    `<div class="spotBlurb">${esc(spot.blurb)}</div>` +
    `<div class="clock">${clock}</div>` +
    `<div class="phaseNote">${phase.name} ${phase.clock} — species keep hours.</div>` +
    `<h3>GEAR ${s.gear.length}/24</h3><div class="gearChips">${gear}</div>${sets}` +
    `<h3>REGULARS' ORDERS</h3>${orders}`;
  el('rightPanel').querySelectorAll('[data-spot]').forEach((btn) => {
    btn.addEventListener('click', () => onSpot(btn.dataset.spot));
  });
}

export function renderBottom(s, view) {
  const m = modifiers(s);
  const tensionPct = Math.min(100, ((view.tension || 0) / m.tensionCap) * 100);
  const powerPct = Math.round((view.power || 0) * 100);
  const dist = view.distance != null ? `${Math.max(0, view.distance).toFixed(1)} m` : '—';
  el('bottomBar').innerHTML =
    '<div class="rules"><b>How to fish:</b> 1/2/3 spot · hold <b>SPACE</b>/mouse to charge, release to cast · ' +
    'read the bobber — nibble: hook at once, tap: hook on the 2nd, pull: wait for the pull · ' +
    'hold to reel in the calm, <b>let go in the surge</b> or the line snaps · slack line shakes free</div>' +
    '<div class="meters">' +
    `<div class="meter"><label>CAST POWER</label><div class="bar"><span class="powerFill" style="width:${powerPct}%"></span></div><b>${powerPct}%</b></div>` +
    `<div class="meter"><label>LINE TENSION</label><div class="bar"><span class="tensionFill ${tensionPct > 75 ? 'danger' : ''}" style="width:${tensionPct}%"></span></div><b>${Math.round(view.tension || 0)}/${m.tensionCap}</b></div>` +
    `<div class="meter small"><label>FISH</label><b class="fishDist">${dist}</b></div>` +
    `<div class="message">${esc(s.message)}</div>` +
    '</div>';
}

export function showBanner(text, kind = '') {
  const b = el('banner');
  b.textContent = text;
  b.className = 'show ' + kind;
}

export function hideBanner() {
  el('banner').className = '';
}

export function showOverlay(html) {
  const o = el('overlay');
  o.innerHTML = html;
  o.className = 'show';
}

export function hideOverlay() {
  const o = el('overlay');
  o.className = '';
  o.innerHTML = '';
}
