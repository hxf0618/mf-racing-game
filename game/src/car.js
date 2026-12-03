// One racing car: position, heading, velocity, and the step that moves it.
// Player and rivals share this exactly — the only difference is who steers.

import { CAR } from './config.js';
import { nearestOnTrack } from './track.js';

/** Fresh car at a grid slot. `spec` is one of CARS (top speed, accel, grip). */
export function createCar(spec, x, y, heading) {
  return {
    spec,
    x, y, heading,
    vx: 0, vy: 0,
    steer: 0, // -1..1, smoothed
    throttle: 0, // 0..1
    brake: 0, // 0..1
    drifting: false,
    offTrack: false,
    scraping: false,
    speed: 0,
    trackS: 0,
    trackDist: 0,
    trackIndex: 0,
    lap: 1,
    totalProgress: 0,
    passedHalf: false,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    smoke: 0,
  };
}

/**
 * Step one car. `drive` is { steer (-1..1), throttle (0..1), brake (0..1),
 * drift (bool) }; `track` is the built circuit; `dt` is the fixed step.
 * Returns nothing; mutates the car.
 */
export function stepCar(car, drive, track, dt) {
  const spec = car.spec;
  const topSpeed = spec.topSpeed ?? CAR.topSpeed;
  const accel = spec.accel ?? CAR.accel;
  const grip = (spec.grip ?? CAR.grip) * (drive.drift ? CAR.driftGrip / CAR.grip : 1);

  // Smooth the steering toward the driver's input: a wheel takes time to turn.
  const steerTarget = Math.max(-1, Math.min(1, drive.steer));
  car.steer += (steerTarget - car.steer) * Math.min(1, dt * 10);
  car.throttle = drive.throttle;
  car.brake = drive.brake;

  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  // Forward speed is the velocity along the car's nose.
  let fSpeed = car.vx * fx + car.vy * fy;
  const latX = car.vx - fSpeed * fx;
  const latY = car.vy - fSpeed * fy;

  // Steering bites harder the faster you go, then fades near top speed so
  // the car stays stable on the straight; drifting adds extra yaw.
  const speedFactor = Math.min(1, Math.abs(fSpeed) / 240);
  const yawRate = car.steer * CAR.steerRate * speedFactor * (drive.drift ? CAR.driftSteer : 1)
    * (fSpeed >= 0 ? 1 : -1);
  car.heading += yawRate * dt;

  // Engine, brakes, drag.
  if (drive.throttle > 0) {
    const falloff = Math.max(0, 1 - Math.max(0, fSpeed) / topSpeed);
    fSpeed += accel * falloff * drive.throttle * dt;
  }
  if (drive.brake > 0) {
    if (fSpeed > 30) fSpeed -= CAR.brake * drive.brake * dt;
    else fSpeed -= accel * 0.45 * drive.brake * dt; // reverse
    if (fSpeed < -CAR.reverseTop) fSpeed = -CAR.reverseTop;
  }
  const drag = CAR.drag * fSpeed * Math.abs(fSpeed) + CAR.rolling * Math.sign(fSpeed);
  fSpeed -= drag * dt;

  // Rebuild velocity: forward part plus lateral part, the lateral part
  // damped by grip (tight on asphalt, loose while drifting).
  const nfx = Math.cos(car.heading);
  const nfy = Math.sin(car.heading);
  const damp = Math.exp(-grip * dt);
  car.vx = fSpeed * nfx + latX * damp;
  car.vy = fSpeed * nfy + latY * damp;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Where are we relative to the asphalt?
  const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackS = near.s;
  car.trackDist = near.dist;
  car.trackIndex = near.index;
  const halfW = track.width / 2;
  car.offTrack = near.dist > halfW - 6;
  if (car.offTrack) {
    // Grass and gravel: heavy drag, and a rumble you can feel in the speed.
    const d = Math.hypot(car.vx, car.vy);
    if (d > 0) {
      const cut = Math.max(0, d - CAR.grassDrag * dt);
      car.vx *= cut / d;
      car.vy *= cut / d;
    }
  }
  // The wall: asphalt ends at the barrier. Push the car back inside and
  // scrub speed — a scrape, not a stop.
  car.scraping = false;
  if (near.dist > halfW + 10) {
    const p = track.pts[near.index];
    const dx = car.x - p[0];
    const dy = car.y - p[1];
    const dl = Math.hypot(dx, dy) || 1;
    const nx = dx / dl;
    const ny = dy / dl;
    car.x = p[0] + nx * (halfW + 10);
    car.y = p[1] + ny * (halfW + 10);
    const vn = car.vx * nx + car.vy * ny;
    if (vn > 0) {
      car.vx -= vn * (1 + CAR.wallBounce) * nx;
      car.vy -= vn * (1 + CAR.wallBounce) * ny;
      car.scraping = true;
    }
  }

  car.speed = Math.hypot(car.vx, car.vy);
  // Drifting: hard steering at speed with the handbrake, or a big slip angle.
  const slip = Math.hypot(latX, latY);
  car.drifting = drive.drift && car.speed > 260 && Math.abs(car.steer) > 0.4;
  car.smoke = car.drifting || slip > 170 ? 1 : Math.max(0, car.smoke - dt * 4);
}

/** Push two overlapping cars apart and trade some velocity: a racing bump. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = (CAR.length / 2 + CAR.width / 2) * 0.9;
  if (d >= min || d === 0 || !Number.isFinite(d)) return;
  const nx = dx / d;
  const ny = dy / d;
  const overlap = (min - d) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const impulse = -vn * CAR.collideBounce;
    a.vx -= impulse * nx;
    a.vy -= impulse * ny;
    b.vx += impulse * nx;
    b.vy += impulse * ny;
  }
}
