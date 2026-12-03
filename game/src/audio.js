// Synthesized sound: no audio files, everything is WebAudio oscillators
// and filtered noise, built at run time. Engine hum follows speed, tyres
// hiss while drifting, the lights beep, the line chimes.

export function createAudio() {
  return {
    ctx: null,
    engine: null,
    engineGain: null,
    skid: null,
    skidGain: null,
    muted: false,
    started: false,
  };
}

function noiseBuffer(ctx) {
  const len = ctx.sampleRate * 1;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function ensureAudio(audio) {
  if (audio.started) {
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 60;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    engine.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engine.start();

    const skid = ctx.createBufferSource();
    skid.buffer = noiseBuffer(ctx);
    skid.loop = true;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1100;
    skidFilter.Q.value = 0.8;
    const skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skid.connect(skidFilter);
    skidFilter.connect(skidGain);
    skidGain.connect(ctx.destination);
    skid.start();

    audio.ctx = ctx;
    audio.engine = engine;
    audio.engineGain = engineGain;
    audio.skidGain = skidGain;
    audio.started = true;
  } catch {
    // No audio on this machine: the game plays silent.
  }
}

function beep(audio, freq, dur, vol, when = 0) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const g = audio.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g);
  g.connect(audio.ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function beepLight(audio) { beep(audio, 440, 0.16, 0.25); }
export function beepGo(audio) { beep(audio, 880, 0.4, 0.3); }
export function chimeLap(audio) { beep(audio, 660, 0.12, 0.22); beep(audio, 990, 0.2, 0.22, 0.12); }

/** Per-frame audio: engine pitch follows speed, skid follows drifting. */
export function updateAudio(audio, player, racing) {
  if (!audio.started || !audio.ctx) return;
  const t = audio.ctx.currentTime;
  const targetEngine = audio.muted ? 0 : racing ? 0.05 + (player.speed / 830) * 0.075 : 0.02;
  audio.engineGain.gain.setTargetAtTime(targetEngine, t, 0.08);
  audio.engine.frequency.setTargetAtTime(55 + (player.speed / 830) * 165 + (player.throttle > 0 ? 12 : 0), t, 0.1);
  const targetSkid = audio.muted ? 0 : player.drifting || player.scraping ? 0.11 : player.smoke > 0.4 ? 0.05 : 0;
  audio.skidGain.gain.setTargetAtTime(targetSkid, t, 0.05);
}
