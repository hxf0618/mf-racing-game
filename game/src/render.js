// Everything drawn: the circuit, the cars, the effects, the HUD and the
// title / pause / results screens. One canvas, no images, no fonts loaded.

import { COLORS, LAPS, CAR } from './config.js';
import { fmtTime, ordinal, positionOf } from './race.js';

let trackPath = null;
let trackKey = null;

/** Cache the asphalt centreline as one path per track object. */
function getTrackPath(track) {
  if (trackPath && trackKey === track) return trackPath;
  const p = new Path2D();
  track.pts.forEach((pt, i) => {
    if (i === 0) p.moveTo(pt[0], pt[1]);
    else p.lineTo(pt[0], pt[1]);
  });
  p.closePath();
  trackPath = p;
  trackKey = track;
  return p;
}

function offsetPath(ctx, track, side, width, style) {
  // A polyline parallel to the centreline, `side` units to the left (+ = left).
  ctx.beginPath();
  track.pts.forEach((pt, i) => {
    const h = track.heading[i];
    const nx = Math.cos(h + Math.PI / 2);
    const ny = Math.sin(h + Math.PI / 2);
    const x = pt[0] + nx * side;
    const y = pt[1] + ny * side;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.stroke();
}

function drawStartLine(ctx, track) {
  const p = track.pts[0];
  const h = track.heading[0];
  const nx = Math.cos(h + Math.PI / 2);
  const ny = Math.sin(h + Math.PI / 2);
  const half = track.width / 2;
  const rows = 2;
  const cols = 8;
  const cellW = (half * 2) / cols;
  const cellH = 16;
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(h);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#f5f5f5';
      ctx.fillRect(-cellH + r * cellH, -half + c * cellW, cellH, cellW);
    }
  }
  ctx.restore();
}

function drawKerbs(ctx, track) {
  // Red/white blocks on both edges wherever the road bends hard.
  for (let i = 0; i < track.count; i += 2) {
    if (Math.abs(track.curvature[i]) < 0.0011) continue;
    const p = track.pts[i];
    const h = track.heading[i];
    const nx = Math.cos(h + Math.PI / 2);
    const ny = Math.sin(h + Math.PI / 2);
    const on = Math.floor(i / 2) % 2 === 0;
    ctx.fillStyle = on ? COLORS.kerbRed : COLORS.kerbWhite;
    for (const side of [-1, 1]) {
      const cx = p[0] + nx * side * (track.width / 2 + 7);
      const cy = p[1] + ny * side * (track.width / 2 + 7);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(h);
      ctx.fillRect(-9, -9, 18, 18);
      ctx.restore();
    }
  }
}

function drawCar(ctx, car, isPlayer, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  const L = CAR.length;
  const W = CAR.width;
  const spec = car.spec;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -L / 2 + 3, -W / 2 + 4, L, W, 7);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#101216';
  for (const [wx, wy] of [[-L / 2 + 6, -W / 2 - 2], [L / 2 - 8, -W / 2 - 2], [-L / 2 + 6, W / 2 - 2], [L / 2 - 8, W / 2 - 2]]) {
    ctx.fillRect(wx, wy, 9, 5);
  }
  // Body, shaped by the car's nose.
  ctx.fillStyle = spec.color;
  ctx.beginPath();
  if (spec.nose === 'long') {
    ctx.moveTo(-L / 2, -W / 2 + 3);
    ctx.lineTo(L / 2 - 12, -W / 2);
    ctx.lineTo(L / 2 + 6, 0);
    ctx.lineTo(L / 2 - 12, W / 2);
    ctx.lineTo(-L / 2, W / 2 - 3);
  } else if (spec.nose === 'stub') {
    ctx.moveTo(-L / 2, -W / 2 + 4);
    ctx.lineTo(L / 2 - 4, -W / 2 + 1);
    ctx.lineTo(L / 2 + 2, 0);
    ctx.lineTo(L / 2 - 4, W / 2 - 1);
    ctx.lineTo(-L / 2, W / 2 - 4);
  } else {
    ctx.moveTo(-L / 2, -W / 2 + 2);
    ctx.lineTo(L / 2 - 10, -W / 2);
    ctx.lineTo(L / 2 + 4, -W / 4);
    ctx.lineTo(L / 2 + 4, W / 4);
    ctx.lineTo(L / 2 - 10, W / 2);
    ctx.lineTo(-L / 2, W / 2 - 2);
  }
  ctx.closePath();
  ctx.fill();
  // Rear wing + windshield + stripe.
  ctx.fillStyle = spec.dark;
  ctx.fillRect(-L / 2 - 1, -W / 2 - 2, 5, W + 4);
  ctx.fillStyle = '#101623';
  roundRect(ctx, -2, -W / 2 + 3, 12, W - 6, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-L / 2 + 8, -1.5, L - 18, 3);
  // Brake glow.
  if (car.brake > 0 && car.speed > 40) {
    ctx.fillStyle = '#ff2a1a';
    ctx.fillRect(-L / 2 - 3, -W / 2 + 2, 3, 4);
    ctx.fillRect(-L / 2 - 3, W / 2 - 6, 3, 4);
  }
  ctx.restore();
  // Player marker: a gold ring and a YOU tag that never hides.
  if (isPlayer) {
    ctx.save();
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(car.x, car.y, 30 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.gold;
    ctx.fillText('YOU', car.x, car.y - 42);
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawMinimap(ctx, world, vw, vh) {
  const track = world.track;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of track.pts) {
    if (p[0] < minX) minX = p[0];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
  }
  const w = 190;
  const h = 126;
  const x0 = 18;
  const y0 = vh - h - 18;
  const s = Math.min(w / (maxX - minX), h / (maxY - minY)) * 0.92;
  const ox = x0 + (w - (maxX - minX) * s) / 2;
  const oy = y0 + (h - (maxY - minY) * s) / 2;
  ctx.save();
  ctx.fillStyle = COLORS.hudBg;
  roundRect(ctx, x0 - 8, y0 - 8, w + 16, h + 16, 10);
  ctx.fill();
  ctx.beginPath();
  track.pts.forEach((p, i) => {
    const x = ox + (p[0] - minX) * s;
    const y = oy + (p[1] - minY) * s;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#565b66';
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e8e8e8';
  ctx.stroke();
  for (let i = 0; i < world.cars.length; i++) {
    const c = world.cars[i];
    const x = ox + (c.x - minX) * s;
    const y = oy + (c.y - minY) * s;
    ctx.fillStyle = i === 0 ? COLORS.gold : c.spec.color;
    ctx.beginPath();
    ctx.arc(x, y, i === 0 ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawHud(ctx, world, vw, vh, screen) {
  const race = world.race;
  const player = world.cars[0];
  const pos = positionOf(race, 0);
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Top-left: lap + position.
  hudPanel(ctx, 18, 16, 196, 86);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 32, 38);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${Math.min(player.lap, LAPS)} / ${LAPS}`, 32, 72);
  ctx.fillStyle = pos === 1 ? COLORS.gold : COLORS.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(ordinal(pos), 198, 70);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('POSITION', 198, 38);
  // Top-right: race time + best lap.
  hudPanel(ctx, vw - 214, 16, 196, 86);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('TIME', vw - 200, 38);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(fmtTime(race.time), vw - 200, 68);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(`BEST  ${fmtTime(player.bestLap)}`, vw - 200, 90);
  // Bottom-right: speed.
  const kmh = Math.round(player.speed * 0.36);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.offTrack ? '#ff9a3d' : COLORS.hudText;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText(`${kmh}`, vw - 26, vh - 44);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('km/h', vw - 26, vh - 22);
  if (player.offTrack && race.phase === 'racing') {
    ctx.textAlign = 'center';
    ctx.fillStyle = Math.sin(world.time * 10) > 0 ? '#ff9a3d' : '#ffd23d';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('OFF TRACK — SLOWING', vw / 2, vh - 160);
  }
  // Centre message (GO! / FINISH) — not over the results table.
  if (screen !== 'results' && race.messageTime > 0 && race.message) {
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.globalAlpha = Math.min(1, race.messageTime);
    ctx.fillText(race.message, vw / 2, 150);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  drawMinimap(ctx, world, vw, vh);
}

function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudBg;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
}

function drawCountdown(ctx, world, vw, vh) {
  const race = world.race;
  if (race.phase !== 'countdown') return;
  const cx = vw / 2;
  const cy = 120;
  ctx.save();
  ctx.fillStyle = COLORS.hudBg;
  roundRect(ctx, cx - 120, cy - 34, 240, 68, 12);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const lit = race.lights > i;
    ctx.beginPath();
    ctx.arc(cx - 70 + i * 70, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = lit ? '#ff2a1a' : '#3a1512';
    ctx.fill();
    if (lit) {
      ctx.strokeStyle = '#ff6a5a';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTitle(ctx, vw, vh) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 8, 16, 0.66)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('EMBER RIDGE GP', vw / 2, vh / 2 - 110);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('3 laps · 4 cars · one hairpin that punishes late braking', vw / 2, vh / 2 - 66);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('↑ / W  accelerate      ↓ / S  brake & reverse', vw / 2, vh / 2 - 8);
  ctx.fillText('← → / A D  steer      SPACE  handbrake drift', vw / 2, vh / 2 + 22);
  ctx.fillText('P  pause      M  mute      R  restart', vw / 2, vh / 2 + 52);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to race', vw / 2, vh / 2 + 108);
  ctx.restore();
}

function drawResults(ctx, world, vw, vh) {
  const race = world.race;
  ctx.save();
  ctx.fillStyle = 'rgba(5, 8, 16, 0.72)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  const playerPos = positionOf(race, 0);
  ctx.fillStyle = playerPos === 1 ? COLORS.gold : COLORS.hudText;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(playerPos === 1 ? 'YOU WIN!' : `FINISH — ${ordinal(playerPos)}`, vw / 2, vh / 2 - 130);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudText;
  const rows = race.positions.map((ci, i) => {
    const c = world.cars[ci];
    const t = c.finished ? fmtTime(c.finishTime) : `Lap ${Math.min(c.lap, LAPS)}/${LAPS}`;
    return `${ordinal(i + 1)}   ${c.spec.name}${ci === 0 ? '  (YOU)' : ''}   ${t}   best ${fmtTime(c.bestLap)}`;
  });
  rows.forEach((row, i) => {
    ctx.fillStyle = i === 0 ? COLORS.gold : COLORS.hudText;
    ctx.fillText(row, vw / 2, vh / 2 - 70 + i * 34);
  });
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Press R or click to race again', vw / 2, vh / 2 + 90);
  ctx.restore();
}

/** Draw one frame. `screen` is title | play | paused | results. */
export function render(ctx, world, vw, vh, screen) {
  const track = world.track;
  const player = world.cars[0];
  ctx.clearRect(0, 0, vw, vh);
  // Camera: follow the player, look a little ahead, pull back with speed.
  // On the title screen, pull all the way back: the whole circuit behind
  // the title is what sells the game at a glance.
  let zoom;
  let cx;
  let cy;
  if (screen === 'title') {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of track.pts) {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    cx = (minX + maxX) / 2;
    cy = (minY + maxY) / 2;
    zoom = Math.min(vw / (maxX - minX + 260), vh / (maxY - minY + 260));
  } else {
    const base = Math.min(vw / 1080, vh / 720);
    zoom = Math.max(0.62, Math.min(1.05, base * (1.12 - player.speed / 3400)));
    const look = Math.min(120, player.speed * 0.12);
    cx = player.x + Math.cos(player.heading) * look;
    cy = player.y + Math.sin(player.heading) * look;
  }
  ctx.save();
  ctx.translate(vw / 2, vh / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  // Grass with mow stripes.
  ctx.fillStyle = COLORS.grassA;
  ctx.fillRect(cx - vw / zoom, cy - vh / zoom, (vw / zoom) * 2, (vh / zoom) * 2);
  ctx.fillStyle = COLORS.grassB;
  const stripe = 130;
  const x0 = Math.floor((cx - vw / zoom) / stripe) * stripe;
  const y0 = Math.floor((cy - vh / zoom) / stripe) * stripe;
  for (let x = x0; x < cx + vw / zoom; x += stripe * 2) {
    ctx.fillRect(x, cy - vh / zoom, stripe, (vh / zoom) * 2);
  }
  void y0;
  // Asphalt.
  const path = getTrackPath(track);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.lineWidth = track.width;
  ctx.strokeStyle = COLORS.asphalt;
  ctx.stroke(path);
  // Kerbs + edge lines + centre dashes.
  drawKerbs(ctx, track);
  offsetPath(ctx, track, track.width / 2 - 4, 3, COLORS.asphaltEdge);
  offsetPath(ctx, track, -track.width / 2 + 4, 3, COLORS.asphaltEdge);
  ctx.setLineDash([26, 34]);
  offsetPath(ctx, track, 0, 3, 'rgba(245, 217, 10, 0.55)');
  ctx.setLineDash([]);
  drawStartLine(ctx, track);
  // Scenery: bushes, tyre stacks, trees, the start gantry.
  ctx.fillStyle = '#2a5c2a';
  for (const b of world.scenery.bushes) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, 12 * b.s, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of world.scenery.stacks) {
    ctx.fillStyle = '#1b1d22';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a3e46';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const t of world.scenery.trees) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.arc(t.x + 6, t.y + 8, 20 * t.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.tree;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 20 * t.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.treeDark;
    ctx.beginPath();
    ctx.arc(t.x - 5 * t.s, t.y - 5 * t.s, 11 * t.s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Start gantry: two posts and a banner over the line.
  {
    const p = track.pts[0];
    const h = track.heading[0];
    const nx = Math.cos(h + Math.PI / 2);
    const ny = Math.sin(h + Math.PI / 2);
    ctx.fillStyle = '#22252c';
    ctx.fillRect(p[0] + nx * (track.width / 2 + 4) - 4, p[1] + ny * (track.width / 2 + 4) - 4, 8, 8);
    ctx.fillRect(p[0] - nx * (track.width / 2 + 4) - 4, p[1] - ny * (track.width / 2 + 4) - 4, 8, 8);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(h);
    ctx.fillStyle = COLORS.standRoof;
    ctx.fillRect(-8, -track.width / 2 - 6, 16, track.width + 12);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBER RIDGE', 0, -track.width / 2 - 12);
    ctx.restore();
  }
  // Skid marks.
  for (const s of world.skids) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.heading);
    ctx.fillStyle = `rgba(12, 12, 14, ${0.5 * s.life})`;
    ctx.fillRect(-14, -3, 28, 3);
    ctx.restore();
  }
  // Cars, worst first so the player draws on top.
  const order = [...world.cars.keys()].sort((a, b) => (a === 0 ? 1 : 0) - (b === 0 ? 1 : 0));
  for (const i of order) drawCar(ctx, world.cars[i], i === 0, world.time);
  // Smoke, then sparks.
  for (const p of world.smoke) {
    ctx.fillStyle = `rgba(230, 230, 230, ${0.35 * p.life})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of world.sparks) {
    ctx.fillStyle = `rgba(255, 190, 60, ${p.life * 2})`;
    ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
  }
  ctx.restore();

  // Speed streaks at the screen edge when flat out.
  if (player.speed > 620 && screen === 'play') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + world.time * 0.4;
      const r1 = Math.min(vw, vh) * 0.42;
      const r2 = r1 + 26;
      ctx.beginPath();
      ctx.moveTo(vw / 2 + Math.cos(a) * r1, vh / 2 + Math.sin(a) * r1);
      ctx.lineTo(vw / 2 + Math.cos(a) * r2, vh / 2 + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (screen === 'title') {
    drawTitle(ctx, vw, vh);
  } else {
    drawHud(ctx, world, vw, vh, screen);
    drawCountdown(ctx, world, vw, vh);
    if (screen === 'paused') {
      ctx.save();
      ctx.fillStyle = 'rgba(5, 8, 16, 0.6)';
      ctx.fillRect(0, 0, vw, vh);
      ctx.fillStyle = COLORS.hudText;
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', vw / 2, vh / 2);
      ctx.font = '17px system-ui, sans-serif';
      ctx.fillStyle = COLORS.hudDim;
      ctx.fillText('Press P to resume', vw / 2, vh / 2 + 40);
      ctx.restore();
    }
    if (screen === 'results') drawResults(ctx, world, vw, vh);
  }
}
