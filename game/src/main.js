// Boot and the frame loop. Wires input intents to the cast/fight simulation,
// handles panel buttons and shortcut keys, keeps the lake stocked, and draws
// scene -> fish -> angler/line -> HUD every frame. Screenshot scenes
// (?shot=cover&seed=7) freeze the simulation on a staged, honest frame.

import { VIEW, LURES } from './species-and-spots.js';
import { createLake, say, buyRow, updateJuice, daylight } from './lake-state.js';
import { createInput } from './input-controls.js';
import { stockLake, updateFish } from './fish-behaviour.js';
import { updateCast, ensureCast } from './cast-and-fight.js';
import { drawLake, drawRipplesAndParticles } from './render-sky-and-water.js';
import { drawAllFish, drawDockAndAngler, drawLineAndTackle } from './render-fish-and-angler.js';
import { drawHud, hudButtons } from './render-hud-and-panels.js';
import { stageScreenshot } from './screenshot-scenes.js';
import { ensureAudio, toggleMute, sfx, birdChirp } from './synth-audio.js';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261213;
const shotName = params.get('shot');

let lake = createLake(seed);
const input = createInput(canvas, VIEW);
if (shotName) {
  stageScreenshot(lake, shotName);
} else {
  stockLake(lake);
  ensureCast(lake);
}

let lastTime = performance.now();
let stockTimer = 0;
let birdTimer = 4;

function cycleLure() {
  const owned = LURES.filter((l) => lake.ownedLures.has(l.id));
  const index = owned.findIndex((l) => l.id === lake.lureId);
  const next = owned[(index + 1) % owned.length];
  lake.lureId = next.id;
  if (lake.cast && lake.mode === 'aim') lake.cast = null;
  ensureCast(lake);
  say(lake, `${next.name} tied on. ${next.blurb}`, 2.6);
  sfx.uiClick();
}

function handleButton(button) {
  if (button.id === 'shop') {
    lake.overlay = lake.overlay === 'shop' ? null : 'shop';
    sfx.uiClick();
  } else if (button.id === 'help') {
    lake.overlay = lake.overlay === 'help' ? null : 'help';
    sfx.uiClick();
  } else if (button.id === 'log') {
    lake.showLog = !lake.showLog;
    sfx.uiClick();
  } else if (button.id === 'close-overlay') {
    lake.overlay = null;
    sfx.uiClick();
  } else if (button.id.startsWith('spot-')) {
    if (lake.mode === 'aim' && !lake.overlay) {
      lake.spotIndex = Number(button.id.split('-')[1]);
      lake.cast = null;
      ensureCast(lake);
      sfx.uiClick();
    }
  } else if (button.id.startsWith('buy-') && button.row) {
    const result = buyRow(lake, button.row);
    if (result === 'bought') {
      sfx.buy();
      say(lake, `${button.row.title} — yours.`, 2.4);
      if (lake.mode === 'aim') { lake.cast = null; ensureCast(lake); }
    } else if (result === 'poor') {
      sfx.denied();
      say(lake, 'Not enough coins yet. The lake provides — eventually.', 2.4);
    } else {
      sfx.uiClick();
    }
  }
}

function handleKeysAndClicks() {
  if (input.anyGesture) ensureAudio();

  if (input.clicked) {
    const buttons = hudButtons(lake).slice().reverse();
    const hit = buttons.find((b) => input.clickX >= b.x && input.clickX <= b.x + b.w
      && input.clickY >= b.y && input.clickY <= b.y + b.h);
    if (hit) {
      handleButton(hit);
      // The click was for the interface, not the water.
      input.actPressed = false;
      input.clicked = false;
      return;
    }
    if (lake.overlay) {
      // Clicks outside a panel do not cast through it.
      input.actPressed = false;
      input.clicked = false;
      return;
    }
  }

  if (input.pressed('m')) {
    ensureAudio();
    say(lake, toggleMute() ? 'Sound off. Just the water.' : 'Sound on.', 1.6);
  }
  if (input.pressed('b')) handleButton({ id: 'shop' });
  if (input.pressed('h')) handleButton({ id: 'help' });
  if (input.pressed('l')) handleButton({ id: 'log' });
  if (input.pressed('Escape')) lake.overlay = null;
  if (input.pressed('p') && !lake.overlay) lake.paused = !lake.paused;
  if (input.pressed('q') && !lake.overlay && lake.mode === 'aim') cycleLure();
  if (input.pressed('r') && !lake.overlay) {
    const fresh = createLake(seed + lake.day * 7919);
    fresh.mode = 'aim';
    lake = fresh;
    stockLake(lake);
    ensureCast(lake);
    say(lake, 'A fresh dawn. The ledger starts clean.', 2.6);
  }
  if (lake.mode === 'aim' && !lake.overlay) {
    for (let i = 0; i < 4; i++) {
      if (input.pressed(String(i + 1)) && lake.spotIndex !== i) {
        lake.spotIndex = i;
        lake.cast = null;
        ensureCast(lake);
        sfx.uiClick();
      }
    }
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (!lake.shot) {
    handleKeysAndClicks();
    if (!lake.paused) {
      lake.time += dt;
      if (!lake.overlay) {
        updateCast(lake, input, dt);
        updateFish(lake, dt);
        stockTimer -= dt;
        if (stockTimer <= 0) {
          stockTimer = 6;
          stockLake(lake);
        }
        birdTimer -= dt;
        if (birdTimer <= 0) {
          birdTimer = 5 + Math.random() * 9;
          birdChirp(daylight(lake));
        }
      }
      updateJuice(lake, dt);
    }
    input.endFrame();
  }

  drawLake(ctx, lake);
  drawAllFish(ctx, lake);
  drawDockAndAngler(ctx, lake);
  drawLineAndTackle(ctx, lake);
  drawRipplesAndParticles(ctx, lake);
  drawHud(ctx, lake);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
