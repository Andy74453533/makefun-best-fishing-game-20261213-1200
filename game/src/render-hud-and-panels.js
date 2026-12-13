// Interface: the ledger made visible. Top bar (clock, coins, catch count),
// spot tabs, fight gauges, the catch log, the shop, help, title, landed card
// and the end-of-day summary. Panels stay at the edges so the water — where
// the game happens — is never covered for long.

import { clamp } from './seeded-random.js';
import { VIEW, SPOTS, clockLabel } from './species-and-spots.js';
import {
  phase, spot, lure, rod, line, dayCatches, dayCoins, shopRows,
} from './lake-state.js';
import { castHint } from './cast-and-fight.js';
import { isMuted } from './synth-audio.js';

const W = VIEW.width;
const INK = '#f4ecd8';
const PANEL = 'rgba(16,34,40,0.88)';
const PANEL_EDGE = 'rgba(232,201,106,0.65)';
const GOLD = '#e8c96a';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = PANEL) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, { size = 18, color = INK, align = 'left', font = 'Georgia, serif', weight = 'bold' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// Clickable regions, shared by drawing and by main.js hit-testing so a button
// is always exactly where it looks like it is.
export function hudButtons(lake) {
  const buttons = [
    { id: 'shop', x: 1012, y: 9, w: 82, h: 38, label: 'Shop B' },
    { id: 'log', x: 1102, y: 9, w: 74, h: 38, label: 'Log L' },
    { id: 'help', x: 1184, y: 9, w: 82, h: 38, label: 'Help H' },
  ];
  SPOTS.forEach((s, i) => {
    buttons.push({ id: `spot-${i}`, x: 316 + i * 238, y: 744, w: 228, h: 44, label: `${s.key} ${s.name}` });
  });
  if (lake.overlay === 'shop') {
    shopRows(lake).forEach((row, i) => {
      buttons.push({ id: `buy-${row.id}`, x: 226, y: 196 + i * 62, w: 470, h: 54, label: row.title, row });
    });
    buttons.push({ id: 'close-overlay', x: 1028, y: 104, w: 44, h: 40, label: '✕' });
  }
  if (lake.overlay === 'help') {
    buttons.push({ id: 'close-overlay', x: 1028, y: 104, w: 44, h: 40, label: '✕' });
  }
  return buttons;
}

function drawTopBar(ctx, lake) {
  ctx.fillStyle = 'rgba(12,28,34,0.88)';
  ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 56, W, 2.5);
  text(ctx, 'Glasswater Ledger', 18, 29, { size: 24, color: GOLD });
  const p = phase(lake);
  text(ctx, `Day ${lake.day} · ${clockLabel(lake.minutes)} ${p.label}`, 268, 29, { size: 20 });
  // Sun-arc progress: how much light is left.
  const t = clamp((lake.minutes - 330) / (lake.dayEnd - 330), 0, 1);
  ctx.strokeStyle = 'rgba(244,236,216,0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(560, 44, 30, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(560 - Math.cos(t * Math.PI) * 30, 44 - Math.sin(t * Math.PI) * 30, 6, 0, 6.29);
  ctx.fill();
  text(ctx, `◉ ${lake.coins} coins`, 616, 29, { size: 21, color: '#ffd94d' });
  text(ctx, `🐟 ${lake.log.length} caught`, 752, 29, { size: 19 });
  text(ctx, `${lure(lake).name}`, 1000, 29, { size: 15, color: '#bfe0d8', align: 'right' });
  for (const b of hudButtons(lake).slice(0, 3)) {
    roundRect(ctx, b.x, b.y, b.w, b.h, 9);
    ctx.fillStyle = (b.id === 'shop' && lake.overlay === 'shop') || (b.id === 'log' && lake.showLog)
      ? 'rgba(232,201,106,0.9)' : 'rgba(255,255,255,0.13)';
    ctx.fill();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, {
      size: 16, align: 'center',
      color: (b.id === 'shop' && lake.overlay === 'shop') || (b.id === 'log' && lake.showLog) ? '#20303a' : INK,
    });
  }
}

function drawSpotTabsAndHint(ctx, lake) {
  for (const b of hudButtons(lake).slice(3, 7)) {
    const index = Number(b.id.split('-')[1]);
    const active = index === lake.spotIndex;
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fillStyle = active ? 'rgba(232,201,106,0.94)' : 'rgba(12,28,34,0.78)';
    ctx.fill();
    ctx.strokeStyle = active ? '#fff2c8' : 'rgba(244,236,216,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + 23, { size: 18, align: 'center', color: active ? '#20303a' : INK });
  }
  // Gear line, bottom-left over the dock shadow.
  text(ctx, `${rod(lake).name} · ${line(lake).name}${lake.hasNet ? ' · Net' : ''}`,
    16, 754, { size: 13.5, color: 'rgba(244,236,216,0.85)' });
  text(ctx, `${lure(lake).name} · ${isMuted() ? 'muted (M)' : 'sound M'}`,
    16, 774, { size: 13.5, color: 'rgba(244,236,216,0.7)' });
  // Context hint pill (the title screen carries its own call to action).
  if (lake.mode === 'title' && !lake.overlay) return;
  const hint = lake.overlay ? 'Click a row to buy · B / Esc to close' : castHint(lake);
  ctx.font = 'bold 19px Georgia, serif';
  const w = ctx.measureText(hint).width + 44;
  panel(ctx, W / 2 - w / 2, 696, w, 40, lake.mode === 'bite' ? 'rgba(140,43,18,0.92)' : 'rgba(12,28,34,0.82)');
  text(ctx, hint, W / 2, 717, { size: 19, align: 'center', color: lake.mode === 'bite' ? '#ffe9a8' : INK });
  if (lake.message && lake.time < lake.messageUntil && lake.mode !== 'title') {
    ctx.font = 'italic bold 20px Georgia, serif';
    const mw = ctx.measureText(lake.message).width + 40;
    panel(ctx, W / 2 - mw / 2, 650, mw, 38, 'rgba(58,42,18,0.88)');
    text(ctx, lake.message, W / 2, 670, { size: 20, align: 'center', color: '#ffe9a8', weight: 'bold' });
  }
}

function bar(ctx, x, y, w, h, frac, fill, label, labelColor = INK) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(8,20,26,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,236,216,0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const fw = Math.max(0, (w - 4) * clamp(frac, 0, 1));
  if (fw > 2) {
    roundRect(ctx, x + 2, y + 2, fw, h - 4, (h - 4) / 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  text(ctx, label, x + w / 2, y + h / 2 + 1, { size: 16, align: 'center', color: labelColor });
}

function drawFightGauges(ctx, lake) {
  const cast = lake.cast;
  if (lake.mode !== 'fight' || !cast?.fish) return;
  const x = 372;
  const w = 520;
  panel(ctx, x - 16, 66, w + 32, 118, 'rgba(12,28,34,0.82)');
  const tensionColor = cast.tension > 82 ? '#ff5a3c' : cast.tension > 62 ? '#ffb03c' : '#7de8a8';
  const surgeLabel = cast.surgeState === 'surge' ? ' — SURGE! GIVE LINE!'
    : cast.surgeState === 'warn' ? ' — it turns…' : '';
  bar(ctx, x, 78, w, 30, cast.tension / 100, tensionColor,
    `LINE TENSION ${Math.round(cast.tension)}%${surgeLabel}`, cast.tension > 82 ? '#ffffff' : '#10222b');
  bar(ctx, x, 116, w, 24, cast.stamina / cast.maxStamina, '#5aa8d8',
    `FISH STAMINA · ${cast.distance.toFixed(1)} m from the dock`, '#ffffff');
  if (cast.slack > 0.04) {
    bar(ctx, x, 148, w, 22, cast.slack, '#ffdf4d', 'SLACK LINE — it is shaking the hook loose!', '#5a3a08');
  } else {
    text(ctx, cast.surgeState === 'surge' ? 'Release… let it run itself tired.'
      : cast.surgeState === 'warn' ? 'Get ready — release the moment it surges!' : 'Reel now, while it rests.',
      x + w / 2, 159, { size: 17, align: 'center', color: '#bfe0d8' });
  }
}

function drawChargeAndDepth(ctx, lake) {
  const cast = lake.cast;
  if (lake.mode === 'charge' && cast) {
    bar(ctx, 440, 612, 400, 30, cast.power,
      cast.power > 0.85 ? '#ff9a3c' : '#ffd94d', `CAST POWER ${Math.round(cast.power * 100)}%`, '#3a2a08');
  }
  if ((lake.mode === 'aim' || lake.mode === 'charge')) {
    const wind = lake.wind;
    const label = Math.abs(wind) < 0.18 ? 'Wind: calm' : `Wind: ${wind > 0 ? '→'.repeat(1 + Math.round(wind * 2)) : '←'.repeat(1 + Math.round(-wind * 2))}`;
    panel(ctx, 356, 66, 150, 36, 'rgba(12,28,34,0.75)');
    text(ctx, label, 431, 85, { size: 17, align: 'center' });
    panel(ctx, 356, 108, 330, 36, 'rgba(12,28,34,0.75)');
    text(ctx, `${spot(lake).name}: ${spot(lake).blurb}`, 371, 127, { size: 15.5 });
  }
  if (lake.mode === 'wait' && cast) {
    // Depth gauge: where the lure is working, W/S to move it.
    const x = 1236;
    const y0 = 150;
    const h = 420;
    panel(ctx, x - 14, y0 - 34, 52, h + 68, 'rgba(12,28,34,0.78)');
    text(ctx, 'DEPTH', x + 12, y0 - 16, { size: 13, align: 'center', color: GOLD });
    ctx.strokeStyle = 'rgba(244,236,216,0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 12, y0);
    ctx.lineTo(x + 12, y0 + h);
    ctx.stroke();
    const s = spot(lake);
    ctx.fillStyle = 'rgba(125,232,168,0.35)';
    ctx.fillRect(x, y0 + s.depthMin * h, 24, (s.depthMax - s.depthMin) * h);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(x + 12, y0 + cast.depth * h, 9, 0, 6.29);
    ctx.fill();
    text(ctx, 'W', x + 12, y0 + h + 18, { size: 14, align: 'center' });
    text(ctx, 'S', x + 12, y0 + h + 36, { size: 14, align: 'center' });
  }
}

export function drawCatchLog(ctx, lake, x = 958, y = 66, w = 306, rows = 6) {
  const catches = dayCatches(lake);
  const shown = catches.slice(-rows).reverse();
  const h = 92 + Math.max(1, shown.length) * 30;
  panel(ctx, x, y, w, h);
  text(ctx, `Catch Log — Day ${lake.day}`, x + 16, y + 24, { size: 19, color: GOLD });
  text(ctx, `${catches.length} fish · ${dayCoins(lake)} coins today`, x + 16, y + 50, { size: 16, color: '#bfe0d8' });
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 64);
  ctx.lineTo(x + w - 14, y + 64);
  ctx.stroke();
  if (!shown.length) {
    text(ctx, 'Nothing yet. The lake is patient.', x + 16, y + 86, { size: 16, color: '#bfe0d8' });
  }
  shown.forEach((c, i) => {
    const ry = y + 86 + i * 30;
    text(ctx, c.name.replace('Glasswater ', ''), x + 16, ry, { size: 16.5 });
    text(ctx, `${c.kg.toFixed(2)} kg`, x + w - 84, ry, { size: 15.5, color: '#bfe0d8', align: 'right' });
    text(ctx, `◉${c.coins}`, x + w - 16, ry, { size: 16.5, color: '#ffd94d', align: 'right' });
  });
  return h;
}

function drawShop(ctx, lake) {
  ctx.fillStyle = 'rgba(6,16,22,0.55)';
  ctx.fillRect(0, 0, W, VIEW.height);
  panel(ctx, 196, 88, 888, 606);
  text(ctx, 'The Tackle Ledger — Shop', 226, 126, { size: 30, color: GOLD });
  text(ctx, `◉ ${lake.coins} coins · gear changes the cast, the fight, and the hour`, 226, 160, { size: 18, color: '#bfe0d8' });
  const rows = shopRows(lake);
  rows.forEach((row, i) => {
    const y = 196 + i * 62;
    const afford = row.price !== null && lake.coins >= row.price;
    roundRect(ctx, 226, y, 470, 54, 10);
    ctx.fillStyle = afford ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.04)';
    ctx.fill();
    ctx.strokeStyle = afford ? PANEL_EDGE : 'rgba(244,236,216,0.22)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    text(ctx, row.icon, 244, y + 28, { size: 15, color: GOLD });
    text(ctx, row.title, 300, y + 19, { size: 18.5 });
    text(ctx, row.detail, 300, y + 41, { size: 13.5, color: '#bfe0d8', weight: 'normal' });
    text(ctx, row.price === null ? '—' : row.price === 0 ? 'tie on' : `◉ ${row.price}`,
      680, y + 28, { size: 19, align: 'right', color: afford ? '#ffd94d' : '#8aa4ac' });
  });
  // Right column: what the day was worth, in writing.
  drawCatchLog(ctx, lake, 724, 196, 330, 9);
  const best = lake.log.reduce((top, c) => (!top || c.coins > top.coins ? c : top), null);
  text(ctx, best ? `Best ever: ${best.name} ${best.kg.toFixed(2)} kg (◉${best.coins})` : 'Best ever: still out there.',
    724, 648, { size: 16, color: '#bfe0d8' });
  text(ctx, 'Q cycles lures you own · B closes', 226, 672, { size: 16, color: '#bfe0d8' });
  const close = hudButtons(lake).find((b) => b.id === 'close-overlay');
  if (close) text(ctx, '✕', close.x + close.w / 2, close.y + close.h / 2, { size: 26, align: 'center', color: GOLD });
}

function drawHelp(ctx, lake) {
  ctx.fillStyle = 'rgba(6,16,22,0.55)';
  ctx.fillRect(0, 0, W, VIEW.height);
  panel(ctx, 196, 88, 888, 606);
  text(ctx, 'How to fish Glasswater Lake', 226, 128, { size: 30, color: GOLD });
  const lines = [
    ['1 · Pick a spot', 'Keys 1–4 or click the tabs. Reeds are kind, the Deep Hole is not.'],
    ['2 · Cast', 'Aim with the mouse, hold Space/mouse to charge, release to cast. Wind drifts it.'],
    ['3 · Work the depth', 'W/S raise and sink the lure. Species keep to their own depth and hour.'],
    ['4 · Read the bite', 'Nibbles dip the bobber and mean "wait". The big dip and ! mean NOW.'],
    ['5 · Fight by reading', 'Hold to reel while it rests. Release through the surge or the line parts.'],
    ['', 'Never rest while it shakes its head — slack line shakes the hook free.'],
    ['6 · Sell & upgrade', 'Every catch is logged and sold. Spend coins in the shop (B): rod, line,'],
    ['', 'lures, a net, or tea that buys you 45 minutes past last light.'],
    ['The day', 'Each cast costs light. Dawn and dusk feed the best fish; noon is for bream.'],
    ['Keys', 'Q lure · L log · B shop · H help · M mute · P pause · R new day'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 182 + i * 46;
    if (head) text(ctx, head, 226, y, { size: 19, color: GOLD });
    text(ctx, body, 470, y, { size: 17.5, weight: 'normal' });
  });
  const close = hudButtons(lake).find((b) => b.id === 'close-overlay');
  if (close) text(ctx, '✕', close.x + close.w / 2, close.y + close.h / 2, { size: 26, align: 'center', color: GOLD });
}

function drawTitle(ctx, lake) {
  ctx.fillStyle = 'rgba(8,22,30,0.34)';
  ctx.fillRect(0, 56, W, VIEW.height - 56);
  text(ctx, 'Glasswater Ledger', W / 2, 150, { size: 76, align: 'center', color: '#fff6d8' });
  text(ctx, 'One lake, one dock, one day of light — and every fish written down.', W / 2, 202, { size: 23, align: 'center', color: INK });
  panel(ctx, 330, 478, 620, 168);
  const lines = [
    'Aim and charge a cast · work the lure to their depth',
    'Wait through the nibbles · strike on the true bite',
    'Reel while it rests · give line through the surge',
    'Log the catch, sell it, buy better gear, fish the dusk',
  ];
  lines.forEach((lineText, i) => text(ctx, lineText, W / 2, 512 + i * 34, { size: 20, align: 'center' }));
  const pulse = 0.75 + Math.sin(lake.time * 3.2) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'Click or press Space to start Day 1 at dawn', W / 2, 676, { size: 24, align: 'center', color: '#ffd94d' });
  ctx.globalAlpha = 1;
}

function drawLandedCard(ctx, lake) {
  if (lake.mode !== 'landed' || !lake.landed) return;
  const c = lake.landed;
  const t = clamp((lake.cast?.landedTimer ?? 0) / 0.35, 0, 1);
  const y = 96 + (1 - t) * -26;
  panel(ctx, 372, y, 536, 172, c.rare ? 'rgba(58,42,74,0.94)' : PANEL);
  text(ctx, c.rare ? '✦ A RARE CATCH ✦' : 'LANDED!', 640, y + 30, { size: 20, align: 'center', color: GOLD });
  text(ctx, c.name, 640, y + 66, { size: 36, align: 'center', color: '#fff6d8' });
  text(ctx, `${c.kg.toFixed(2)} kg · ${c.cm} cm · sold for ◉ ${c.coins}`, 640, y + 104, { size: 21, align: 'center', color: '#ffd94d' });
  text(ctx, c.note, 640, y + 138, { size: 16.5, align: 'center', color: '#bfe0d8', weight: 'normal' });
}

function drawSummary(ctx, lake) {
  if (lake.mode !== 'summary' || !lake.summary) return;
  const s = lake.summary;
  ctx.fillStyle = 'rgba(6,16,22,0.45)';
  ctx.fillRect(0, 56, W, VIEW.height - 56);
  panel(ctx, 340, 150, 600, 430);
  text(ctx, `Day ${s.day} — the ledger closes`, 640, 196, { size: 34, align: 'center', color: GOLD });
  const rows = [
    ['Fish landed', `${s.count}`],
    ['Species met', `${s.species}`],
    ['Coins earned today', `◉ ${s.coins}`],
    ['Best catch', s.best ? `${s.best.name} · ${s.best.kg.toFixed(2)} kg · ◉${s.best.coins}` : '—'],
    ['Escaped / snapped', `${s.escaped} / ${s.snapped}`],
    ['Purse for tomorrow', `◉ ${lake.coins}`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 252 + i * 44;
    text(ctx, k, 400, y, { size: 20, color: '#bfe0d8' });
    text(ctx, v, 880, y, { size: 21, align: 'right', color: INK });
  });
  text(ctx, 'Tomorrow the lake stocks rarer, heavier secrets.', 640, 532, { size: 18, align: 'center', color: '#bfe0d8', weight: 'normal' });
}

export function drawHud(ctx, lake) {
  drawTopBar(ctx, lake);
  if (lake.showLog && !lake.overlay && lake.mode !== 'title') drawCatchLog(ctx, lake);
  if (!lake.overlay) { drawFightGauges(ctx, lake); drawChargeAndDepth(ctx, lake); }
  drawLandedCard(ctx, lake);
  drawSummary(ctx, lake);
  if (lake.mode === 'title') drawTitle(ctx, lake);
  if (lake.overlay === 'shop') drawShop(ctx, lake);
  if (lake.overlay === 'help') drawHelp(ctx, lake);
  if (lake.paused) {
    ctx.fillStyle = 'rgba(6,16,22,0.5)';
    ctx.fillRect(0, 0, W, VIEW.height);
    text(ctx, 'Paused — P to resume', W / 2, 380, { size: 40, align: 'center', color: '#fff6d8' });
  }
  drawSpotTabsAndHint(ctx, lake);
}
