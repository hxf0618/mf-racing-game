// The rival drivers and the autopilot that stages screenshots.
// Every driver reads the same road: a look-ahead point on the centreline,
// a target speed from the corner ahead, and a racing line that hugs the
// inside of the next bend. Rubber-banding keeps the field close all race.

import { pointAt, cornerSpeed } from './track.js';

/**
 * Drive one car. `car` is the car, `track` the circuit, `race` the race state
 * (for rubber-banding), `opts` tunes the driver: { skill, aggression }.
 * Returns { steer, throttle, brake, drift } for stepCar.
 */
export function driveAI(car, track, race, opts = {}) {
  const skill = opts.skill ?? 1;
  const aggression = opts.aggression ?? 0.5;
  const lookAhead = 130 + car.speed * 0.42;
  const ahead = pointAt(track, car.trackS + lookAhead);

  // Racing line: aim a touch inside the coming corner.
  const curve = ahead.curvature;
  const lineOffset = Math.max(-34, Math.min(34, -curve * 9000));
  const nx = Math.cos(ahead.heading + Math.PI / 2);
  const ny = Math.sin(ahead.heading + Math.PI / 2);
  const tx = ahead.x + nx * lineOffset;
  const ty = ahead.y + ny * lineOffset;

  // Steer toward the target point, relative to the car's nose.
  const dx = tx - car.x;
  const dy = ty - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Target speed: the corner ahead sets it, skill scales it, and the
  // rubber band pulls a trailing car forward and holds a leading one back.
  let target = cornerSpeed(curve, (car.spec.topSpeed ?? 830) * skill);
  if (race) {
    const leader = race.leaderProgress ?? car.totalProgress;
    const gap = leader - car.totalProgress;
    if (gap > 500) target *= 1 + Math.min(0.09, gap / 9000); // chase the pack
    else if (gap < -500) target *= 1 - Math.min(0.06, -gap / 12000); // don't run away
  }
  // Brake early for a corner: the sooner the speed is right, the faster the exit.
  const braking = car.speed > target + 18;
  const drift = Math.abs(steer) > 0.85 && car.speed > 420 && aggression > 0.65;
  return {
    steer,
    throttle: braking ? 0 : 1,
    brake: braking ? 1 : 0,
    drift,
  };
}

/**
 * The autopilot that drives the player's car for a screenshot scene: the
 * same driver, at full skill, so the staged frame is real play.
 */
export function driveAutopilot(car, track, race) {
  return driveAI(car, track, race, { skill: 1, aggression: 0.8 });
}
