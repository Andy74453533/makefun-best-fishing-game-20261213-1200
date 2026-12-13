// Input: mouse aim + hold/release, Space as the universal "act" key, number
// keys for spots and shop rows, W/S (or arrows) to work the lure's depth.
// The module only reports intents; cast-and-fight.js decides what they mean
// in each phase, so a press during the bite window and a press during the
// fight can be different verbs.

export function createInput(canvas, view) {
  const input = {
    mouseX: view.width * 0.62,
    mouseY: view.waterline,
    mouseDown: false,
    actHeld: false, // Space or mouse button held
    actPressed: false, // edge: went down this frame
    actReleased: false, // edge: came up this frame
    depthAxis: 0, // -1 raise lure, +1 sink lure
    keysPressed: new Set(),
    clickX: -1,
    clickY: -1,
    clicked: false,
    anyGesture: false,
  };
  const held = new Set();

  function toView(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * view.width,
      y: ((event.clientY - rect.top) / rect.height) * view.height,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toView(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const p = toView(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    input.clicked = true;
    input.clickX = p.x;
    input.clickY = p.y;
    input.anyGesture = true;
    if (!input.actHeld) input.actPressed = true;
    input.actHeld = true;
    canvas.setPointerCapture?.(event.pointerId);
  });

  const releasePointer = () => {
    if (input.mouseDown && !held.has(' ')) {
      input.actHeld = false;
      input.actReleased = true;
    }
    input.mouseDown = false;
  };
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);

  window.addEventListener('keydown', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    held.add(key);
    input.keysPressed.add(key);
    input.anyGesture = true;
    if (key === ' ' || key === 'Enter') {
      if (!input.actHeld) input.actPressed = true;
      input.actHeld = true;
    }
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    held.delete(key);
    if ((key === ' ' || key === 'Enter') && !input.mouseDown) {
      input.actHeld = false;
      input.actReleased = true;
    }
  });

  // Called once per frame after the simulation has read the intents.
  input.endFrame = () => {
    input.actPressed = false;
    input.actReleased = false;
    input.clicked = false;
    input.keysPressed.clear();
    const up = held.has('w') || held.has('ArrowUp');
    const down = held.has('s') || held.has('ArrowDown');
    input.depthAxis = (down ? 1 : 0) - (up ? 1 : 0);
  };

  input.pressed = (key) => input.keysPressed.has(key);
  return input;
}
