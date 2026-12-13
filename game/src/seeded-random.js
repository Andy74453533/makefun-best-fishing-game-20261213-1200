// Seeded pseudo-random helpers. One seed drives a whole day of fishing, so a
// staged screenshot scene (?shot=cover&seed=7) renders the same lake every time
// and a player can replay a lucky dawn by reusing its seed.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  // mulberry32: tiny, fast, good enough for fish.
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, low, high) {
  return low + rng() * (high - low);
}

export function intRange(rng, low, high) {
  return Math.floor(range(rng, low, high + 1));
}

export function pick(rng, items) {
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))];
}

export function chance(rng, probability) {
  return rng() < probability;
}

// Weighted choice over [{weight, ...}] rows; returns the chosen row.
export function weightedPick(rng, rows) {
  let total = 0;
  for (const row of rows) total += Math.max(0, row.weight);
  if (total <= 0) return rows[0];
  let roll = rng() * total;
  for (const row of rows) {
    roll -= Math.max(0, row.weight);
    if (roll <= 0) return row;
  }
  return rows[rows.length - 1];
}

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (t) => t * t * (3 - 2 * t);

// Ease a value toward a target at a frame-rate independent rate.
export function approach(current, target, rate, dt) {
  const t = 1 - Math.exp(-rate * dt);
  return current + (target - current) * t;
}
