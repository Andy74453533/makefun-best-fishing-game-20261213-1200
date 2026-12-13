// Staged scenes for screenshots (?shot=cover|bite|shop|dusk&seed=N).
// These set the real simulation state — same fish, same gauges, same panels
// a player sees — and freeze the clock, so each render is deterministic and
// honest. Nothing here draws; it only deals the lake a particular hand.

import { stageFish } from './fish-behaviour.js';
import { splash, ripple } from './lake-state.js';

function baseCast(spotId, x, depth) {
  return {
    spotId, aimX: x, power: 0.7, chargeDir: 1,
    x, y: 0, depth, flyT: 1, flyFrom: null, flyTo: null,
    bobberDip: 0, waitTime: 6, visitor: null, visitorDelay: 0,
    nibblesLeft: 0, nibbleTimer: 0, biteTimer: 0.5, fish: null,
    tension: 0, stamina: 0, maxStamina: 1, distance: 10,
    surgeState: 'calm', surgeTimer: 3, slack: 0, overTension: 0,
    reelClick: 0, splashTimer: 0, landedTimer: 1,
  };
}

function logEntry(name, speciesId, kg, coins, phase, spot) {
  return { name, speciesId, kg, cm: Math.round(kg * 24 + 18), coins, phase, day: 1, spot };
}

function morningLog(lake) {
  lake.log = [
    logEntry('Sun Perch', 'sun-perch', 0.42, 11, 'Dawn', 'Reed Shallows'),
    logEntry('Golden Rudd', 'golden-rudd', 0.61, 21, 'Dawn', 'Reed Shallows'),
    logEntry('Pad Bass', 'pad-bass', 1.48, 59, 'Dawn', 'Lily Pads'),
    logEntry('Silver Dace', 'silver-dace', 0.31, 14, 'Morning', 'Fallen Tree'),
    logEntry('Sun Perch', 'sun-perch', 0.55, 14, 'Morning', 'Lily Pads'),
    logEntry('Ember Trout', 'ember-trout', 1.12, 65, 'Morning', 'Fallen Tree'),
    logEntry('Golden Rudd', 'golden-rudd', 0.48, 16, 'Morning', 'Lily Pads'),
  ];
  lake.dayLogStart = 0;
  lake.bestKg = 1.48;
  lake.stats = { casts: 11, hooked: 9, landed: 7, escaped: 1, snapped: 1 };
}

function ambientFish(lake) {
  const perch = stageFish(lake, 'sun-perch', 'reeds', 520, 0.3, 0.4);
  perch.dir = 1;
  const rudd = stageFish(lake, 'golden-rudd', 'lilies', 880, 0.24, 0.7);
  rudd.dir = -1;
  const bream = stageFish(lake, 'deep-bream', 'deep', 1120, 0.8, 2.1);
  bream.dir = -1;
  const trout = stageFish(lake, 'ember-trout', 'snag', 960, 0.52, 1.3);
  trout.dir = 1;
  const dace = stageFish(lake, 'silver-dace', 'reeds', 610, 0.42, 0.3);
  dace.dir = -1;
}

export function stageScreenshot(lake, name) {
  lake.shot = name;
  lake.time = 12.34;
  lake.showLog = true;
  lake.wind = 0.3;

  if (name === 'cover') {
    // Golden morning, an amber pike on the line near the surface, tension
    // high, the day's log already worth reading.
    lake.minutes = 405;
    lake.spotIndex = 1;
    lake.coins = 148;
    lake.rodTier = 1;
    lake.lineTier = 1;
    lake.lureId = 'spinner';
    lake.ownedLures.add('spinner');
    morningLog(lake);
    ambientFish(lake);
    const pike = stageFish(lake, 'amber-pike', 'lilies', 716, 0.07, 3.6);
    pike.state = 'hooked';
    pike.dir = -1;
    pike.swimPhase = 1.2;
    lake.cast = baseCast('lilies', 716, 0.07);
    lake.cast.fish = pike;
    lake.cast.tension = 74;
    lake.cast.maxStamina = 66;
    lake.cast.stamina = 25;
    lake.cast.distance = 10.4;
    lake.cast.surgeState = 'warn';
    lake.mode = 'fight';
    splash(lake, 716, 430, 46, 1.5);
    ripple(lake, 716, 430, 1.7);
    for (const p of lake.particles) {
      p.age = p.life * 0.16;
      p.x += p.vx * 0.09;
      p.y += p.vy * 0.09 + 3;
    }
    for (const r of lake.ripples) r.age = 0.45;
  } else if (name === 'bite') {
    // The moment of decision: bobber under, bass at the lure, ! overhead.
    lake.minutes = 638;
    lake.spotIndex = 1;
    lake.coins = 86;
    lake.log = morningLogEntries(lake).slice(0, 3);
    lake.dayLogStart = 0;
    ambientFish(lake);
    const bass = stageFish(lake, 'pad-bass', 'lilies', 706, 0.4, 1.9);
    bass.state = 'inspect';
    bass.dir = 1;
    bass.swimPhase = 0.6;
    lake.cast = baseCast('lilies', 762, 0.4);
    lake.cast.visitor = bass;
    lake.cast.bobberDip = 1;
    lake.cast.y = 428 + 26 + 0.4 * 280;
    lake.mode = 'bite';
    ripple(lake, 762, 430, 1.8);
    ripple(lake, 762, 430, 1.1);
    for (const r of lake.ripples) r.age = 0.3;
  } else if (name === 'shop') {
    // Mid-morning at the tackle ledger: gear, prices, and the day's worth.
    lake.minutes = 572;
    lake.spotIndex = 2;
    lake.coins = 212;
    lake.rodTier = 1;
    lake.lineTier = 1;
    lake.lureId = 'spinner';
    lake.ownedLures.add('spinner');
    morningLog(lake);
    ambientFish(lake);
    lake.cast = baseCast('snag', 940, 0.5);
    lake.mode = 'aim';
    lake.overlay = 'shop';
  } else if (name === 'dusk') {
    // Last light and the lake's pale secret, landed and written down.
    lake.minutes = 1176;
    lake.spotIndex = 3;
    lake.coins = 386;
    lake.rodTier = 2;
    lake.lineTier = 2;
    lake.hasNet = true;
    lake.lureId = 'jig';
    lake.ownedLures.add('spinner');
    lake.ownedLures.add('jig');
    lake.ownedLures.add('frog');
    morningLog(lake);
    lake.log.push(
      logEntry('Deep Bream', 'deep-bream', 2.3, 83, 'Midday', 'The Deep Hole'),
      logEntry('Amber Pike', 'amber-pike', 3.6, 166, 'Afternoon', 'Fallen Tree'),
      logEntry('Glasswater Mooncarp', 'mooncarp', 5.4, 744, 'Dusk', 'The Deep Hole'),
    );
    ambientFish(lake);
    const moon = stageFish(lake, 'mooncarp', 'deep', 398, 0.2, 5.4);
    moon.state = 'hooked';
    moon.dir = 1;
    moon.swimPhase = 2.1;
    lake.cast = baseCast('deep', 398, 0.2);
    lake.cast.fish = moon;
    lake.cast.tension = 30;
    lake.cast.landedTimer = 1;
    lake.landed = {
      speciesId: 'mooncarp', name: 'Glasswater Mooncarp', kg: 5.4, cm: 84, coins: 744,
      phase: 'Dusk', day: 1, spot: 'The Deep Hole', fish: moon,
      note: 'Pale as first starlight. The lake only lends it out at dusk.', rare: true,
    };
    lake.mode = 'landed';
    splash(lake, 398, 432, 40, 1.4);
    ripple(lake, 398, 432, 1.8);
    for (const p of lake.particles) p.age = p.life * 0.3;
    for (const r of lake.ripples) r.age = 0.4;
  }
  return lake;
}

function morningLogEntries(lake) {
  const keep = lake.log;
  morningLog(lake);
  const entries = lake.log;
  lake.log = keep;
  return entries;
}
