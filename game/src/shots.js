// Staged scenes for screenshots (?shot=title|race|finish). Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// the player's car steered by the same AI driver, so the frame is what real
// play looks like and the same seed always gives the same frame. Nothing
// here draws: the game's own renderer draws the staged state.

import { STEP, LAPS } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { driveAutopilot } from './ai.js';

function idleDrive() {
  return { steer: 0, throttle: 0, brake: 0, drift: false };
}

/** Run `seconds` of real play, autopilot driving the player's car. */
function play(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    if (world.race.phase === 'finished') break;
    const drive = world.race.phase === 'racing'
      ? driveAutopilot(world.cars[0], world.track, world.race)
      : idleDrive();
    stepWorld(world, drive, STEP);
  }
}

/**
 * Stage one scene. `name` is title, race or finish; `seed` fixes the
 * random stream. Returns the world, ready for the renderer.
 */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  if (name === 'title') {
    // On the grid, lights about to go out: the whole field in frame.
    world.time = 0.5;
    return world;
  }
  if (name === 'race') {
    // Mid-race, lap 2, the pack still close: brake for the hairpin with a
    // rival alongside and smoke in the air. (A full race lasts ~43 s, so
    // stage well before the line.)
    play(world, 25);
    if (world.cars[0].lap < 2) play(world, 10);
    return world;
  }
  // finish: the player crosses the line at the end of lap 3, rivals tight
  // behind, then the results screen is what the renderer shows.
  play(world, 400);
  if (world.race.phase !== 'finished') {
    // The autopilot finished slowly: run it to the line.
    play(world, 200);
  }
  return world;
}
