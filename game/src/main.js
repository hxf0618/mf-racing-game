// Ember Ridge GP — the loop: title, countdown, racing, results.
// Fixed-step simulation, requestAnimationFrame rendering, and the ?shot=
// scenes that stage screenshots from real play.

import { STEP } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { createInput, attachInput, readDrive, consumeFlags } from './input.js';
import { createAudio, ensureAudio, updateAudio, beepLight, beepGo, chimeLap } from './audio.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

// Collect page errors for automated play-tests.
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

const input = createInput();
attachInput(input, canvas);
const audio = createAudio();
let world = createWorld(seed);
let screen = 'title'; // title | play | paused | results
let lastLights = 0;
let lastLap = 1;
let acc = 0;
let last = performance.now();

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resize();
window.addEventListener('resize', resize);

function restart() {
  world = createWorld(seed);
  screen = 'play';
  lastLights = 0;
  lastLap = 1;
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const flags = consumeFlags(input);
  audio.muted = input.muted;

  if (screen === 'title') {
    if (flags.confirm || flags.clicked) {
      ensureAudio(audio);
      restart();
    }
  } else if (screen === 'play') {
    if (flags.pauseToggle) {
      screen = 'paused';
    } else if (flags.restart) {
      restart();
    } else {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 8) {
        stepWorld(world, readDrive(input), STEP);
        acc -= STEP;
        n++;
        // Countdown beeps, the GO beep, and the lap chime.
        if (world.race.lights > lastLights) {
          beepLight(audio);
          lastLights = world.race.lights;
        }
        if (world.race.phase === 'racing' && lastLights === 3) {
          beepGo(audio);
          lastLights = 4;
        }
        if (world.lapChime) {
          chimeLap(audio);
          world.lapChime = false;
        }
        if (world.cars[0].lap > lastLap) lastLap = world.cars[0].lap;
      }
      updateAudio(audio, world.cars[0], world.race.phase === 'racing');
      if (world.race.phase === 'finished') screen = 'results';
    }
  } else if (screen === 'paused') {
    if (flags.pauseToggle) screen = 'play';
    else if (flags.restart) restart();
  } else if (screen === 'results') {
    if (flags.restart || flags.clicked || flags.confirm) restart();
  }

  render(ctx, world, innerWidth, innerHeight, screen);
  requestAnimationFrame(frame);
}

// Screenshot scenes: ?shot=title|race|finish stages a deterministic world
// from real play and holds it still, so the screenshot is a render of the
// game. The frame loop does NOT run in shot mode: the staged frame is the
// screenshot, exactly as staged.
if (shotName) {
  world = stageShot(shotName, seed);
  screen = shotName === 'title' ? 'title' : shotName === 'finish' ? 'results' : 'play';
  render(ctx, world, innerWidth, innerHeight, screen);
} else {
  requestAnimationFrame(frame);
}

// Test hook: lets automated play-tests read the live state. Harmless in play.
window.__ember = {
  get world() { return world; },
  get screen() { return screen; },
  start() { ensureAudio(audio); restart(); },
  restart,
};
