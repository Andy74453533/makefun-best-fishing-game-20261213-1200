// How fish live when nobody is watching, and how they decide a lure is worth
// their afternoon. Ambient fish patrol their spot's water at their species'
// depth; when a lure lands, the hungriest nearby fish peels off, inspects it
// (the nibbles you see on the bobber), and either commits or drifts away.

import { range, clamp, weightedPick } from './seeded-random.js';
import { VIEW, SPOTS, SPECIES, spotById } from './species-and-spots.js';
import { phase, lure } from './lake-state.js';

export const depthToY = (frac) => VIEW.waterline + 26 + frac * (VIEW.lakebed - VIEW.waterline - 56);
export const yToDepth = (y) => clamp((y - VIEW.waterline - 26) / (VIEW.lakebed - VIEW.waterline - 56), 0, 1);

function spawnFish(lake, species, spotId) {
  const spot = spotById(spotId);
  const kgT = Math.pow(lake.rng(), 1.6); // most fish modest, a few memorable
  const kg = species.kg[0] + kgT * (species.kg[1] - species.kg[0]);
  const sizeScale = 0.72 + 0.55 * ((kg - species.kg[0]) / Math.max(0.01, species.kg[1] - species.kg[0]));
  return {
    species,
    spotId,
    x: range(lake.rng, spot.castMin - 40, spot.castMax + 40),
    depth: range(lake.rng, species.depth[0], species.depth[1]),
    dir: lake.rng() < 0.5 ? -1 : 1,
    speed: range(lake.rng, 14, 34) * (species.id === 'silver-dace' ? 1.8 : 1),
    swimPhase: range(lake.rng, 0, Math.PI * 2),
    kg,
    sizeScale,
    state: 'patrol', // patrol | approach | inspect | hooked | flee
    stateTime: 0,
    boldness: range(lake.rng, 0.7, 1.3),
  };
}

// Keep the lake stocked for the current phase: species that feed now are
// present; sleepy ones are scarce. Later days tilt toward the rare rows.
export function stockLake(lake) {
  const phaseId = phase(lake).id;
  const wanted = 15;
  lake.fish = lake.fish.filter((f) => f.state === 'hooked' || lake.rng() < 0.995);
  while (lake.fish.length < wanted) {
    const rows = SPECIES.map((species) => {
      const dayBoost = species.rarity < 0.3 ? 1 + (lake.day - 1) * 0.55 : 1;
      return {
        species,
        weight: species.rarity * (0.25 + species.activity[phaseId]) * dayBoost,
      };
    });
    const { species } = weightedPick(lake.rng, rows);
    const spotId = species.spots[Math.floor(lake.rng() * species.spots.length)];
    lake.fish.push(spawnFish(lake, species, spotId));
  }
}

// A fresh fish of a named species at a named place — used by the staged
// screenshot scenes so the cover shows exactly the fish it promises.
export function stageFish(lake, speciesId, spotId, x, depth, kg) {
  const species = SPECIES.find((s) => s.id === speciesId);
  const fish = spawnFish(lake, species, spotId);
  fish.x = x;
  fish.depth = depth;
  if (kg) {
    fish.kg = kg;
    fish.sizeScale = 0.72 + 0.55 * clamp((kg - species.kg[0]) / (species.kg[1] - species.kg[0]), 0, 1);
  }
  lake.fish.push(fish);
  return fish;
}

export function updateFish(lake, dt) {
  for (const fish of lake.fish) {
    fish.stateTime += dt;
    fish.swimPhase += dt * (2.2 + fish.speed * 0.05);
    if (fish.state === 'patrol') {
      const spot = spotById(fish.spotId);
      fish.x += fish.dir * fish.speed * dt;
      const low = Math.max(360, spot.castMin - 90);
      const high = Math.min(1240, spot.castMax + 90);
      if (fish.x < low) { fish.x = low; fish.dir = 1; }
      if (fish.x > high) { fish.x = high; fish.dir = -1; }
      // Gentle vertical wander inside the species' band.
      const mid = (fish.species.depth[0] + fish.species.depth[1]) / 2;
      fish.depth += Math.sin(lake.time * 0.35 + fish.swimPhase) * 0.008 * dt * 8;
      fish.depth = clamp(fish.depth, Math.max(0.06, mid - 0.22), Math.min(0.98, mid + 0.22));
    } else if (fish.state === 'flee') {
      fish.x += fish.dir * fish.speed * 4.2 * dt;
      fish.depth = clamp(fish.depth + dt * 0.25, 0.1, 0.97);
      if (fish.stateTime > 2.4) { fish.state = 'patrol'; fish.stateTime = 0; }
    }
    // approach/inspect/hooked movement is steered by cast-and-fight.js.
  }
}

// How much a fish wants the lure right now: right spot, right depth, right
// hour, right lure. This single score is the game's quiet depth — change any
// one of spot, time, depth or gear and a different fish answers.
export function attractionScore(lake, fish, cast) {
  const species = fish.species;
  const phaseId = phase(lake).id;
  const spotMatch = species.spots.includes(cast.spotId) ? 1 : 0.12;
  const depthGap = Math.abs(cast.depth - (species.depth[0] + species.depth[1]) / 2);
  const depthMatch = clamp(1 - depthGap * 2.1, 0.05, 1);
  const lureMatch = species.lures[lure(lake).id] ?? 0.7;
  const distance = Math.abs(fish.x - cast.x);
  const nearMatch = clamp(1 - distance / 560, 0.08, 1);
  return spotMatch * depthMatch * lureMatch * nearMatch
    * (0.2 + species.activity[phaseId]) * fish.boldness;
}

// Pick the fish that will come and look. Returns null when the water is
// simply not interested — reeling in and changing something is the answer.
export function chooseVisitor(lake, cast) {
  let best = null;
  let bestScore = 0.16; // below this, nobody bothers
  for (const fish of lake.fish) {
    if (fish.state !== 'patrol') continue;
    const score = attractionScore(lake, fish, cast) * range(lake.rng, 0.75, 1.25);
    if (score > bestScore) { bestScore = score; best = fish; }
  }
  return best ? { fish: best, score: bestScore } : null;
}

export function spotFishCount(lake, spotId) {
  return lake.fish.filter((f) => f.spotId === spotId).length;
}

export { SPOTS };
