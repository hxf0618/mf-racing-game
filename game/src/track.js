// The circuit: a closed Catmull-Rom loop sampled into a dense centreline.
// Every query the game needs — nearest point, curvature ahead, the racing
// line — comes from these samples, so physics, AI and rendering agree.

import { TRACK_POINTS, TRACK_SAMPLES, TRACK_WIDTH } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline: points, tangents, cumulative length. */
export function buildTrack(points = TRACK_POINTS, samples = TRACK_SAMPLES) {
  const n = points.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const seg = Math.max(2, Math.round(samples / n));
    for (let j = 0; j < seg; j++) pts.push(catmullRom(p0, p1, p2, p3, j / seg));
  }
  // Cumulative arc length, and a heading per sample.
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[pts.length];
  const heading = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    return Math.atan2(q[1] - p[1], q[0] - p[0]);
  });
  // Curvature per sample (signed turn rate), smoothed over a small window.
  const raw = pts.map((p, i) => {
    const h0 = heading[(i - 3 + pts.length) % pts.length];
    const h1 = heading[(i + 3) % pts.length];
    let d = h1 - h0;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const ds = Math.max(1, (cum[Math.min(i + 3, pts.length)] ?? length) - (cum[Math.max(i - 3, 0)] ?? 0));
    return d / ds;
  });
  const curvature = raw.map((_, i) => {
    let s = 0;
    for (let k = -4; k <= 4; k++) s += raw[(i + k + pts.length) % pts.length];
    return s / 9;
  });
  return { pts, cum, length, heading, curvature, width: TRACK_WIDTH, count: pts.length };
}

/** Point + heading at arc distance s (wraps around the loop). */
export function pointAt(track, s) {
  const len = track.length;
  let d = ((s % len) + len) % len;
  // Binary search the sample whose cumulative length brackets d.
  let lo = 0;
  let hi = track.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid] <= d) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(0, lo - 1);
  const j = (i + 1) % track.count;
  const segLen = (track.cum[i + 1] ?? len) - track.cum[i] || 1;
  const t = Math.min(1, Math.max(0, (d - track.cum[i]) / segLen));
  const a = track.pts[i];
  const b = track.pts[j];
  return {
    x: a[0] + (b[0] - a[0]) * t,
    y: a[1] + (b[1] - a[1]) * t,
    heading: track.heading[i],
    curvature: track.curvature[i],
    index: i,
  };
}

/**
 * Nearest centreline sample to (x, y), searching outward from a hint index
 * (the car's last sample). Returns { s, dist, side, index } where side is
 * signed lateral offset: positive is left of the direction of travel.
 */
export function nearestOnTrack(track, x, y, hint = 0) {
  const n = track.count;
  const span = 40; // samples either side of the hint; cars never teleport
  let best = -1;
  let bestD = Infinity;
  for (let k = -span; k <= span; k++) {
    const i = ((hint + k) % n + n) % n;
    const p = track.pts[i];
    const dx = x - p[0];
    const dy = y - p[1];
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // Refine with the two neighbours by projecting onto the segment.
  let sBest = track.cum[best];
  let latBest = 0;
  for (const i of [best, (best + 1) % n]) {
    const a = track.pts[i];
    const b = track.pts[(i + 1) % n];
    const abx = b[0] - a[0];
    const aby = b[1] - a[1];
    const ab2 = abx * abx + aby * aby || 1;
    const t = Math.min(1, Math.max(0, ((x - a[0]) * abx + (y - a[1]) * aby) / ab2));
    const px = a[0] + abx * t;
    const py = a[1] + aby * t;
    const d = Math.hypot(x - px, y - py);
    if (d < Math.sqrt(bestD) + 1e-6) {
      const h = track.heading[i];
      // Signed lateral offset: cross product of heading with (p - centre).
      const side = -(Math.sin(h) * (x - px)) + Math.cos(h) * (y - py);
      // The sign above: left of travel is positive when using screen coords.
      sBest = track.cum[i] + t * Math.hypot(abx, aby);
      if (sBest >= track.length) sBest -= track.length;
      latBest = side;
      bestD = d * d;
    }
  }
  return { s: sBest, dist: Math.sqrt(bestD), side: latBest, index: best };
}

/** Speed a car should carry through curvature k: tight corners demand braking. */
export function cornerSpeed(curvature, topSpeed) {
  const k = Math.abs(curvature);
  if (k < 0.0004) return topSpeed;
  // v = sqrt(a_lat / k), capped: hairpins (~0.004) drop to ~300, sweepers stay fast.
  return Math.min(topSpeed, Math.sqrt(2.6 / Math.max(k, 0.0004)) * 210);
}

/** Where the start/finish line sits: sample 0, at the bottom straight. */
export function startPose(track, lane = 0, back = 0) {
  const p = pointAt(track, -back);
  const nx = Math.cos(p.heading + Math.PI / 2);
  const ny = Math.sin(p.heading + Math.PI / 2);
  return { x: p.x + nx * lane, y: p.y + ny * lane, heading: p.heading };
}
