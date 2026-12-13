// The verb of the game: aim, charge, cast, wait, read the bite, set the hook,
// then the fight — reel while it rests, give line while it surges, and never
// let the line go slack. Every phase is a small state machine over lake.cast;
// rendering reads the same record, so what you see is what the fish feels.

import { range, clamp, lerp, approach } from './seeded-random.js';
import { VIEW, ANGLER, spotById } from './species-and-spots.js';
import {
  spot, rod, line, lure, say, advanceClock, recordCatch, buildSummary,
  startNextDay, splash, ripple, phase,
} from './lake-state.js';
import { chooseVisitor, depthToY } from './fish-behaviour.js';
import { sfx } from './synth-audio.js';

export function rodTip(lake) {
  const bend = rodBend(lake);
  return { x: ANGLER.handX + 118 - bend * 34, y: ANGLER.handY - 128 + bend * 58 };
}

// 0 = rod at rest, 1 = doubled over. Charge, tension and the landed heft all
// speak through the same bend, so the rod is a gauge you read at a glance.
export function rodBend(lake) {
  const cast = lake.cast;
  if (!cast) return 0.08 + Math.sin(lake.time * 0.8) * 0.02;
  if (lake.mode === 'charge') return 0.15 + cast.power * 0.55;
  if (lake.mode === 'fly') return 0.5 - cast.flyT * 0.35;
  if (lake.mode === 'fight') return clamp(0.18 + cast.tension / 115, 0, 1);
  if (lake.mode === 'bite') return 0.55;
  if (lake.mode === 'landed') return 0.35;
  return 0.14;
}

function newCast(lake) {
  const s = spot(lake);
  return {
    spotId: s.id,
    aimX: clamp(lake.cast?.aimX ?? (s.castMin + s.castMax) / 2, s.castMin, s.castMax),
    power: 0,
    chargeDir: 1,
    x: 0, y: 0, // lure position
    depth: clamp(lure(lake).depthBias, s.depthMin, s.depthMax),
    flyT: 0, flyFrom: null, flyTo: null,
    bobberDip: 0,
    waitTime: 0,
    visitor: null,
    visitorDelay: 0,
    nibblesLeft: 0,
    nibbleTimer: 0,
    biteTimer: 0,
    fish: null,
    tension: 0,
    stamina: 0,
    maxStamina: 1,
    distance: 0,
    surgeState: 'calm', // calm | warn | surge
    surgeTimer: 3,
    slack: 0,
    overTension: 0,
    reelClick: 0,
    splashTimer: 0,
    landedTimer: 0,
  };
}

export function ensureCast(lake) {
  if (!lake.cast) lake.cast = newCast(lake);
  if (lake.cast.spotId !== spot(lake).id && lake.mode === 'aim') lake.cast = newCast(lake);
  return lake.cast;
}

function endCastToAim(lake, clockMinutes) {
  const spent = advanceClock(lake, clockMinutes);
  lake.cast = null;
  if (spent) {
    lake.summary = buildSummary(lake);
    lake.mode = 'summary';
    sfx.dayEnd();
  } else {
    lake.mode = 'aim';
    ensureCast(lake);
  }
}

function launchCast(lake, cast) {
  const s = spotById(cast.spotId);
  const reach = 0.3 + 0.7 * cast.power * rod(lake).cast;
  const drift = lake.wind * 46 * (1.25 - rod(lake).cast * 0.55);
  const targetX = clamp(lerp(s.castMin - 30, cast.aimX, clamp(reach, 0, 1.05)) + drift, 380, 1230);
  cast.flyFrom = rodTip(lake);
  cast.flyTo = { x: targetX, y: VIEW.waterline + 4 };
  cast.flyT = 0;
  cast.x = cast.flyFrom.x;
  cast.y = cast.flyFrom.y;
  lake.mode = 'fly';
  lake.stats.casts += 1;
  sfx.castWhoosh(cast.power);
}

function lureLands(lake, cast) {
  cast.x = cast.flyTo.x;
  cast.y = depthToY(cast.depth);
  cast.waitTime = 0;
  cast.visitor = null;
  cast.visitorDelay = range(lake.rng, 1.6, 3.6);
  lake.mode = 'wait';
  splash(lake, cast.x, VIEW.waterline + 2, 16, 0.7);
  sfx.plip();
  advanceClock(lake, 16);
  if (lake.minutes >= lake.dayEnd) say(lake, 'Last light. One more cast in the gloaming…', 3);
}

function beginBite(lake, cast) {
  lake.mode = 'bite';
  cast.fish = cast.visitor;
  cast.biteTimer = cast.fish.species.hookWindow;
  cast.bobberDip = 1;
  ripple(lake, cast.x, VIEW.waterline + 2, 1.8);
  sfx.bite();
}

function scareVisitor(lake, cast, why) {
  if (cast.visitor) {
    cast.visitor.state = 'flee';
    cast.visitor.dir = cast.visitor.x < cast.x ? -1 : 1;
    cast.visitor.stateTime = 0;
  }
  cast.visitor = null;
  cast.fish = null;
  say(lake, why, 2.8);
  sfx.escape();
  endCastToAim(lake, 4);
}

function hookFish(lake, cast) {
  const fish = cast.visitor;
  cast.fish = fish;
  fish.state = 'hooked';
  fish.stateTime = 0;
  cast.maxStamina = fish.species.stamina * (0.75 + fish.kg / fish.species.kg[1] * 0.6);
  cast.stamina = cast.maxStamina;
  cast.distance = clamp((cast.x - 300) / 40, 3.5, 23);
  cast.tension = 38;
  cast.slack = 0;
  cast.surgeState = 'calm';
  cast.surgeTimer = range(lake.rng, fish.species.surgeEvery[0], fish.species.surgeEvery[1]);
  lake.mode = 'fight';
  lake.stats.hooked += 1;
  splash(lake, cast.x, VIEW.waterline + 2, 30, 1.1);
  sfx.hookSet();
  sfx.splash();
  say(lake, `Hooked! Something ${fish.kg > 2 ? 'heavy' : 'lively'} — reel while it rests, give line when it surges.`, 3.2);
}

function landFish(lake, cast) {
  const fish = cast.fish;
  const species = fish.species;
  const cm = Math.round(species.look.length * fish.sizeScale * 0.62);
  const rarityBonus = species.rarity < 0.3 ? 1.45 : 1;
  const coins = Math.max(3, Math.round(fish.kg * species.coinsPerKg * rarityBonus));
  const entry = {
    speciesId: species.id, name: species.name, kg: fish.kg, cm, coins,
    phase: phase(lake).label, day: lake.day, spot: spotById(cast.spotId).name,
  };
  recordCatch(lake, entry);
  lake.landed = { ...entry, fish, note: species.note, rare: species.rarity < 0.3 };
  cast.landedTimer = 0;
  lake.mode = 'landed';
  lake.fish = lake.fish.filter((f) => f !== fish);
  splash(lake, 330, VIEW.waterline + 4, 44, 1.5);
  sfx.splash(true);
  if (lake.landed.rare) sfx.rare(); else sfx.coin();
}

function loseFish(lake, cast, kind) {
  const fish = cast.fish;
  if (fish) {
    fish.state = 'flee';
    fish.dir = 1;
    fish.stateTime = 0;
  }
  if (kind === 'snap') {
    lake.stats.snapped += 1;
    sfx.lineSnap();
    say(lake, 'The line parts with a crack! Reel gentler through a surge — or buy stronger line.', 3.6);
  } else {
    lake.stats.escaped += 1;
    sfx.escape();
    say(lake, 'Slack line — it shook the hook free and is gone.', 3.2);
  }
  splash(lake, cast.x, VIEW.waterline + 2, 20, 0.9);
  endCastToAim(lake, 6);
}

// --- Per-phase updates -------------------------------------------------------

function updateAim(lake, input, dt) {
  const cast = ensureCast(lake);
  const s = spot(lake);
  cast.aimX = clamp(input.mouseX, s.castMin, s.castMax);
  lake.windTimer -= dt;
  if (lake.windTimer <= 0) {
    lake.windTimer = range(lake.rng, 9, 18);
    lake.wind = clamp(lake.wind + range(lake.rng, -0.7, 0.7), -1, 1);
  }
  if (input.actPressed) {
    lake.mode = 'charge';
    cast.power = 0;
    cast.chargeDir = 1;
  }
}

function updateCharge(lake, input, dt) {
  const cast = lake.cast;
  cast.power += cast.chargeDir * dt * 0.85;
  if (cast.power >= 1) { cast.power = 1; cast.chargeDir = -1; }
  if (cast.power <= 0.05 && cast.chargeDir < 0) { cast.power = 0.05; cast.chargeDir = 1; }
  if (Math.random() < dt * 6) sfx.castCharge(cast.power);
  if (input.actReleased || !input.actHeld) launchCast(lake, cast);
}

function updateFly(lake, dt) {
  const cast = lake.cast;
  cast.flyT += dt / 0.85;
  const t = clamp(cast.flyT, 0, 1);
  cast.x = lerp(cast.flyFrom.x, cast.flyTo.x, t);
  cast.y = lerp(cast.flyFrom.y, cast.flyTo.y, t) - Math.sin(t * Math.PI) * 190;
  if (cast.flyT >= 1) lureLands(lake, cast);
}

function updateWait(lake, input, dt) {
  const cast = lake.cast;
  const s = spotById(cast.spotId);
  cast.waitTime += dt;
  // Work the lure up and down the water column to find their depth.
  if (input.depthAxis !== 0) {
    cast.depth = clamp(cast.depth + input.depthAxis * dt * 0.35, s.depthMin, s.depthMax);
  }
  cast.y = approach(cast.y, depthToY(cast.depth), 2.2, dt);
  cast.bobberDip = approach(cast.bobberDip, 0, 5, dt);

  if (input.actPressed) {
    if (cast.visitor && cast.visitor.state === 'inspect') {
      scareVisitor(lake, cast, 'Too eager! You struck at a nibble and spooked it.');
    } else {
      say(lake, 'Reeled in. Change spot, depth or lure and cast again.', 2.2);
      endCastToAim(lake, 3);
    }
    return;
  }

  if (!cast.visitor) {
    cast.visitorDelay -= dt;
    if (cast.visitorDelay <= 0) {
      const found = chooseVisitor(lake, cast);
      if (found) {
        cast.visitor = found.fish;
        cast.visitor.state = 'approach';
        cast.visitor.stateTime = 0;
      } else {
        cast.visitorDelay = range(lake.rng, 4, 7);
        if (cast.waitTime > 14) {
          say(lake, 'Nothing is interested here. Try another depth, lure, spot — or hour.', 3);
          cast.waitTime = 0;
        }
      }
    }
    return;
  }

  const fish = cast.visitor;
  if (fish.state === 'approach') {
    const targetX = cast.x + (fish.x < cast.x ? -46 : 46);
    const targetDepth = cast.depth;
    fish.dir = targetX >= fish.x ? 1 : -1;
    fish.x = approach(fish.x, targetX, 0.9, dt);
    fish.depth = approach(fish.depth, targetDepth, 0.9, dt);
    if (Math.abs(fish.x - targetX) < 14 && Math.abs(fish.depth - targetDepth) < 0.05) {
      fish.state = 'inspect';
      fish.stateTime = 0;
      cast.nibblesLeft = Math.round(range(lake.rng, fish.species.nibbles[0], fish.species.nibbles[1]));
      cast.nibbleTimer = range(lake.rng, 0.7, 1.5);
    }
  } else if (fish.state === 'inspect') {
    // Circle the lure, mouthing it: each nibble dips the bobber a little.
    const side = Math.sin(fish.stateTime * 1.4) > 0 ? 1 : -1;
    fish.dir = side;
    fish.x = approach(fish.x, cast.x + side * 34, 1.6, dt);
    fish.depth = approach(fish.depth, cast.depth, 1.6, dt);
    cast.nibbleTimer -= dt;
    if (cast.nibbleTimer <= 0) {
      if (cast.nibblesLeft > 0) {
        cast.nibblesLeft -= 1;
        cast.bobberDip = 0.45;
        ripple(lake, cast.x, VIEW.waterline + 2, 0.7);
        sfx.nibble();
        cast.nibbleTimer = range(lake.rng, 0.65, 1.4);
      } else {
        beginBite(lake, cast);
      }
    }
    if (fish.stateTime > 16) scareVisitor(lake, cast, 'It inspected the lure, thought better of it, and drifted off.');
  }
}

function updateBite(lake, input, dt) {
  const cast = lake.cast;
  cast.biteTimer -= dt;
  cast.bobberDip = 1;
  if (input.actPressed) {
    hookFish(lake, cast);
    return;
  }
  if (cast.biteTimer <= 0) {
    scareVisitor(lake, cast, 'The bobber pops back up. A blink too slow — that one is gone.');
  }
}

function updateFight(lake, input, dt) {
  const cast = lake.cast;
  const fish = cast.fish;
  const species = fish.species;
  const staminaFrac = cast.stamina / cast.maxStamina;
  const reeling = input.actHeld;

  // Surge rhythm: calm, a visible turn (warn), then the run. Tired fish
  // surge shorter and weaker — the fight is winnable by reading, not mashing.
  cast.surgeTimer -= dt;
  if (cast.surgeState === 'calm' && cast.surgeTimer <= 0.65) {
    cast.surgeState = 'warn';
    say(lake, 'It turns broadside… get ready to give line!', 1.1);
  } else if (cast.surgeState === 'warn' && cast.surgeTimer <= 0) {
    cast.surgeState = 'surge';
    cast.surgeTimer = range(lake.rng, 1.0, 1.7) * (0.55 + staminaFrac * 0.6);
    sfx.surge();
    splash(lake, cast.x, VIEW.waterline + 2, 14, 0.8);
  } else if (cast.surgeState === 'surge' && cast.surgeTimer <= 0) {
    cast.surgeState = 'calm';
    cast.surgeTimer = range(lake.rng, species.surgeEvery[0], species.surgeEvery[1]) * (0.8 + staminaFrac * 0.5);
  }
  const surging = cast.surgeState === 'surge';

  // Tension: the fish pulls, reeling adds, gear forgives.
  const gear = rod(lake).tolerance * line(lake).strength;
  const fishPull = (surging ? 46 + species.strength * 26 : 15 + species.strength * 11)
    * (0.55 + staminaFrac * 0.6) / gear;
  const reelAdd = reeling ? (surging ? 34 : 24) / gear : 0;
  cast.tension = approach(cast.tension, fishPull + reelAdd, 3.2, dt);

  if (cast.tension >= 100) {
    cast.overTension += dt;
    if (cast.overTension > 0.32) { loseFish(lake, cast, 'snap'); return; }
  } else {
    cast.overTension = Math.max(0, cast.overTension - dt * 2);
  }

  // Slack: steady pressure keeps the hook seated. Resting while it surges is
  // wisdom; resting while it shakes its head is how fish leave.
  if (!reeling && !surging) cast.slack += dt * 0.42;
  else cast.slack = Math.max(0, cast.slack - dt * 0.9);
  if (cast.slack >= 1) { loseFish(lake, cast, 'slack'); return; }

  // Distance and stamina trade against each other.
  if (reeling && !surging) {
    cast.distance -= dt * (1.5 + (1 - staminaFrac) * 2.4);
    cast.stamina = Math.max(0, cast.stamina - dt * (7 + species.strength * 3));
    cast.reelClick -= dt;
    if (cast.reelClick <= 0) { cast.reelClick = 0.09; sfx.reelClick(); }
  } else if (reeling && surging) {
    cast.distance -= dt * 0.25;
    cast.stamina = Math.max(0, cast.stamina - dt * 2);
  } else if (surging) {
    cast.distance += dt * (1.1 + species.strength * 0.9) * (0.4 + staminaFrac * 0.8);
    cast.stamina = Math.max(0, cast.stamina - dt * 5);
  } else {
    cast.distance += dt * 0.22;
    cast.stamina = Math.min(cast.maxStamina, cast.stamina + dt * 1.6);
  }
  cast.distance = clamp(cast.distance, 0.8, 24);

  // The fish's body follows the fight: far and deep when fresh, up and
  // splashing as it tires and nears the dock.
  cast.x = 300 + cast.distance * 40;
  const targetDepth = clamp(0.16 + staminaFrac * 0.55 + (surging ? 0.14 : 0), 0.1, 0.9);
  fish.depth = approach(fish.depth, targetDepth, 1.4, dt);
  fish.x = approach(fish.x, cast.x, 6, dt);
  fish.dir = surging ? 1 : -1;
  cast.y = depthToY(fish.depth);
  cast.bobberDip = 0;

  cast.splashTimer -= dt;
  if (fish.depth < 0.3 && cast.splashTimer <= 0) {
    cast.splashTimer = range(lake.rng, 0.25, 0.6);
    splash(lake, fish.x, VIEW.waterline + 2, 12, 0.9);
    if (lake.rng() < 0.5) sfx.splash();
  }

  const landAt = lake.hasNet ? 2.7 : 1.45;
  if (cast.distance <= landAt) landFish(lake, cast);
}

function updateLanded(lake, input, dt) {
  const cast = lake.cast;
  cast.landedTimer += dt;
  if (input.actPressed || cast.landedTimer > 4.2) {
    lake.landed = null;
    endCastToAim(lake, 6);
  }
}

export function updateCast(lake, input, dt) {
  switch (lake.mode) {
    case 'title':
      if (input.actPressed) { lake.mode = 'aim'; ensureCast(lake); }
      break;
    case 'aim': updateAim(lake, input, dt); break;
    case 'charge': updateCharge(lake, input, dt); break;
    case 'fly': updateFly(lake, dt); break;
    case 'wait': updateWait(lake, input, dt); break;
    case 'bite': updateBite(lake, input, dt); break;
    case 'fight': updateFight(lake, input, dt); break;
    case 'landed': updateLanded(lake, input, dt); break;
    case 'summary':
      if (input.actPressed) startNextDay(lake);
      break;
    default: break;
  }
}

export function castHint(lake) {
  switch (lake.mode) {
    case 'title': return 'Click or press Space to start the day';
    case 'aim': return `Aim with the mouse in the ${spot(lake).name} — hold Space / mouse to charge the cast`;
    case 'charge': return 'Release to cast — fuller bar, further lure. Mind the wind.';
    case 'fly': return 'Away it goes…';
    case 'wait': return 'W/S work the lure deeper or shallower · watch the bobber · click to reel in';
    case 'bite': return 'NOW! Click or Space to set the hook!';
    case 'fight': return 'Hold to reel while it rests · RELEASE through the surge · keep the line taut';
    case 'landed': return 'Click to cast again';
    case 'summary': return 'Click to start the next day';
    default: return '';
  }
}
