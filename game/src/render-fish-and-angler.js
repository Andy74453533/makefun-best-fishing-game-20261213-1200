// Fish that look like their species, the angler on the dock, and the line
// that connects them — sagging when slack, singing straight under tension,
// the rod bending with the same number the fight simulation uses.

import { clamp, lerp } from './seeded-random.js';
import { VIEW, ANGLER } from './species-and-spots.js';
import { rodTip, rodBend } from './cast-and-fight.js';
import { depthToY } from './fish-behaviour.js';

const WL = VIEW.waterline;

// Draw one fish centred at (x, y), facing `dir` (+1 right, -1 left).
// `scale` multiplies the species' drawn length; `thrash` adds fight wobble.
export function drawFish(ctx, fish, x, y, { scale = 1, dir = null, thrash = 0, alpha = 1 } = {}) {
  const look = fish.species.look;
  const L = look.length * fish.sizeScale * scale;
  const H = L * look.girth;
  const facing = dir ?? fish.dir;
  const wag = Math.sin(fish.swimPhase * 2.4) * (0.1 + thrash * 0.22);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.rotate(wag * 0.35 + thrash * Math.sin(fish.swimPhase * 5.2) * 0.16);

  const noseX = L * 0.5;
  const tailBaseX = -L * 0.34;
  const jawDrop = look.longJaw ? H * 0.1 : 0;

  // Tail fin behind the body.
  ctx.fillStyle = look.fin;
  ctx.save();
  ctx.translate(tailBaseX, 0);
  ctx.rotate(wag);
  ctx.beginPath();
  if (look.tail === 'fork') {
    ctx.moveTo(0, 0);
    ctx.lineTo(-L * 0.24, -H * 0.62);
    ctx.quadraticCurveTo(-L * 0.13, 0, -L * 0.24, H * 0.62);
    ctx.closePath();
  } else if (look.tail === 'veil') {
    ctx.moveTo(0, -H * 0.2);
    ctx.quadraticCurveTo(-L * 0.34, -H * 0.75, -L * 0.3, 0);
    ctx.quadraticCurveTo(-L * 0.34, H * 0.75, 0, H * 0.2);
    ctx.closePath();
  } else { // fan
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-L * 0.26, -H * 0.55, -L * 0.22, 0);
    ctx.quadraticCurveTo(-L * 0.26, H * 0.55, 0, 0);
    ctx.closePath();
  }
  ctx.globalAlpha = alpha * 0.92;
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = alpha;

  // Body silhouette.
  const bodyPath = new Path2D();
  bodyPath.moveTo(noseX, jawDrop);
  bodyPath.quadraticCurveTo(L * 0.18, -H * 0.58, tailBaseX, -H * 0.16);
  bodyPath.quadraticCurveTo(tailBaseX - L * 0.04, 0, tailBaseX, H * 0.16);
  bodyPath.quadraticCurveTo(L * 0.14, H * 0.6, noseX, jawDrop + H * 0.08);
  bodyPath.closePath();

  const grad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
  grad.addColorStop(0, look.body);
  grad.addColorStop(0.72, look.body);
  grad.addColorStop(1, look.belly);
  ctx.fillStyle = grad;
  ctx.fill(bodyPath);

  // Pattern, clipped to the body.
  ctx.save();
  ctx.clip(bodyPath);
  ctx.globalAlpha = alpha * 0.5;
  if (look.pattern === 'bars') {
    ctx.fillStyle = '#5a3a1a';
    for (let i = 0; i < 5; i++) {
      const bx = L * 0.3 - i * L * 0.15;
      ctx.beginPath();
      ctx.ellipse(bx, 0, L * 0.035, H * 0.55, 0.16, 0, 6.29);
      ctx.fill();
    }
  } else if (look.pattern === 'stripe') {
    ctx.fillStyle = '#5f7d8c';
    ctx.fillRect(-L * 0.4, -H * 0.09, L * 0.85, H * 0.18);
  } else if (look.pattern === 'spots' || look.pattern === 'beans') {
    ctx.fillStyle = look.pattern === 'spots' ? '#c65f2e' : '#e8e4b8';
    const rows = look.pattern === 'spots' ? 4 : 3;
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < 7; i++) {
        const px = L * 0.36 - i * L * 0.11 + (r % 2) * L * 0.05;
        const py = -H * 0.32 + r * H * 0.21;
        ctx.beginPath();
        ctx.ellipse(px, py, look.pattern === 'spots' ? L * 0.022 : L * 0.045, H * 0.07, 0.3, 0, 6.29);
        ctx.fill();
      }
    }
  } else if (look.pattern === 'mottle') {
    ctx.fillStyle = 'rgba(30,45,28,0.55)';
    for (let i = 0; i < 9; i++) {
      const px = L * 0.34 - (i % 5) * L * 0.16;
      const py = (Math.floor(i / 5) - 0.5) * H * 0.42;
      ctx.beginPath();
      ctx.ellipse(px, py, L * 0.07, H * 0.16, i * 0.7, 0, 6.29);
      ctx.fill();
    }
  } else if (look.pattern === 'scales') {
    ctx.strokeStyle = 'rgba(90,75,45,0.55)';
    ctx.lineWidth = 1.6;
    for (let r = 0; r < 4; r++) {
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(L * 0.36 - i * L * 0.1, -H * 0.3 + r * H * 0.2, L * 0.055, 0.2, 2.9);
        ctx.stroke();
      }
    }
  } else if (look.pattern === 'moon') {
    ctx.fillStyle = 'rgba(232,161,60,0.85)';
    ctx.beginPath();
    ctx.arc(L * 0.05, -H * 0.05, H * 0.2, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = look.body;
    ctx.beginPath();
    ctx.arc(L * 0.05 + H * 0.11, -H * 0.1, H * 0.17, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.arc(L * 0.36 - (i % 6) * L * 0.13, -H * 0.3 + Math.floor(i / 6) * H * 0.5, 1.8, 0, 6.29);
      ctx.fill();
    }
  }
  // Belly sheen.
  ctx.globalAlpha = alpha * 0.35;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(L * 0.05, H * 0.3, L * 0.34, H * 0.2, 0, 0, 6.29);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = alpha;

  // Dorsal fin.
  ctx.fillStyle = look.fin;
  ctx.beginPath();
  ctx.moveTo(L * 0.14, -H * 0.44);
  ctx.quadraticCurveTo(-L * 0.02, -H * 0.78, -L * 0.2, -H * 0.3);
  ctx.quadraticCurveTo(-L * 0.02, -H * 0.38, L * 0.14, -H * 0.44);
  ctx.fill();
  // Pectoral fin, rowing.
  ctx.save();
  ctx.translate(L * 0.2, H * 0.18);
  ctx.rotate(0.5 + Math.sin(fish.swimPhase * 2.4) * 0.45);
  ctx.beginPath();
  ctx.ellipse(-L * 0.06, 0, L * 0.09, H * 0.13, 0.4, 0, 6.29);
  ctx.fill();
  ctx.restore();

  // Gill curve and eye.
  ctx.strokeStyle = 'rgba(20,30,30,0.45)';
  ctx.lineWidth = Math.max(1.6, L * 0.016);
  ctx.beginPath();
  ctx.arc(L * 0.3, 0, H * 0.34, -1.1, 1.1);
  ctx.stroke();
  const eyeX = look.broadHead ? L * 0.34 : L * 0.38;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX, -H * 0.14, Math.max(3, L * 0.045), 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#14202a';
  ctx.beginPath();
  ctx.arc(eyeX + L * 0.012, -H * 0.14, Math.max(1.8, L * 0.026), 0, 6.29);
  ctx.fill();

  // Mouth, teeth, whiskers.
  ctx.strokeStyle = 'rgba(20,30,30,0.65)';
  ctx.lineWidth = Math.max(1.6, L * 0.015);
  ctx.beginPath();
  ctx.moveTo(noseX, jawDrop + H * 0.05);
  ctx.quadraticCurveTo(noseX - L * 0.09, jawDrop + H * 0.12, noseX - L * 0.15, jawDrop + H * 0.04);
  ctx.stroke();
  if (look.teeth) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 5; i++) {
      const tx = noseX - i * L * 0.028;
      ctx.beginPath();
      ctx.moveTo(tx, jawDrop + H * 0.06);
      ctx.lineTo(tx - L * 0.012, jawDrop + H * 0.17);
      ctx.lineTo(tx - L * 0.024, jawDrop + H * 0.06);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (look.whiskers) {
    ctx.strokeStyle = 'rgba(240,238,220,0.9)';
    ctx.lineWidth = Math.max(1.6, L * 0.014);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(noseX - L * 0.02, jawDrop + H * 0.08);
      ctx.quadraticCurveTo(noseX + L * 0.12, jawDrop + s * H * 0.3, noseX + L * 0.2, jawDrop + s * H * 0.42);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawAllFish(ctx, lake) {
  for (const fish of lake.fish) {
    if (fish.state === 'hooked') continue; // drawn with the line, on top
    const y = depthToY(fish.depth) + Math.sin(fish.swimPhase) * 3;
    const interested = fish.state === 'approach' || fish.state === 'inspect';
    drawFish(ctx, fish, fish.x, y, { alpha: interested ? 1 : 0.88 });
    if (interested && lake.mode === 'wait') {
      ctx.fillStyle = 'rgba(255,244,200,0.95)';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', fish.x, y - fish.species.look.length * fish.sizeScale * 0.42);
    }
  }
}

// Dock, bucket, lantern and the angler leaning into the rod's bend.
export function drawDockAndAngler(ctx, lake) {
  const bend = rodBend(lake);
  // Dock planks.
  ctx.fillStyle = '#6e4f33';
  ctx.fillRect(0, ANGLER.dockY - 12, 330, 14);
  ctx.fillStyle = '#7d5c3d';
  for (let x = 6; x < 330; x += 44) ctx.fillRect(x, ANGLER.dockY - 12, 38, 5);
  ctx.fillStyle = '#4c3623';
  for (const px of [36, 150, 292]) ctx.fillRect(px, ANGLER.dockY, 13, 120);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (const px of [42, 156, 298]) {
    ctx.beginPath();
    ctx.ellipse(px, WL + 8, 22 + Math.sin(lake.time * 1.6 + px) * 4, 5, 0, 0, 6.29);
    ctx.stroke();
  }
  // Bucket and tackle box: the day's small economy.
  ctx.fillStyle = '#b0483a';
  ctx.beginPath();
  ctx.moveTo(96, ANGLER.dockY - 40);
  ctx.lineTo(138, ANGLER.dockY - 40);
  ctx.lineTo(132, ANGLER.dockY - 12);
  ctx.lineTo(102, ANGLER.dockY - 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8c382d';
  ctx.fillRect(94, ANGLER.dockY - 45, 46, 7);
  ctx.fillStyle = '#33566b';
  ctx.fillRect(148, ANGLER.dockY - 34, 52, 22);
  ctx.fillStyle = '#e8c96a';
  ctx.fillRect(168, ANGLER.dockY - 40, 12, 7);
  // Lantern, lit when the light is low.
  const lanternGlow = lake.minutes < 480 || lake.minutes > 1080;
  if (lanternGlow) {
    const g = ctx.createRadialGradient(66, ANGLER.dockY - 66, 2, 66, ANGLER.dockY - 66, 74);
    g.addColorStop(0, 'rgba(255,214,130,0.75)');
    g.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, ANGLER.dockY - 150, 150, 160);
  }
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(58, ANGLER.dockY - 84, 16, 30);
  ctx.fillStyle = lanternGlow ? '#ffd982' : '#9db4bd';
  ctx.fillRect(61, ANGLER.dockY - 79, 10, 19);

  // The angler: boots, waders, jacket, hat — leaning with the bend.
  const ax = ANGLER.x;
  const ay = ANGLER.dockY - 12;
  const lean = bend * 13;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2e4038';
  ctx.lineWidth = 13;
  ctx.beginPath(); // legs
  ctx.moveTo(ax - 4, ay - 52);
  ctx.lineTo(ax - 14, ay - 2);
  ctx.moveTo(ax + 6, ay - 52);
  ctx.lineTo(ax + 20, ay - 2);
  ctx.stroke();
  ctx.strokeStyle = '#1c2622';
  ctx.lineWidth = 8;
  ctx.beginPath(); // boots
  ctx.moveTo(ax - 20, ay - 2); ctx.lineTo(ax - 6, ay - 2);
  ctx.moveTo(ax + 14, ay - 2); ctx.lineTo(ax + 30, ay - 2);
  ctx.stroke();
  // Torso.
  ctx.fillStyle = '#c65f2e';
  ctx.beginPath();
  ctx.moveTo(ax - 17, ay - 48);
  ctx.quadraticCurveTo(ax - 20 + lean, ay - 92, ax - 6 + lean, ay - 104);
  ctx.lineTo(ax + 16 + lean, ay - 102);
  ctx.quadraticCurveTo(ax + 22, ay - 72, ax + 17, ay - 48);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a34c22';
  ctx.fillRect(ax - 17, ay - 58, 34, 7); // belt
  // Head and hat.
  ctx.fillStyle = '#e0aa7e';
  ctx.beginPath();
  ctx.arc(ax + 6 + lean, ay - 118, 13, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(ax + 6 + lean, ay - 127, 24, 6, -0.06, 0, 6.29);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(ax + 6 + lean, ay - 132, 13, 8, 0, Math.PI, 6.29);
  ctx.fill();
  // Arms reaching to the rod grip.
  ctx.strokeStyle = '#c65f2e';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(ax + 12 + lean, ay - 96);
  ctx.quadraticCurveTo(ax + 30, ay - 88, ANGLER.handX - 6, ANGLER.handY + 6);
  ctx.moveTo(ax + 8 + lean, ay - 88);
  ctx.quadraticCurveTo(ax + 26, ay - 76, ANGLER.handX + 12, ANGLER.handY + 2);
  ctx.stroke();
  ctx.fillStyle = '#e0aa7e';
  ctx.beginPath();
  ctx.arc(ANGLER.handX - 4, ANGLER.handY + 5, 6.5, 0, 6.29);
  ctx.arc(ANGLER.handX + 14, ANGLER.handY + 1, 6.5, 0, 6.29);
  ctx.fill();

  drawRod(ctx, lake);
}

function drawRod(ctx, lake) {
  const tip = rodTip(lake);
  const bend = rodBend(lake);
  const gripX = ANGLER.handX - 14;
  const gripY = ANGLER.handY + 12;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(gripX - 16, gripY + 8);
  ctx.lineTo(ANGLER.handX + 22, ANGLER.handY - 4);
  ctx.stroke();
  // Blank: a quadratic that bows further as tension climbs.
  const midX = lerp(ANGLER.handX + 22, tip.x, 0.52);
  const midY = lerp(ANGLER.handY - 4, tip.y, 0.52) - 26 + bend * 44;
  ctx.strokeStyle = '#6e4a2a';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(ANGLER.handX + 22, ANGLER.handY - 4);
  ctx.quadraticCurveTo(midX, midY, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = '#8a6238';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lerp(ANGLER.handX + 22, tip.x, 0.55), lerp(ANGLER.handY - 4, tip.y, 0.55) - 8 + bend * 20);
  ctx.quadraticCurveTo(lerp(midX, tip.x, 0.6), lerp(midY, tip.y, 0.6), tip.x, tip.y);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = '#2c3844';
  ctx.beginPath();
  ctx.arc(ANGLER.handX + 4, ANGLER.handY + 16, 10, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#c8d4da';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(ANGLER.handX + 4, ANGLER.handY + 16, 6.5, lake.time * (lake.mode === 'fight' ? 9 : 0), lake.time * (lake.mode === 'fight' ? 9 : 0) + 4.2);
  ctx.stroke();
}

// Line from rod tip to bobber/lure/fish. Sag is the slack made visible.
export function drawLineAndTackle(ctx, lake) {
  const cast = lake.cast;
  if (!cast || lake.mode === 'aim' || lake.mode === 'charge' || lake.mode === 'title' || lake.mode === 'summary') {
    if (lake.mode === 'aim' || lake.mode === 'charge') drawAimMarker(ctx, lake);
    return;
  }
  const tip = rodTip(lake);
  const tension = lake.mode === 'fight' ? cast.tension : lake.mode === 'bite' ? 55 : 16;
  const sag = clamp(64 - tension * 0.62, 2, 64);

  if (lake.mode === 'fly') {
    ctx.strokeStyle = 'rgba(250,250,240,0.9)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + cast.x) / 2, Math.min(tip.y, cast.y) - 30, cast.x, cast.y);
    ctx.stroke();
    drawLure(ctx, lake, cast.x, cast.y);
    return;
  }

  if (lake.mode === 'fight' || lake.mode === 'landed') {
    const fish = cast.fish ?? lake.landed?.fish;
    const fx = lake.mode === 'landed' ? 398 : fish.x;
    const fy = lake.mode === 'landed' ? WL - 66 : depthToY(fish.depth);
    ctx.strokeStyle = tension > 82 ? 'rgba(255,120,90,0.95)' : 'rgba(250,250,240,0.92)';
    ctx.lineWidth = tension > 82 ? 2.4 : 1.9;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + fx) / 2, (tip.y + fy) / 2 + sag, fx - fish.dir * fish.species.look.length * fish.sizeScale * 0.42, fy);
    ctx.stroke();
    drawFish(ctx, fish, fx, fy, {
      thrash: lake.mode === 'fight' ? 1 : 0.4,
      dir: lake.mode === 'landed' ? 1 : fish.dir,
      scale: lake.mode === 'landed' ? 1.15 : 1,
    });
    return;
  }

  // Waiting / bite: line to the bobber, then down to the lure.
  const dip = cast.bobberDip * 15;
  const bobY = WL + 1 + dip + Math.sin(lake.time * 2.2) * 1.6;
  ctx.strokeStyle = 'rgba(250,250,240,0.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + cast.x) / 2, (tip.y + bobY) / 2 + sag, cast.x, bobY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,248,250,0.55)';
  ctx.beginPath();
  ctx.moveTo(cast.x, bobY + 4);
  ctx.lineTo(cast.x + Math.sin(lake.time * 1.7) * 5, cast.y);
  ctx.stroke();
  drawBobber(ctx, cast.x, bobY, cast.bobberDip);
  drawLure(ctx, lake, cast.x + Math.sin(lake.time * 1.7) * 5, cast.y);

  if (lake.mode === 'bite') {
    const pulse = 1 + Math.sin(lake.time * 16) * 0.16;
    ctx.save();
    ctx.translate(cast.x, bobY - 58);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffdf4d';
    ctx.strokeStyle = '#8c4a12';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, 6.29);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8c2b12';
    ctx.font = 'bold 38px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 2);
    ctx.restore();
  }
}

function drawBobber(ctx, x, y, dip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(x * 0.1) * 0.1 + dip * 0.35);
  ctx.fillStyle = '#e8e2d2';
  ctx.beginPath();
  ctx.ellipse(0, 2, 9, 11, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#d23c2a';
  ctx.beginPath();
  ctx.ellipse(0, -3, 9, 8, 0, Math.PI, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#5a3a1a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(0, -22);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(0, -24, 4, 0, 6.29);
  ctx.fill();
  ctx.restore();
}

function drawLure(ctx, lake, x, y) {
  const id = lake.lureId;
  ctx.save();
  ctx.translate(x, y);
  if (id === 'worm') {
    ctx.strokeStyle = '#b86a7a';
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const px = Math.sin(i * 1.3 + lake.time * 3) * 4;
      const py = i * 3.4;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (id === 'spinner') {
    ctx.rotate(Math.sin(lake.time * 9) * 0.7);
    ctx.fillStyle = '#d98a3c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 6, 0.5, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#f4c96a';
    ctx.beginPath();
    ctx.ellipse(-3, -2, 6, 2.6, 0.5, 0, 6.29);
    ctx.fill();
  } else if (id === 'jig') {
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 30);
    glow.addColorStop(0, 'rgba(150,255,190,0.85)');
    glow.addColorStop(1, 'rgba(150,255,190,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-32, -32, 64, 64);
    ctx.fillStyle = '#7de8a8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 11, 0.3, 0, 6.29);
    ctx.fill();
  } else { // frog
    ctx.fillStyle = '#4d8c3a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 8, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-6, -7, 3.6, 0, 6.29);
    ctx.arc(6, -7, 3.6, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#14202a';
    ctx.beginPath();
    ctx.arc(-6, -7, 1.8, 0, 6.29);
    ctx.arc(6, -7, 1.8, 0, 6.29);
    ctx.fill();
  }
  // Hook glint under every lure.
  ctx.strokeStyle = '#d8e2e8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(2, 13, 6, 0.4, 4.4);
  ctx.stroke();
  ctx.restore();
}

function drawAimMarker(ctx, lake) {
  const cast = lake.cast;
  if (!cast) return;
  const x = cast.aimX;
  const bob = Math.sin(lake.time * 3) * 3;
  ctx.strokeStyle = 'rgba(255,240,180,0.95)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(x, WL + 3, 26, 8, 0, 0, 6.29);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, WL - 34 + bob);
  ctx.lineTo(x - 9, WL - 16 + bob);
  ctx.lineTo(x + 9, WL - 16 + bob);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,217,77,0.95)';
  ctx.fill();
  // Dotted preview arc, pushed by the wind so gusts are a decision.
  const tip = rodTip(lake);
  const power = lake.mode === 'charge' ? cast.power : 0.62;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.setLineDash([3, 9]);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(
    (tip.x + x) / 2 + lake.wind * 40,
    Math.min(tip.y, WL) - 90 - power * 130,
    x + lake.wind * 46 * power,
    WL,
  );
  ctx.stroke();
  ctx.setLineDash([]);
}
