// The lake's catalogue: species, fishing spots, lures, shop gear and the
// palettes the sky wears from dawn to dusk. Pure data — behaviour lives in
// fish-behaviour.js and cast-and-fight.js, drawing in the render modules.
//
// A species row carries everything the game needs to make it feel distinct:
// where it swims (spots, depth band), when it feeds (activity by day phase),
// how it bites (temperament = hook-set window, nibble count), how it fights
// (strength, surge rhythm, stamina), what it is worth, and how it is drawn
// (body proportions, colours, pattern, tail).

export const VIEW = { width: 1280, height: 800, waterline: 428, lakebed: 764 };
export const ANGLER = { x: 238, dockY: 428, handX: 272, handY: 336 };

// Day phases in order; `from` is minutes after midnight. The clock advances
// with every cast, so dawn specialists and dusk rarities both get their hour.
export const DAY_PHASES = [
  { id: 'dawn', label: 'Dawn', from: 330 },
  { id: 'morning', label: 'Morning', from: 480 },
  { id: 'noon', label: 'Midday', from: 690 },
  { id: 'afternoon', label: 'Afternoon', from: 900 },
  { id: 'dusk', label: 'Dusk', from: 1110 },
];
export const DAY_START = 330; // 05:30
export const DAY_END = 1230; // 20:30, last light

export function phaseAt(minutes) {
  let current = DAY_PHASES[0];
  for (const phase of DAY_PHASES) if (minutes >= phase.from) current = phase;
  return current;
}

export function clockLabel(minutes) {
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Sky/water moods per phase. render-sky-and-water.js blends between neighbours
// so the light slides instead of snapping when a cast eats twenty minutes.
export const PALETTES = {
  dawn: {
    skyTop: '#3d5a80', skyMid: '#e5989b', skyLow: '#ffd9a0', sun: '#fff3c4',
    hillsFar: '#5d7d8c', hillsNear: '#33544d', trees: '#1e3a34',
    waterTop: '#d9a06b', waterMid: '#4e7d8a', waterDeep: '#173c46', glow: 0.85,
  },
  morning: {
    skyTop: '#4a90c2', skyMid: '#9fd3e8', skyLow: '#fdf0d0', sun: '#fffbe8',
    hillsFar: '#7ba7a0', hillsNear: '#40685a', trees: '#24473c',
    waterTop: '#a8d3d8', waterMid: '#3f7f96', waterDeep: '#14333f', glow: 0.55,
  },
  noon: {
    skyTop: '#2f7fc4', skyMid: '#8fd0f0', skyLow: '#eaf7ff', sun: '#ffffff',
    hillsFar: '#86b3a6', hillsNear: '#47755f', trees: '#28503f',
    waterTop: '#bfe6ea', waterMid: '#35809c', waterDeep: '#123240', glow: 0.4,
  },
  afternoon: {
    skyTop: '#4d84b8', skyMid: '#c9d9a8', skyLow: '#ffe3ae', sun: '#fff2cc',
    hillsFar: '#7d9c8a', hillsNear: '#3f6250', trees: '#224238',
    waterTop: '#cfe0b8', waterMid: '#417e8c', waterDeep: '#15363f', glow: 0.6,
  },
  dusk: {
    skyTop: '#2b2a55', skyMid: '#b5536b', skyLow: '#ffb36b', sun: '#ffd9a3',
    hillsFar: '#4c4a6e', hillsNear: '#2c3a44', trees: '#16262b',
    waterTop: '#e08a5a', waterMid: '#35586e', waterDeep: '#101f33', glow: 1.0,
  },
};

// Four spots along the dock's reach. Each has a cast window, a depth band the
// lure can work, and a character the player learns: shallows are generous,
// the deep hole is where the ledger gets interesting.
export const SPOTS = [
  {
    id: 'reeds', name: 'Reed Shallows', key: '1', castMin: 430, castMax: 640,
    depthMin: 0.12, depthMax: 0.45, snag: 0.02,
    blurb: 'Warm, weedy, forgiving. Perch country.',
  },
  {
    id: 'lilies', name: 'Lily Pads', key: '2', castMin: 620, castMax: 860,
    depthMin: 0.2, depthMax: 0.62, snag: 0.05,
    blurb: 'Shade and ambush. Bass lurk under the pads.',
  },
  {
    id: 'snag', name: 'Fallen Tree', key: '3', castMin: 840, castMax: 1060,
    depthMin: 0.3, depthMax: 0.8, snag: 0.1,
    blurb: 'A drowned oak. Pike wait in the branches.',
  },
  {
    id: 'deep', name: 'The Deep Hole', key: '4', castMin: 1020, castMax: 1220,
    depthMin: 0.45, depthMax: 0.98, snag: 0.04,
    blurb: 'Cold and dark. Old things down there.',
  },
];

// depth: preferred band as a fraction of the water column (0 surface, 1 bed).
// activity: feeding eagerness per phase, 0..1. hookWindow: seconds to set the
// hook once the bobber goes under — shy fish give you a blink, bold ones a
// breath. strength scales tension; surges are the runs you must not reel into.
export const SPECIES = [
  {
    id: 'sun-perch', name: 'Sun Perch', spots: ['reeds', 'lilies'],
    depth: [0.15, 0.4], activity: { dawn: 0.7, morning: 0.95, noon: 0.8, afternoon: 0.85, dusk: 0.5 },
    hookWindow: 0.85, nibbles: [1, 2], strength: 0.35, stamina: 22, surgeEvery: [3.2, 4.6],
    kg: [0.18, 0.65], coinsPerKg: 26, rarity: 1.0, lures: { worm: 1.3, spinner: 0.8, jig: 0.7, frog: 0.4 },
    look: { length: 64, girth: 0.46, body: '#e8a13c', belly: '#f7dc9a', fin: '#c65f2e', pattern: 'bars', tail: 'fan' },
    note: 'Bold little sun with fins. Bites like it means it.',
  },
  {
    id: 'golden-rudd', name: 'Golden Rudd', spots: ['reeds', 'lilies'],
    depth: [0.1, 0.32], activity: { dawn: 0.9, morning: 0.8, noon: 0.55, afternoon: 0.7, dusk: 0.95 },
    hookWindow: 0.6, nibbles: [2, 3], strength: 0.42, stamina: 26, surgeEvery: [2.8, 4.2],
    kg: [0.25, 0.9], coinsPerKg: 34, rarity: 0.85, lures: { worm: 1.4, spinner: 0.6, jig: 0.6, frog: 0.8 },
    look: { length: 72, girth: 0.4, body: '#d9b84a', belly: '#f4e7b8', fin: '#b03a2e', pattern: 'scales', tail: 'fork' },
    note: 'A coin that swims. Fussy, quick, worth the patience.',
  },
  {
    id: 'silver-dace', name: 'Silver Dace', spots: ['reeds', 'snag'],
    depth: [0.2, 0.45], activity: { dawn: 0.65, morning: 0.9, noon: 0.75, afternoon: 0.6, dusk: 0.45 },
    hookWindow: 0.42, nibbles: [2, 4], strength: 0.5, stamina: 24, surgeEvery: [2.2, 3.4],
    kg: [0.15, 0.5], coinsPerKg: 44, rarity: 0.7, lures: { worm: 0.9, spinner: 1.5, jig: 0.8, frog: 0.3 },
    look: { length: 66, girth: 0.3, body: '#b9cdd6', belly: '#eef6f8', fin: '#7d99a8', pattern: 'stripe', tail: 'fork' },
    note: 'Gone before you blink. Set the hook on the first true dip.',
  },
  {
    id: 'pad-bass', name: 'Pad Bass', spots: ['lilies', 'snag'],
    depth: [0.3, 0.6], activity: { dawn: 0.95, morning: 0.75, noon: 0.4, afternoon: 0.65, dusk: 1.0 },
    hookWindow: 0.7, nibbles: [0, 1], strength: 0.85, stamina: 48, surgeEvery: [2.6, 3.8],
    kg: [0.7, 2.6], coinsPerKg: 40, rarity: 0.75, lures: { worm: 0.7, spinner: 1.1, jig: 0.9, frog: 1.6 },
    look: { length: 96, girth: 0.44, body: '#5d7d4a', belly: '#d8e2b8', fin: '#3d5a30', pattern: 'mottle', tail: 'fan' },
    note: 'Explodes out of the pads. Hold on, then let it run.',
  },
  {
    id: 'ember-trout', name: 'Ember Trout', spots: ['snag', 'deep'],
    depth: [0.35, 0.65], activity: { dawn: 1.0, morning: 0.7, noon: 0.3, afternoon: 0.55, dusk: 0.95 },
    hookWindow: 0.5, nibbles: [1, 2], strength: 0.95, stamina: 52, surgeEvery: [2.0, 3.0],
    kg: [0.6, 2.2], coinsPerKg: 58, rarity: 0.55, lures: { worm: 0.8, spinner: 1.6, jig: 1.0, frog: 0.4 },
    look: { length: 92, girth: 0.34, body: '#8a6a52', belly: '#f0d9b8', fin: '#c65f2e', pattern: 'spots', tail: 'fork' },
    note: 'Sparks in cold water. Runs hard, rests, runs again.',
  },
  {
    id: 'amber-pike', name: 'Amber Pike', spots: ['snag', 'lilies'],
    depth: [0.35, 0.7], activity: { dawn: 0.8, morning: 0.65, noon: 0.5, afternoon: 0.8, dusk: 0.9 },
    hookWindow: 0.65, nibbles: [0, 1], strength: 1.25, stamina: 66, surgeEvery: [2.8, 4.0],
    kg: [1.4, 5.2], coinsPerKg: 46, rarity: 0.45, lures: { worm: 0.5, spinner: 1.4, jig: 1.1, frog: 1.2 },
    look: { length: 138, girth: 0.26, body: '#7a7d3c', belly: '#e6e0b0', fin: '#a86a2e', pattern: 'beans', tail: 'fork', teeth: true, longJaw: true },
    note: 'A grin with a tail. Reel through its surge and the line sings — then parts.',
  },
  {
    id: 'deep-bream', name: 'Deep Bream', spots: ['deep', 'lilies'],
    depth: [0.65, 0.95], activity: { dawn: 0.55, morning: 0.6, noon: 0.85, afternoon: 0.7, dusk: 0.6 },
    hookWindow: 0.75, nibbles: [2, 3], strength: 0.8, stamina: 58, surgeEvery: [3.4, 5.0],
    kg: [0.9, 3.4], coinsPerKg: 36, rarity: 0.6, lures: { worm: 1.5, spinner: 0.5, jig: 1.2, frog: 0.2 },
    look: { length: 88, girth: 0.58, body: '#9a8a6a', belly: '#e2d6ba', fin: '#6e5f45', pattern: 'scales', tail: 'fork' },
    note: 'Slow, broad, stubborn. A dinner plate that pulls.',
  },
  {
    id: 'mooncarp', name: 'Glasswater Mooncarp', spots: ['deep'],
    depth: [0.55, 0.9], activity: { dawn: 0.5, morning: 0.15, noon: 0.05, afternoon: 0.25, dusk: 1.0 },
    hookWindow: 0.55, nibbles: [1, 2], strength: 1.45, stamina: 88, surgeEvery: [2.4, 3.6],
    kg: [2.4, 7.5], coinsPerKg: 95, rarity: 0.16, lures: { worm: 1.1, spinner: 0.6, jig: 1.7, frog: 0.3 },
    look: { length: 128, girth: 0.5, body: '#cfd8e8', belly: '#f4f0e2', fin: '#e8a13c', pattern: 'moon', tail: 'veil', whiskers: true },
    note: 'Pale as first starlight. The lake only lends it out at dusk.',
  },
  {
    id: 'mossback', name: 'Old Mossback', spots: ['deep', 'snag'],
    depth: [0.7, 0.98], activity: { dawn: 0.45, morning: 0.3, noon: 0.35, afternoon: 0.45, dusk: 0.85 },
    hookWindow: 0.8, nibbles: [1, 1], strength: 1.8, stamina: 120, surgeEvery: [3.0, 4.4],
    kg: [4.5, 11.0], coinsPerKg: 80, rarity: 0.1, lures: { worm: 1.3, spinner: 0.4, jig: 1.5, frog: 0.5 },
    look: { length: 152, girth: 0.46, body: '#4a5548', belly: '#b8bfa4', fin: '#333f33', pattern: 'mottle', tail: 'fan', whiskers: true, broadHead: true },
    note: 'Older than the dock. If the line goes heavy and slow, that is him.',
  },
];

export const speciesById = (id) => SPECIES.find((s) => s.id === id);
export const spotById = (id) => SPOTS.find((s) => s.id === id);

// Lures are chosen, not consumed. Each fishes a depth naturally and flatters
// different species, so swapping lure is a real decision, not a skin.
export const LURES = [
  { id: 'worm', name: 'Garden Worm', depthBias: 0.55, price: 0, blurb: 'Honest bait. Everything nibbles, nothing hurries.' },
  { id: 'spinner', name: 'Copper Spinner', depthBias: 0.35, price: 45, blurb: 'Flash and flutter. Trout and dace cannot resist.' },
  { id: 'jig', name: 'Glow Jig', depthBias: 0.8, price: 80, blurb: 'Sinks deep, glows faint. For the hole and its tenants.' },
  { id: 'frog', name: 'Pad Frog', depthBias: 0.15, price: 60, blurb: 'Skitters on top. Bass hear it coming.' },
];

// Shop rows. Rods and line are tiered upgrades; the thermos buys daylight,
// which is the scarcest currency on the lake.
export const ROD_TIERS = [
  { name: 'Cane Pole', cast: 0.82, tolerance: 0.85, price: 0 },
  { name: 'Willow Rod', cast: 0.94, tolerance: 1.0, price: 70 },
  { name: 'Carbon Ledger Rod', cast: 1.08, tolerance: 1.18, price: 160 },
  { name: 'Glasswater Special', cast: 1.2, tolerance: 1.38, price: 320 },
];
export const LINE_TIERS = [
  { name: 'Twine Line', strength: 0.82, price: 0 },
  { name: 'Braided Line', strength: 1.0, price: 55 },
  { name: 'Silk-core Line', strength: 1.22, price: 140 },
  { name: 'Moonwire Line', strength: 1.45, price: 280 },
];
export const THERMOS_PRICE = 35;
export const THERMOS_MINUTES = 45;
export const NET_PRICE = 90;
