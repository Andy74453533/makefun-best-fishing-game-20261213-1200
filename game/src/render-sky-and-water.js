// Sky, light and water: the mood of the lake. Palettes blend as the clock
// advances so dawn gold slides into midday blue and down into dusk ember.
// Underwater is a cross-section — you fish a visible world, not a mystery.

import { makeRng, clamp, lerp } from './seeded-random.js';
import { VIEW, DAY_PHASES, PALETTES, SPOTS } from './species-and-spots.js';
import { phase } from './lake-state.js';

const W = VIEW.width;
const H = VIEW.height;
const WL = VIEW.waterline;

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
export function mixColor(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const c = ca.map((v, i) => Math.round(lerp(v, cb[i], t)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
export function withAlpha(hex, alpha) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

// Blend the current phase palette toward the next as its hour approaches.
export function currentPalette(lake) {
  const minutes = lake.minutes;
  let index = 0;
  for (let i = 0; i < DAY_PHASES.length; i++) if (minutes >= DAY_PHASES[i].from) index = i;
  const current = PALETTES[DAY_PHASES[index].id];
  const nextPhase = DAY_PHASES[index + 1];
  if (!nextPhase) return current;
  const span = nextPhase.from - DAY_PHASES[index].from;
  const t = clamp((minutes - DAY_PHASES[index].from) / span, 0, 1);
  const blend = clamp((t - 0.55) / 0.45, 0, 1); // hold, then slide
  const next = PALETTES[nextPhase.id];
  const out = {};
  for (const key of Object.keys(current)) {
    out[key] = typeof current[key] === 'number'
      ? lerp(current[key], next[key], blend)
      : mixColor(current[key], next[key], blend);
  }
  return out;
}

// Fixed scenery scatter, seeded once so the shoreline never rearranges itself.
const sceneryRng = makeRng(20261213);
const STARS = Array.from({ length: 70 }, () => ({
  x: sceneryRng() * W, y: sceneryRng() * 300, r: 0.8 + sceneryRng() * 1.6, tw: sceneryRng() * 9,
}));
const CLOUDS = Array.from({ length: 7 }, (_, i) => ({
  x: sceneryRng() * W, y: 46 + sceneryRng() * 150, s: 0.7 + sceneryRng() * 1.1, speed: 2 + i * 0.7,
}));
const FAR_TREES = Array.from({ length: 46 }, () => ({
  x: 300 + sceneryRng() * 980, h: 26 + sceneryRng() * 44, w: 14 + sceneryRng() * 16,
}));
const REEDS = Array.from({ length: 60 }, () => ({
  x: 400 + sceneryRng() * 250, h: 40 + sceneryRng() * 66, lean: (sceneryRng() - 0.5) * 14, head: sceneryRng() < 0.4,
}));
const LILIES = Array.from({ length: 16 }, () => ({
  x: 640 + sceneryRng() * 220, y: WL + 4 + sceneryRng() * 16, r: 13 + sceneryRng() * 17,
  flower: sceneryRng() < 0.35, rot: sceneryRng() * 6.28,
}));
const ROCKS = Array.from({ length: 26 }, () => ({
  x: 350 + sceneryRng() * 900, y: VIEW.lakebed + sceneryRng() * 22, r: 8 + sceneryRng() * 26,
}));
const PLANTS = Array.from({ length: 34 }, () => ({
  x: 370 + sceneryRng() * 880, h: 40 + sceneryRng() * 110, sway: sceneryRng() * 9,
}));
const GLINTS = Array.from({ length: 90 }, () => ({
  x: 330 + sceneryRng() * 930, y: WL + 3 + sceneryRng() * 26, len: 8 + sceneryRng() * 30, ph: sceneryRng() * 9,
}));

export function sunPosition(lake) {
  const t = clamp((lake.minutes - 330) / (1230 - 330), 0, 1);
  return { x: lerp(210, 1090, t), y: WL - 26 - Math.sin(t * Math.PI) * 268, t };
}

function drawSky(ctx, lake, pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, WL);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.62, pal.skyMid);
  grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WL + 2);

  const phaseId = phase(lake).id;
  if (phaseId === 'dawn' || phaseId === 'dusk') {
    ctx.fillStyle = '#ffffff';
    for (const star of STARS) {
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(lake.time * 0.7 + star.tw));
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const sun = sunPosition(lake);
  const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 190);
  glow.addColorStop(0, withAlpha('#fff6d8', 0.85 * pal.glow));
  glow.addColorStop(0.35, withAlpha('#ffd9a0', 0.35 * pal.glow));
  glow.addColorStop(1, 'rgba(255,217,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sun.x - 200, sun.y - 200, 400, 400);
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sun.x, sun.y, 30, 0, 6.29);
  ctx.fill();

  // Clouds drift with the same wind that pushes your cast.
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  for (const cloud of CLOUDS) {
    const x = ((cloud.x + lake.time * (cloud.speed + lake.wind * 9)) % (W + 260)) - 130;
    ctx.globalAlpha = 0.38;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -14, 26]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx * cloud.s, cloud.y + dy * cloud.s, r * cloud.s, r * 0.52 * cloud.s, 0, 0, 6.29);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Birds heading home at dusk, out at dawn.
  if (phaseId === 'dawn' || phaseId === 'dusk' || phaseId === 'morning') {
    ctx.strokeStyle = 'rgba(30,45,55,0.75)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      const bx = ((lake.time * 26 + i * 150) % (W + 200)) - 100;
      const by = 92 + i * 17 + Math.sin(lake.time * 1.3 + i * 2) * 7;
      const flap = Math.sin(lake.time * 7 + i * 1.7) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 11, by + flap);
      ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap);
      ctx.stroke();
    }
  }
}

function drawHills(ctx, lake, pal) {
  // Far ridge.
  ctx.fillStyle = pal.hillsFar;
  ctx.beginPath();
  ctx.moveTo(0, WL);
  ctx.lineTo(0, 330);
  ctx.quadraticCurveTo(240, 252, 470, 318);
  ctx.quadraticCurveTo(720, 238, 950, 312);
  ctx.quadraticCurveTo(1130, 262, W, 322);
  ctx.lineTo(W, WL);
  ctx.closePath();
  ctx.fill();
  // Near shore with a treeline.
  ctx.fillStyle = pal.hillsNear;
  ctx.beginPath();
  ctx.moveTo(280, WL);
  ctx.quadraticCurveTo(560, 356, 850, 392);
  ctx.quadraticCurveTo(1080, 362, W, 398);
  ctx.lineTo(W, WL);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = pal.trees;
  for (const tree of FAR_TREES) {
    const baseY = 404 - Math.sin((tree.x - 280) / 1000 * Math.PI) * 26;
    ctx.beginPath();
    ctx.moveTo(tree.x - tree.w / 2, baseY);
    ctx.lineTo(tree.x, baseY - tree.h);
    ctx.lineTo(tree.x + tree.w / 2, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(tree.x - 2, baseY - 4, 4, 8);
  }
}

function drawUnderwater(ctx, lake, pal) {
  const grad = ctx.createLinearGradient(0, WL, 0, H);
  grad.addColorStop(0, pal.waterMid);
  grad.addColorStop(0.45, mixColor(typeof pal.waterMid === 'string' && pal.waterMid[0] === '#' ? pal.waterMid : '#3f7f96', '#1c4a5a', 0.45));
  grad.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, WL, W, H - WL);

  // Sun shafts slanting through the water.
  const sun = sunPosition(lake);
  ctx.save();
  ctx.globalAlpha = 0.1 + pal.glow * 0.08;
  ctx.fillStyle = '#fff2c8';
  for (let i = 0; i < 6; i++) {
    const x = sun.x - 260 + i * 105 + Math.sin(lake.time * 0.4 + i) * 12;
    ctx.beginPath();
    ctx.moveTo(x, WL);
    ctx.lineTo(x + 42, WL);
    ctx.lineTo(x + 130, H);
    ctx.lineTo(x + 40, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // The deep hole: a darker bowl you can aim your courage at.
  const hole = ctx.createRadialGradient(1120, 700, 20, 1120, 700, 230);
  hole.addColorStop(0, 'rgba(4,18,28,0.62)');
  hole.addColorStop(1, 'rgba(4,18,28,0)');
  ctx.fillStyle = hole;
  ctx.fillRect(880, 470, 400, 330);

  // Fallen tree trunk and branches in the snag spot.
  ctx.strokeStyle = '#3a2d20';
  ctx.lineCap = 'round';
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(872, WL + 6);
  ctx.quadraticCurveTo(950, 520, 1046, 612);
  ctx.stroke();
  ctx.lineWidth = 8;
  for (const [x1, y1, x2, y2] of [[920, 486, 884, 560], [972, 540, 1006, 620], [1010, 580, 966, 656], [946, 512, 1018, 500]]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2 + 12, (y1 + y2) / 2, x2, y2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(90,120,80,0.8)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const x = 900 + i * 17;
    const y = 500 + i * 13;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.sin(lake.time + i) * 7, y + 34, x + 4, y + 62);
    ctx.stroke();
  }

  // Lakebed, rocks and weed.
  ctx.fillStyle = '#274b43';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, VIEW.lakebed + 14);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, VIEW.lakebed + Math.sin(x * 0.011) * 9);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3d5c55';
  for (const rock of ROCKS) {
    ctx.beginPath();
    ctx.ellipse(rock.x, rock.y, rock.r, rock.r * 0.55, 0, Math.PI, 6.29);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(70,150,110,0.75)';
  ctx.lineWidth = 4;
  for (const plant of PLANTS) {
    const sway = Math.sin(lake.time * 0.9 + plant.sway) * 9;
    ctx.beginPath();
    ctx.moveTo(plant.x, VIEW.lakebed + 16);
    ctx.quadraticCurveTo(plant.x + sway, VIEW.lakebed - plant.h * 0.55, plant.x + sway * 1.7, VIEW.lakebed - plant.h);
    ctx.stroke();
  }

  // Bubbles.
  ctx.strokeStyle = 'rgba(220,245,250,0.65)';
  ctx.lineWidth = 1.4;
  for (const b of lake.bubbles) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, 6.29);
    ctx.stroke();
  }
}

function drawSurface(ctx, lake, pal) {
  // Bright surface band with sun glints.
  const grad = ctx.createLinearGradient(0, WL - 3, 0, WL + 30);
  grad.addColorStop(0, pal.waterTop);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.globalAlpha = 0.75;
  ctx.fillRect(0, WL - 3, W, 34);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(255,250,230,0.8)';
  ctx.lineWidth = 2;
  const sun = sunPosition(lake);
  for (const glint of GLINTS) {
    const nearSun = Math.max(0, 1 - Math.abs(glint.x - sun.x) / 520);
    ctx.globalAlpha = (0.14 + nearSun * 0.6) * (0.6 + 0.4 * Math.sin(lake.time * 2.4 + glint.ph));
    const x = glint.x + Math.sin(lake.time * 0.8 + glint.ph) * 7;
    ctx.beginPath();
    ctx.moveTo(x, glint.y);
    ctx.lineTo(x + glint.len, glint.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Wavelets along the waterline.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let x = 300; x <= W; x += 14) {
    const y = WL + Math.sin(x * 0.045 + lake.time * 2.1) * 2.2;
    if (x === 300) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Lily pads with the odd flower.
  for (const pad of LILIES) {
    ctx.fillStyle = '#3e7d46';
    ctx.beginPath();
    ctx.ellipse(pad.x, pad.y, pad.r, pad.r * 0.34, 0, pad.rot, pad.rot + 5.5);
    ctx.lineTo(pad.x, pad.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(120,200,120,0.5)';
    ctx.beginPath();
    ctx.ellipse(pad.x - pad.r * 0.25, pad.y - 2, pad.r * 0.55, pad.r * 0.16, 0, 0, 6.29);
    ctx.fill();
    if (pad.flower) {
      ctx.fillStyle = '#f6b8d0';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * 6.28;
        ctx.beginPath();
        ctx.ellipse(pad.x + Math.cos(a) * 5, pad.y - 5 + Math.sin(a) * 2.4, 5.5, 3.4, a, 0, 6.29);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(pad.x, pad.y - 5, 3.2, 0, 6.29);
      ctx.fill();
    }
  }

  // Reeds at the shallows, swaying in the cast-pushing wind.
  ctx.lineCap = 'round';
  for (const reed of REEDS) {
    const sway = Math.sin(lake.time * 1.1 + reed.x * 0.05) * 4 + lake.wind * 9;
    ctx.strokeStyle = '#2f6b45';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(reed.x, WL + 26);
    ctx.quadraticCurveTo(reed.x + reed.lean * 0.4, WL - reed.h * 0.55, reed.x + reed.lean + sway, WL - reed.h);
    ctx.stroke();
    if (reed.head) {
      ctx.strokeStyle = '#7a4a26';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(reed.x + reed.lean + sway, WL - reed.h);
      ctx.lineTo(reed.x + reed.lean + sway + 2, WL - reed.h - 17);
      ctx.stroke();
    }
  }
}

// Highlight column for the chosen spot so aim reads at thumbnail size.
function drawSpotZone(ctx, lake) {
  if (!['aim', 'charge'].includes(lake.mode) || lake.overlay) return;
  const s = SPOTS[lake.spotIndex];
  const grad = ctx.createLinearGradient(0, WL, 0, H);
  grad.addColorStop(0, 'rgba(255,230,150,0.20)');
  grad.addColorStop(1, 'rgba(255,230,150,0.02)');
  ctx.fillStyle = grad;
  ctx.fillRect(s.castMin, WL, s.castMax - s.castMin, H - WL);
  ctx.strokeStyle = 'rgba(255,230,150,0.55)';
  ctx.setLineDash([7, 8]);
  ctx.lineWidth = 2;
  ctx.strokeRect(s.castMin, WL + 2, s.castMax - s.castMin, H - WL - 4);
  ctx.setLineDash([]);
}

export function drawLake(ctx, lake) {
  const pal = currentPalette(lake);
  drawSky(ctx, lake, pal);
  drawHills(ctx, lake, pal);
  drawUnderwater(ctx, lake, pal);
  drawSpotZone(ctx, lake);
  drawSurface(ctx, lake, pal);
  return pal;
}

export function drawRipplesAndParticles(ctx, lake) {
  for (const r of lake.ripples) {
    const t = r.age / r.life;
    ctx.strokeStyle = `rgba(255,255,255,${0.75 * (1 - t)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 8 + t * 74 * r.strength, (8 + t * 74 * r.strength) * 0.26, 0, 0, 6.29);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 4 + t * 42 * r.strength, (4 + t * 42 * r.strength) * 0.26, 0, 0, 6.29);
    ctx.stroke();
  }
  for (const p of lake.particles) {
    ctx.globalAlpha = clamp(1 - p.age / p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
