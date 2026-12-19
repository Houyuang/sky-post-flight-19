// audio.js — synthesized engine, wind and chimes. No audio files, no network.
// One job: make throttle and speed audible; starts on the first user gesture.

export function makeAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null;

  function start() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator();
    engine.type = "sawtooth";
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
    // Wind: looped filtered noise, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = buffer; wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass"; windFilter.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(ctx.destination);
    wind.start();
  }

  function update(plane) {
    if (!ctx) return;
    const t = ctx.currentTime;
    engine.frequency.setTargetAtTime(52 + plane.throttle * 88, t, 0.08);
    engineGain.gain.setTargetAtTime(plane.crashed ? 0 : 0.015 + plane.throttle * 0.05, t, 0.1);
    windGain.gain.setTargetAtTime(Math.min(0.06, plane.speed * 0.0007), t, 0.15);
  }

  function tone(freq, dur, type = "sine", gain = 0.08, when = 0) {
    if (!ctx) return;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    const t = ctx.currentTime + when;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  return {
    start, update,
    chime() { tone(880, 0.35); tone(1318, 0.5, "sine", 0.07, 0.12); },
    shutter() { tone(2200, 0.06, "square", 0.04); tone(1500, 0.08, "square", 0.04, 0.07); },
    thud() { tone(64, 0.5, "sine", 0.22); tone(42, 0.8, "sine", 0.18, 0.05); },
    splash() { tone(300, 0.4, "triangle", 0.06); },
    warning() { tone(620, 0.16, "square", 0.035); },
  };
}
