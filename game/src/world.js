// The world: the track, the four cars, the race, and the visible effects
// (skid marks, tyre smoke, wall sparks). One step advances all of it.

import { STEP, CARS, LAPS } from './config.js';
import { buildTrack } from './track.js';
import { createCar, stepCar, collideCars } from './car.js';
import { createRace, stepRace } from './race.js';
import { driveAI } from './ai.js';
import { mulberry32 } from './random.js';

/** Scenery placed once per seed: trees, tyre stacks, stands, bushes. */
function scatterScenery(track, rand) {
  const trees = [];
  const stacks = [];
  const bushes = [];
  const pts = track.pts;
  // Candidate points on a coarse grid; keep only those well off the asphalt.
  for (let x = 60; x < 3400; x += 90) {
    for (let y = 120; y < 2100; y += 90) {
      let d = Infinity;
      for (let i = 0; i < pts.length; i += 6) {
        const dd = Math.hypot(pts[i][0] - x, pts[i][1] - y);
        if (dd < d) d = dd;
      }
      if (d < track.width / 2 + 60) continue;
      const r = rand();
      if (r < 0.16) trees.push({ x: x + (rand() - 0.5) * 50, y: y + (rand() - 0.5) * 50, s: 0.8 + rand() * 0.7 });
      else if (r < 0.2) bushes.push({ x, y, s: 0.7 + rand() * 0.6 });
    }
  }
  // Tyre stacks guard the outside of the hairpin and the S-curves.
  for (const s of [0.42, 0.46, 0.5, 0.58, 0.62, 0.66]) {
    const i = Math.floor(s * track.count);
    const p = pts[i];
    const h = track.heading[i];
    const nx = Math.cos(h + Math.PI / 2);
    const ny = Math.sin(h + Math.PI / 2);
    const side = track.curvature[i] > 0 ? -1 : 1;
    for (let k = -1; k <= 1; k++) {
      stacks.push({ x: p[0] + nx * side * (track.width / 2 + 42) + Math.cos(h) * k * 46, y: p[1] + ny * side * (track.width / 2 + 42) + Math.sin(h) * k * 46 });
    }
  }
  return { trees, stacks, bushes };
}

export function createWorld(seed = 1) {
  const rand = mulberry32(seed);
  const track = buildTrack();
  const cars = CARS.map((spec) => createCar(spec, 0, 0, 0));
  const race = createRace(cars, track);
  return {
    seed,
    track,
    cars,
    race,
    scenery: scatterScenery(track, rand),
    skids: [], // {x, y, heading, life}
    smoke: [], // {x, y, vx, vy, life, size}
    sparks: [], // {x, y, vx, vy, life}
    time: 0,
  };
}

/** One fixed step. `drive` is the player's input; rivals drive themselves. */
export function stepWorld(world, drive, dt = STEP) {
  const { track, race, cars } = world;
  world.time += dt;
  const frozen = race.phase === 'countdown';

  cars.forEach((car, i) => {
    let d = drive;
    if (i > 0) {
      const skill = [0.97, 0.985, 0.965][i - 1];
      const aggression = [0.55, 0.75, 0.45][i - 1];
      d = driveAI(car, track, race, { skill, aggression });
    }
    if (frozen) d = { steer: 0, throttle: 0, brake: 0, drift: false };
    else if (race.phase === 'finished' && i === 0) d = { steer: 0, throttle: 0, brake: 1, drift: false };
    const prevLap = car.lap;
    stepCar(car, d, track, dt);
    if (car.lap > prevLap && car.lap <= LAPS && i === 0) world.lapChime = true;
    // Effects: skid marks and smoke while drifting, sparks while scraping.
    if (car.drifting && car.speed > 200) {
      const bx = car.x - Math.cos(car.heading) * 14;
      const by = car.y - Math.sin(car.heading) * 14;
      world.skids.push({ x: bx, y: by, heading: car.heading, life: 1 });
      if (world.smoke.length < 240) {
        world.smoke.push({ x: bx + (Math.random() - 0.5) * 16, y: by + (Math.random() - 0.5) * 16, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life: 1, size: 10 + Math.random() * 10 });
      }
    }
    if (car.scraping && world.sparks.length < 120) {
      for (let k = 0; k < 2; k++) {
        world.sparks.push({ x: car.x + (Math.random() - 0.5) * 30, y: car.y + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260, life: 0.5 });
      }
    }
  });
  // Car-car bumps.
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) collideCars(cars[i], cars[j]);
  }
  stepRace(race, dt);
  // Age the effects.
  for (const s of world.skids) s.life -= dt * 0.12;
  world.skids = world.skids.filter((s) => s.life > 0).slice(-600);
  for (const p of world.smoke) {
    p.life -= dt * 1.4;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.size += dt * 22;
  }
  world.smoke = world.smoke.filter((p) => p.life > 0);
  for (const p of world.sparks) {
    p.life -= dt * 2.2;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  world.sparks = world.sparks.filter((p) => p.life > 0);
}
