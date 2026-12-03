// Ember Ridge GP — every tuning number and colour in one place.
// A top-down circuit racer: 3 laps, 4 cars, one memorable track.

export const STEP = 1 / 60; // fixed simulation step (seconds)

export const LAPS = 3;
export const RIVALS = 3;

// Track: a closed Catmull-Rom loop through these control points (world units).
// Bottom straight -> tight hairpin east -> S-curves north -> long sweeper home.
// The shape is the point: a hairpin you brake for, S-curves you flow through.
export const TRACK_POINTS = [
  [54, 1820],
  [1003, 1963],
  [1978, 1898],
  [2758, 1690],
  [3226, 1300],
  [3096, 832],
  [2602, 650],
  [2121, 884],
  [1692, 468],
  [1172, 546],
  [834, 962],
  [418, 780],
  [80, 1196],
];
export const TRACK_WIDTH = 170; // asphalt width, world units
export const TRACK_SAMPLES = 720; // centreline samples around the loop

// Car physics (world units, seconds). 1 unit ~ 0.36 km/h at display scale.
export const CAR = {
  length: 38,
  width: 20,
  accel: 620, // engine force at low speed
  topSpeed: 830, // flat-out, world units / s
  brake: 1100,
  reverseTop: 220,
  drag: 0.00045, // quadratic drag coefficient
  rolling: 24, // rolling resistance
  steerRate: 2.6, // rad/s at full lock, scaled by speed
  grip: 9.5, // lateral velocity damping on asphalt (per second)
  driftGrip: 3.2, // lateral damping while drifting
  driftSteer: 1.35, // extra yaw while drifting
  grassDrag: 260, // extra drag off the asphalt
  wallBounce: 0.25, // speed kept after a wall scrape
  collideBounce: 0.55, // velocity exchanged in a car-car bump
};

// The four cars: silhouette + handling tell them apart at a glance.
export const CARS = [
  { name: 'EMBER', color: '#ff5a2a', dark: '#b3270e', topSpeed: 830, accel: 620, grip: 9.5, nose: 'wedge' },
  { name: 'AZURE', color: '#2f9dff', dark: '#1459a8', topSpeed: 845, accel: 590, grip: 8.6, nose: 'long' },
  { name: 'JADE', color: '#2fd67a', dark: '#0f7a3e', topSpeed: 815, accel: 660, grip: 10.4, nose: 'stub' },
  { name: 'VIOLET', color: '#b46bff', dark: '#5f2ea8', topSpeed: 838, accel: 605, grip: 9.0, nose: 'wedge' },
];

// Countdown timing.
export const COUNTDOWN = { light: 0.7, go: 0.45 };

// Colours.
export const COLORS = {
  grassA: '#3d7a33',
  grassB: '#356e2c',
  asphalt: '#33363d',
  asphaltEdge: '#e8e8e8',
  kerbRed: '#d43d2a',
  kerbWhite: '#f2f2f2',
  line: '#f5d90a',
  dirt: '#8a6b46',
  tree: '#1f5c22',
  treeDark: '#17451a',
  stand: '#7a4a21',
  standRoof: '#c9402e',
  hudBg: 'rgba(8, 12, 20, 0.72)',
  hudText: '#f4f6ff',
  hudDim: '#9aa7c2',
  gold: '#ffd23d',
};
