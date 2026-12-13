// The state of a fishing day and the ledger that gives the game its name:
// coins, catch log, gear, clock. Simulation of casts and fights lives in
// cast-and-fight.js; this module owns the bookkeeping both sides share.

import { makeRng, clamp } from './seeded-random.js';
import {
  DAY_START, DAY_END, SPOTS, LURES, ROD_TIERS, LINE_TIERS,
  THERMOS_PRICE, THERMOS_MINUTES, NET_PRICE, phaseAt,
} from './species-and-spots.js';

export function createLake(seed) {
  const lake = {
    seed,
    rng: makeRng(seed),
    mode: 'title', // title | aim | charge | fly | wait | bite | fight | landed | summary
    overlay: null, // null | 'shop' | 'help'
    showLog: true,
    paused: false,
    time: 0, // animation clock, seconds
    day: 1,
    minutes: DAY_START,
    dayEnd: DAY_END,
    coins: 25,
    totalEarned: 0,
    spotIndex: 1, // start on the Lily Pads
    lureId: 'worm',
    ownedLures: new Set(['worm']),
    rodTier: 0,
    lineTier: 0,
    hasNet: false,
    log: [], // {speciesId, name, kg, cm, coins, phase, day, spot}
    dayLogStart: 0,
    bestKg: 0,
    message: '',
    messageUntil: 0,
    fish: [], // ambient + interested fish, see fish-behaviour.js
    particles: [],
    ripples: [],
    bubbles: [],
    cast: null, // active cast/fight record, see cast-and-fight.js
    landed: null, // last landed catch card
    summary: null,
    wind: 0, // -1..1, drifts the cast
    windTimer: 0,
    shot: null, // staged screenshot scene name, freezes the simulation
    stats: { casts: 0, hooked: 0, landed: 0, escaped: 0, snapped: 0 },
  };
  return lake;
}

export const spot = (lake) => SPOTS[lake.spotIndex];
export const lure = (lake) => LURES.find((l) => l.id === lake.lureId);
export const rod = (lake) => ROD_TIERS[lake.rodTier];
export const line = (lake) => LINE_TIERS[lake.lineTier];
export const phase = (lake) => phaseAt(lake.minutes);
export const dayCatches = (lake) => lake.log.slice(lake.dayLogStart);
export const dayCoins = (lake) => dayCatches(lake).reduce((sum, c) => sum + c.coins, 0);

export function say(lake, text, seconds = 2.6) {
  lake.message = text;
  lake.messageUntil = lake.time + seconds;
}

// The clock is the real opponent: every cast costs light. Returns true when
// the day is spent and the summary should open once the water settles.
export function advanceClock(lake, minutes) {
  lake.minutes = Math.min(lake.dayEnd, lake.minutes + minutes);
  return lake.minutes >= lake.dayEnd;
}

export function recordCatch(lake, entry) {
  lake.log.push(entry);
  lake.coins += entry.coins;
  lake.totalEarned += entry.coins;
  lake.bestKg = Math.max(lake.bestKg, entry.kg);
  lake.stats.landed += 1;
}

export function buildSummary(lake) {
  const catches = dayCatches(lake);
  const species = new Set(catches.map((c) => c.speciesId));
  const best = catches.reduce((top, c) => (!top || c.coins > top.coins ? c : top), null);
  return {
    day: lake.day,
    count: catches.length,
    coins: dayCoins(lake),
    species: species.size,
    best,
    escaped: lake.stats.escaped,
    snapped: lake.stats.snapped,
  };
}

export function startNextDay(lake) {
  lake.day += 1;
  lake.minutes = DAY_START;
  lake.dayEnd = DAY_END;
  lake.dayLogStart = lake.log.length;
  lake.summary = null;
  lake.cast = null;
  lake.landed = null;
  lake.mode = 'aim';
  // Later days stock rarer, heavier fish (see fish-behaviour weights) and
  // the wind picks up a little.
  say(lake, `Day ${lake.day}. The lake restocks its secrets overnight.`, 3.4);
}

// --- Shop -------------------------------------------------------------------
// Rows are rebuilt each time the panel opens so prices/ownership are current.
// Each row knows how to buy itself; render-hud-and-panels.js only draws them.
export function shopRows(lake) {
  const rows = [];
  const nextRod = ROD_TIERS[lake.rodTier + 1];
  rows.push({
    id: 'rod', icon: 'Rod',
    title: nextRod ? nextRod.name : `${rod(lake).name} (best)`,
    detail: nextRod
      ? `Longer casts, gentler tension. Now: ${rod(lake).name}.`
      : 'The finest rod on the lake. Nothing left to want.',
    price: nextRod ? nextRod.price : null,
    buy() { if (nextRod) lake.rodTier += 1; },
  });
  const nextLine = LINE_TIERS[lake.lineTier + 1];
  rows.push({
    id: 'line', icon: 'Line',
    title: nextLine ? nextLine.name : `${line(lake).name} (best)`,
    detail: nextLine
      ? `Holds more tension before it parts. Now: ${line(lake).name}.`
      : 'Moonwire does not break. Fish do.',
    price: nextLine ? nextLine.price : null,
    buy() { if (nextLine) lake.lineTier += 1; },
  });
  for (const item of LURES) {
    if (item.id === 'worm') continue;
    const owned = lake.ownedLures.has(item.id);
    rows.push({
      id: `lure-${item.id}`, icon: 'Lure',
      title: item.name + (lake.lureId === item.id ? ' — tied on' : owned ? ' — in the box' : ''),
      detail: item.blurb,
      price: owned ? 0 : item.price,
      buy() {
        lake.ownedLures.add(item.id);
        lake.lureId = item.id;
      },
    });
  }
  rows.push({
    id: 'net', icon: 'Net',
    title: lake.hasNet ? 'Landing Net — ready' : 'Landing Net',
    detail: 'Land fish from further out; fewer last-second escapes.',
    price: lake.hasNet ? null : NET_PRICE,
    buy() { lake.hasNet = true; },
  });
  rows.push({
    id: 'thermos', icon: 'Tea',
    title: 'Thermos of Tea',
    detail: `Stay ${THERMOS_MINUTES} minutes past last light, tonight only.`,
    price: THERMOS_PRICE,
    buy() { lake.dayEnd += THERMOS_MINUTES; },
  });
  return rows;
}

export function buyRow(lake, row) {
  if (row.price === null) return 'owned';
  if (lake.coins < row.price) return 'poor';
  lake.coins -= row.price;
  row.buy();
  return 'bought';
}

// --- Juice: particles, ripples, bubbles -------------------------------------
export function splash(lake, x, y, count = 26, power = 1) {
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (lake.rng() - 0.5) * 1.7;
    const speed = (90 + lake.rng() * 260) * power;
    lake.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.45 + lake.rng() * 0.55,
      age: 0,
      size: 1.6 + lake.rng() * 3.2,
      color: lake.rng() < 0.3 ? '#ffffff' : '#cfeef5',
    });
  }
  ripple(lake, x, y, 1.4 * power);
}

export function ripple(lake, x, y, strength = 1) {
  lake.ripples.push({ x, y, age: 0, life: 1.6, strength });
  if (lake.ripples.length > 40) lake.ripples.shift();
}

export function updateJuice(lake, dt) {
  for (const p of lake.particles) {
    p.age += dt;
    p.vy += 620 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  lake.particles = lake.particles.filter((p) => p.age < p.life);
  for (const r of lake.ripples) r.age += dt;
  lake.ripples = lake.ripples.filter((r) => r.age < r.life);
  // Ambient bubbles rising from the lakebed plants.
  if (lake.rng() < dt * 2.2) {
    lake.bubbles.push({
      x: 380 + lake.rng() * 850, y: 740 + lake.rng() * 20,
      r: 1.5 + lake.rng() * 3, speed: 14 + lake.rng() * 22, wobble: lake.rng() * 9,
    });
  }
  for (const b of lake.bubbles) {
    b.y -= b.speed * dt;
    b.x += Math.sin(lake.time * 2 + b.wobble) * 8 * dt;
  }
  lake.bubbles = lake.bubbles.filter((b) => b.y > 440);
}

export function daylight(lake) {
  // 0 at the day's edges, 1 at midday — drives birdsong and glare.
  const t = clamp((lake.minutes - DAY_START) / (DAY_END - DAY_START), 0, 1);
  return Math.sin(t * Math.PI);
}
