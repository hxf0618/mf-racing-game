// Keyboard and pointer input. Arrows / WASD drive, Space is the handbrake
// (drift), P pauses, M mutes, R restarts, Enter / click starts the race.

export function createInput() {
  return {
    keys: new Set(),
    pointer: { x: 0, y: 0, down: false, clicked: false },
    pauseToggle: false,
    muted: false,
    restart: false,
    confirm: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
};

export function attachInput(input, element) {
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    const action = KEYMAP[e.code];
    if (action) input.keys.add(action);
    if (e.code === 'KeyP' && !e.repeat) input.pauseToggle = true;
    if (e.code === 'KeyM' && !e.repeat) input.muted = !input.muted;
    if (e.code === 'KeyR' && !e.repeat) input.restart = true;
    if (e.code === 'Enter' && !e.repeat) input.confirm = true;
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener('blur', () => input.keys.clear());
  element.addEventListener('pointermove', (e) => {
    const r = element.getBoundingClientRect();
    input.pointer.x = e.clientX - r.left;
    input.pointer.y = e.clientY - r.top;
  });
  element.addEventListener('pointerdown', (e) => {
    const r = element.getBoundingClientRect();
    input.pointer.x = e.clientX - r.left;
    input.pointer.y = e.clientY - r.top;
    input.pointer.down = true;
    input.pointer.clicked = true;
  });
  window.addEventListener('pointerup', () => {
    input.pointer.down = false;
  });
}

/** Read the driving input for this frame: steer, throttle, brake, drift. */
export function readDrive(input) {
  const k = input.keys;
  return {
    steer: (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0),
    throttle: k.has('up') ? 1 : 0,
    brake: k.has('down') ? 1 : 0,
    drift: k.has('drift'),
  };
}

/** Consume one-shot flags after the frame reads them. */
export function consumeFlags(input) {
  const out = { restart: input.restart, confirm: input.confirm, clicked: input.pointer.clicked, pauseToggle: input.pauseToggle };
  input.restart = false;
  input.confirm = false;
  input.pointer.clicked = false;
  input.pauseToggle = false;
  return out;
}
