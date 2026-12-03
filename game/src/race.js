// The race itself: countdown lights, laps, positions, timing, results.
// A lap counts only after the car has passed halfway — no cutting the line
// by reversing across it — and the finish line means the end of lap 3.

import { LAPS, COUNTDOWN } from './config.js';
import { startPose } from './track.js';

/** Grid slots: two rows of two, behind the start line. */
const GRID = [
  { lane: -38, back: 20 },
  { lane: 38, back: 20 },
  { lane: -38, back: 75 },
  { lane: 38, back: 75 },
];

/** Fresh race. `cars` are the car objects (player first), `track` the circuit. */
export function createRace(cars, track) {
  cars.forEach((car, i) => {
    const slot = GRID[i % GRID.length];
    const pose = startPose(track, slot.lane, slot.back);
    car.x = pose.x;
    car.y = pose.y;
    car.heading = pose.heading;
    car.vx = 0;
    car.vy = 0;
    car.trackS = 0;
    car.trackIndex = 0;
    car.lap = 1;
    car.totalProgress = -slot.back;
    car.passedHalf = false;
    car.finished = false;
    car.finishTime = 0;
    car.lapStart = 0;
    car.lastLap = 0;
    car.bestLap = 0;
  });
  return {
    cars,
    track,
    phase: 'countdown', // countdown -> racing -> finished
    countdown: 0,
    lights: 0, // 0..3 red lights lit
    time: 0,
    positions: cars.map((_, i) => i), // car indices, best first
    leaderProgress: 0,
    winner: -1,
    results: [], // { car, time, bestLap } in finishing order
    message: '',
    messageTime: 0,
  };
}

/** Advance the race clock and lap logic for one step. Call after stepCar. */
export function stepRace(race, dt) {
  const track = race.track;
  if (race.phase === 'countdown') {
    race.countdown += dt;
    race.lights = Math.min(3, Math.floor(race.countdown / COUNTDOWN.light) + 1);
    if (race.countdown >= COUNTDOWN.light * 3 + COUNTDOWN.go) {
      race.phase = 'racing';
      race.time = 0;
      for (const car of race.cars) car.lapStart = 0;
      flash(race, 'GO!');
    }
    return;
  }
  if (race.phase !== 'racing' && race.phase !== 'finished') return;
  race.time += dt;
  for (const car of race.cars) {
    if (car.finished) continue;
    // Total progress along the loop, monotonic across the start line.
    const prevS = car.prevS ?? car.trackS;
    let ds = car.trackS - prevS;
    if (ds < -track.length / 2) ds += track.length;
    if (ds > track.length / 2) ds -= track.length;
    car.totalProgress += ds;
    car.prevS = car.trackS;
    if (!car.passedHalf && car.trackS > track.length / 2 && car.trackS < track.length * 0.9) {
      car.passedHalf = true;
    }
    // Crossing the line with the back half of the lap behind us: a lap.
    if (car.passedHalf && car.trackS < track.length * 0.08 && prevS > track.length * 0.9) {
      const lapTime = race.time - car.lapStart;
      car.lapStart = race.time;
      car.lastLap = lapTime;
      if (lapTime > 0 && (car.bestLap === 0 || lapTime < car.bestLap)) car.bestLap = lapTime;
      car.passedHalf = false;
      car.lap += 1;
      if (car.lap > LAPS) {
        car.finished = true;
        car.finishTime = race.time;
        race.results.push({ car, time: race.time, bestLap: car.bestLap });
        if (race.cars[0] === car) flash(race, race.results.length === 1 ? 'FINISH — YOU WIN!' : `FINISH — P${race.results.length}`);
      }
    }
  }
  // Positions by progress; finished cars keep their finishing order.
  const finished = race.cars.filter((c) => c.finished);
  const running = race.cars.filter((c) => !c.finished);
  running.sort((a, b) => b.totalProgress - a.totalProgress);
  finished.sort((a, b) => a.finishTime - b.finishTime);
  race.positions = [...finished, ...running].map((c) => race.cars.indexOf(c));
  race.leaderProgress = Math.max(...race.cars.map((c) => c.totalProgress));
  if (race.messageTime > 0) race.messageTime -= dt;

  // The race ends when the player finishes, or when everyone has. Cars
  // still running keep their lap counting so their times get recorded.
  if (race.phase === 'racing' && (race.cars[0].finished || race.cars.every((c) => c.finished))) {
    race.phase = 'finished';
    race.winner = race.positions[0];
  }
}

export function flash(race, text) {
  race.message = text;
  race.messageTime = 2.2;
}

/** 1-based position of car i, or null before the race starts. */
export function positionOf(race, i) {
  return race.positions.indexOf(i) + 1;
}

/** Ordinal: 1 -> "1st", 2 -> "2nd", 3 -> "3rd", 4 -> "4th". */
export function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

/** Format seconds as M:SS.t */
export function fmtTime(t) {
  if (!t || t <= 0) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
