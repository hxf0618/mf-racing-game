# mf-racing-game

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/hxf0618/mf-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/hxf0618/mf-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Ember Ridge GP is an original top-down circuit racer: 3 laps, 4 cars, one loop with a hairpin that punishes late braking, flowing S-curves and a long sweeper home. Brake early for the hairpin, carry speed through the S-curves, and use the handbrake to drift — the three AI rivals run different cars (a grippy Jade, a fast Azure, a balanced Violet) and rubber-band to keep the field within half a second for the whole race. Countdown lights, lap counter, live speed readout, position, race timer, best lap, minimap, tyre smoke, wall sparks and a results table after the chequered flag.

## How to play

- **↑ / W** — accelerate
- **↓ / S** — brake & reverse
- **← → / A D** — steer
- **SPACE** — handbrake drift (hard steering at speed slides the tail out, leaves skid marks and smoke)
- **P** — pause, **M** — mute, **R** — restart, **ENTER / CLICK** — start the race
- Off the asphalt the grass drags you down; brush the barrier and you scrape speed off in sparks; bump a rival and you both lose momentum

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 (or serve `game/` with any static server — the game is plain files under `game/`, no build step, no network requests, all sound synthesized with WebAudio).

## Layout

- `game/index.html` — the page, a full-window canvas
- `game/src/config.js` — every tuning number, the track shape and the four cars
- `game/src/track.js` — the circuit: a Catmull-Rom loop sampled into a centreline, with curvature and nearest-point queries
- `game/src/car.js` — one racing car: acceleration, steering, grip, drift, grass drag, wall scrapes and car-car bumps
- `game/src/ai.js` — the rival drivers: look-ahead racing line, corner-speed braking, rubber-banding
- `game/src/race.js` — the race: countdown lights, laps, positions, timing, results
- `game/src/world.js` — the world: track, cars, race, scenery, skid marks, smoke and sparks
- `game/src/render.js` — everything drawn, including the HUD, minimap and the title / pause / results screens
- `game/src/input.js` — keyboard and pointer input
- `game/src/audio.js` — synthesized WebAudio sound: engine hum, tyre hiss, lights and lap chimes
- `game/src/random.js` — the seeded random stream behind the screenshot scenes
- `game/src/shots.js` — the deterministic `?shot=title|race|finish` scenes
- `game/src/main.js` — the fixed-step loop and screen state
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — three real renders of the game: title, mid-race lap 2, finish

---

<sub>Entered on [make.fun](https://make.fun/?ref=rgp2h1ss&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
