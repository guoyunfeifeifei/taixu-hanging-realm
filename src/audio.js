// Procedural cloud-realm soundscape: wind, distant water, warm pad, guqin-like plucks and bells.
// No audio files — everything is synthesised live with Web Audio.

const PENTA = [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99];

function makeNoiseBuffer(ctx, seconds = 4) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    // brown-ish smoothing for a softer wind
    last = (last + 0.02 * white) / 1.02;
    d[i] = white * 0.55 + last * 3.2;
  }
  return buf;
}

function makeImpulse(ctx, seconds = 3.2, decay = 2.6) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (1 - Math.exp(-i / 300));
    }
  }
  return buf;
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.timers = [];
    this.nextPluck = 0;
    this.nextBell = 0;
    this.lastIdx = 0;
    this.volume = 0.72;
  }

  _build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    const ctx = new AC();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    this.master = master;

    // reverb bus
    const conv = ctx.createConvolver();
    conv.buffer = makeImpulse(ctx);
    const wet = ctx.createGain(); wet.gain.value = 0.5;
    conv.connect(wet); wet.connect(master);
    this.reverb = conv;

    const noise = makeNoiseBuffer(ctx, 5);
    this.noiseBuf = noise;

    // wind bed
    const windSrc = ctx.createBufferSource(); windSrc.buffer = noise; windSrc.loop = true;
    const windLP = ctx.createBiquadFilter(); windLP.type = 'lowpass'; windLP.frequency.value = 380; windLP.Q.value = 0.6;
    const windGain = ctx.createGain(); windGain.gain.value = 0.22;
    windSrc.connect(windLP); windLP.connect(windGain); windGain.connect(master);
    const windLFO = ctx.createOscillator(); windLFO.frequency.value = 0.06;
    const windLFOG = ctx.createGain(); windLFOG.gain.value = 0.08;
    windLFO.connect(windLFOG); windLFOG.connect(windGain.gain);
    const wind2 = ctx.createBiquadFilter(); wind2.type = 'bandpass'; wind2.frequency.value = 1250; wind2.Q.value = 0.5;
    const wind2Gain = ctx.createGain(); wind2Gain.gain.value = 0.05;
    windSrc.connect(wind2); wind2.connect(wind2Gain); wind2Gain.connect(master);
    windSrc.start(); windLFO.start();

    // distant waterfall wash
    const waterSrc = ctx.createBufferSource(); waterSrc.buffer = noise; waterSrc.loop = true; waterSrc.playbackRate.value = 1.37;
    const wbp = ctx.createBiquadFilter(); wbp.type = 'bandpass'; wbp.frequency.value = 720; wbp.Q.value = 0.45;
    const wGain = ctx.createGain(); wGain.gain.value = 0.055;
    waterSrc.connect(wbp); wbp.connect(wGain); wGain.connect(master);
    const wLFO = ctx.createOscillator(); wLFO.frequency.value = 0.11;
    const wLFOG = ctx.createGain(); wLFOG.gain.value = 0.018;
    wLFO.connect(wLFOG); wLFOG.connect(wGain.gain);
    waterSrc.start(); wLFO.start();

    // warm drone pad (open fifths in D gong mode)
    const padFilter = ctx.createBiquadFilter(); padFilter.type = 'lowpass'; padFilter.frequency.value = 520; padFilter.Q.value = 0.4;
    const padGain = ctx.createGain(); padGain.gain.value = 0.055;
    padFilter.connect(padGain); padGain.connect(master);
    const padNotes = [[73.42, 'sine', 0.5], [110.0, 'triangle', 0.34], [146.83, 'sine', 0.32], [220.0, 'triangle', 0.14], [329.63, 'sine', 0.06]];
    for (const [f, type, g] of padNotes) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
      const og = ctx.createGain(); og.gain.value = g;
      const det = ctx.createOscillator(); det.frequency.value = 0.05 + Math.random() * 0.09;
      const detG = ctx.createGain(); detG.gain.value = 0.9;
      det.connect(detG); detG.connect(o.detune);
      o.connect(og); og.connect(padFilter);
      o.start(); det.start();
    }
    const padLFO = ctx.createOscillator(); padLFO.frequency.value = 0.035;
    const padLFOG = ctx.createGain(); padLFOG.gain.value = 160;
    padLFO.connect(padLFOG); padLFOG.connect(padFilter.frequency); padLFO.start();

    this.nextPluck = ctx.currentTime + 0.8;
    this.nextBell = ctx.currentTime + 4.2;
    return true;
  }

  _pluck(freq, when, vel = 0.16) {
    const ctx = this.ctx;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const out = ctx.createGain();
    const mellow = ctx.createBiquadFilter(); mellow.type = 'lowpass'; mellow.frequency.value = 2400; mellow.Q.value = 0.4;
    const dry = ctx.createGain(); dry.gain.value = 0.55;
    mellow.connect(out);
    if (pan) { out.connect(pan); pan.connect(dry); pan.connect(this.reverb); pan.pan.value = Math.random() * 1.2 - 0.6; }
    else { out.connect(dry); out.connect(this.reverb); }
    dry.connect(this.master);

    // two slightly detuned voices: plucked string body + octave shimmer
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(vel, when + 0.012);
    env.gain.exponentialRampToValueAtTime(vel * 0.32, when + 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, when + 3.2);
    env.connect(mellow);
    const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.setValueAtTime(freq, when);
    o1.frequency.linearRampToValueAtTime(freq * 1.002, when + 0.25);
    o1.detune.setValueAtTime(-6, when);
    o1.connect(env);
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2.0, when);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, when);
    g2.gain.exponentialRampToValueAtTime(vel * 0.3, when + 0.01);
    g2.gain.exponentialRampToValueAtTime(0.0001, when + 1.2);
    o2.connect(g2); g2.connect(mellow);
    o1.start(when); o1.stop(when + 3.4);
    o2.start(when); o2.stop(when + 1.5);
  }

  _bell(when) {
    const ctx = this.ctx;
    const freqs = [1046.5, 1567.98, 2093.0];
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.002);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.022 / (i + 1), when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 3.8 - i * 0.7);
      o.connect(g); g.connect(this.master); g.connect(this.reverb);
      o.start(when); o.stop(when + 4.2);
    });
  }

  _schedule() {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const horizon = ctx.currentTime + 0.7;
    while (this.nextPluck < horizon) {
      // wandering phrase: step mostly by pentatonic neighbours
      const dir = Math.random() < 0.55 ? 1 : -1;
      let idx = Math.max(2, Math.min(PENTA.length - 1, this.lastIdx + dir * (Math.random() < 0.72 ? 1 : 2)));
      if (Math.random() < 0.18) idx = Math.floor(Math.random() * PENTA.length);
      this.lastIdx = idx;
      this._pluck(PENTA[idx], this.nextPluck, 0.11 + Math.random() * 0.07);
      if (Math.random() < 0.22) this._pluck(PENTA[Math.max(0, idx - 2)], this.nextPluck + 0.28, 0.06);
      this.nextPluck += 1.6 + Math.random() * 3.1;
    }
    while (this.nextBell < horizon) {
      this._bell(this.nextBell);
      this.nextBell += 11 + Math.random() * 9;
    }
  }

  async start() {
    if (!this.ctx) {
      if (!this._build()) return false;
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.enabled = true;
    const t = this.ctx.currentTime;
    // never try to schedule notes that "would have" played while muted
    this.nextPluck = Math.max(this.nextPluck || 0, t + 0.8);
    this.nextBell = Math.max(this.nextBell || 0, t + 4.2);
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), t);
    this.master.gain.exponentialRampToValueAtTime(this.volume, t + 1.6);
    if (!this.timer) this.timer = setInterval(() => this._schedule(), 350);
    return true;
  }

  stop() {
    this.enabled = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), t);
      this.master.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    }
  }
}
