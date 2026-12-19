// Procedural soundtrack for the 28 second film, rendered offline with Web Audio.
import { mulberry32 } from './world/noise.js';

const SR = 48000;
const DURATION = 28.0;
const FPS = 24;

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const N = {
  D2: 38, A2: 45, D3: 50, Fs3: 54, A3: 57, E3: 52, G2: 43, B2: 47, G3: 55, B3: 59,
  D4: 62, E4: 64, Fs4: 66, G4: 67, A4: 69, B4: 71, D5: 74, E5: 76, Fs5: 78, A5: 81, B5: 83, D6: 86
};

function makeNoise(ctx, seconds, seed) {
  const rng = mulberry32(seed);
  const len = Math.ceil(seconds * SR);
  const buf = ctx.createBuffer(2, len, SR);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = rng() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = w * 0.55 + last * 3.0;
    }
  }
  return buf;
}

function makeImpulse(ctx, seconds, decay, seed) {
  const rng = mulberry32(seed);
  const len = Math.ceil(seconds * SR);
  const buf = ctx.createBuffer(2, len, SR);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      d[i] = (rng() * 2 - 1) * Math.pow(1 - t, decay) * (1 - Math.exp(-i / 260));
    }
  }
  return buf;
}

function setCurve(param, pts) {
  // pts: [[time, value, 'lin' | 'exp'], ...]
  for (const [t, v, mode] of pts) {
    if (mode === 'exp') param.exponentialRampToValueAtTime(Math.max(0.00001, v), t);
    else param.linearRampToValueAtTime(v, t);
  }
}

export async function renderSoundtrack() {
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * DURATION), SR);
  const noise = makeNoise(ctx, 6, 90210);

  // ----- master bus
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, 0);
  master.gain.exponentialRampToValueAtTime(0.92, 0.85);
  master.gain.setValueAtTime(0.92, 26.2);
  master.gain.exponentialRampToValueAtTime(0.0001, 28.0);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18; comp.knee.value = 18; comp.ratio.value = 2.2; comp.attack.value = 0.02; comp.release.value = 0.35;
  master.connect(comp); comp.connect(ctx.destination);

  // ----- reverb bus
  const reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse(ctx, 4.2, 2.4, 4711);
  const wet = ctx.createGain(); wet.gain.value = 0.55;
  reverb.connect(wet); wet.connect(master);

  // ----- noise beds: wind, high air, waterfall wash, deep rumble
  {
    const wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 360; lp.Q.value = 0.55;
    const g = ctx.createGain(); g.gain.value = 0.085;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.055;
    const lfoG = ctx.createGain(); lfoG.gain.value = 0.028;
    lfo.connect(lfoG); lfoG.connect(g.gain); lfo.start();
    wind.connect(lp); lp.connect(g); g.connect(master);
    wind.start();

    const air = ctx.createBufferSource(); air.buffer = noise; air.loop = true; air.playbackRate.value = 1.31;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.55;
    const ag = ctx.createGain(); ag.gain.value = 0.018;
    air.connect(bp); bp.connect(ag); ag.connect(master);
    air.start();

    const wash = ctx.createBufferSource(); wash.buffer = noise; wash.loop = true; wash.playbackRate.value = 1.53;
    const wbp = ctx.createBiquadFilter(); wbp.type = 'bandpass'; wbp.frequency.value = 760; wbp.Q.value = 0.42;
    const wg = ctx.createGain();
    wg.gain.setValueCurveAtTime(new Float32Array([0.028, 0.032, 0.046, 0.052, 0.03, 0.026, 0.032, 0.036, 0.024]), 0, DURATION);
    wash.connect(wbp); wbp.connect(wg); wg.connect(master);
    const wl = ctx.createOscillator(); wl.frequency.value = 0.09;
    const wlg = ctx.createGain(); wlg.gain.value = 0.01; wl.connect(wlg); wlg.connect(wg.gain); wl.start();
    wash.start();

    // soft low drone
    const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = mtof(N.D2) * 0.5;
    const subG = ctx.createGain(); subG.gain.setValueAtTime(0.0001, 0); subG.gain.exponentialRampToValueAtTime(0.045, 2.2);
    subG.gain.setValueAtTime(0.045, 22.0); subG.gain.exponentialRampToValueAtTime(0.06, 25.2); subG.gain.exponentialRampToValueAtTime(0.0001, 28.0);
    sub.connect(subG); subG.connect(master); sub.start();
  }

  // ----- pad chords (two gently detuned voices per note)
  function pad(start, end, notes, peak = 0.62, cutoff = 620) {
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = 0.45;
    filter.frequency.setValueAtTime(cutoff, Math.max(0, start));
    const cg = ctx.createGain();
    const t0 = Math.max(0, start - 0.15), tA = Math.min(end, start + 1.5), tR = end + 1.6;
    cg.gain.setValueAtTime(0.0001, t0);
    cg.gain.exponentialRampToValueAtTime(0.16 * peak, tA);
    cg.gain.setValueAtTime(0.16 * peak, Math.max(tA + 0.05, end - 0.5));
    cg.gain.exponentialRampToValueAtTime(0.0001, tR);
    filter.connect(cg);
    const dry = ctx.createGain(); dry.gain.value = 0.8; cg.connect(dry); dry.connect(master);
    const send = ctx.createGain(); send.gain.value = 0.55; cg.connect(send); send.connect(reverb);
    notes.forEach((m, idx) => {
      const f = mtof(m);
      for (const [type, det, lvl, pan] of [['sine', -4, 0.62, ((idx % 2) * 2 - 1) * 0.35], ['triangle', 5, 0.28, -((idx % 2) * 2 - 1) * 0.3]]) {
        const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det;
        const og = ctx.createGain(); og.gain.value = lvl / Math.sqrt(notes.length);
        let out = og;
        if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; og.connect(p); out = p; }
        o.connect(og); out.connect(filter);
        o.start(t0); o.stop(tR + 0.1);
      }
    });
  }

  pad(0.0, 4.7, [N.D2, N.A2, N.D3, N.Fs3, N.A3], 0.55, 560);
  pad(4.45, 8.4, [N.G2, N.D3, N.G3, N.B3, N.D4], 0.58, 760);
  pad(8.2, 12.15, [N.D2, N.A2, N.Fs3, N.A3, N.D4], 0.58, 720);
  pad(11.95, 15.65, [N.B2, N.Fs3, N.B3, N.D4, N.Fs4], 0.62, 680);
  pad(15.45, 18.65, [N.A2, N.E3, N.A3, N.B3, N.E4], 0.42, 560);
  pad(18.45, 22.15, [N.G2, N.D3, N.G3, N.B3, N.E4], 0.64, 780);
  pad(21.95, 25.15, [N.D2, N.A2, N.D3, N.Fs3, N.A3, N.E4], 0.68, 840);
  pad(24.95, 28.4, [N.D2, N.A2, N.D3, N.Fs3, N.A3, N.D4, N.A4], 0.72, 880);

  // high airy shimmer in the opening & finale
  function shimmer(start, end, midi, amp = 0.012) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(midi);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.21;
    const lg = ctx.createGain(); lg.gain.value = 6; lfo.connect(lg); lg.connect(o.detune); lfo.start(start); lfo.stop(end + 4);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, start); g.gain.exponentialRampToValueAtTime(amp, start + 1.8);
    g.gain.exponentialRampToValueAtTime(0.0001, end + 3.2);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; o.connect(g);
    if (p) { p.pan.value = (midi % 2 === 0) ? 0.45 : -0.45; g.connect(p); p.connect(master); p.connect(reverb); } else { g.connect(master); g.connect(reverb); }
    o.start(start); o.stop(end + 3.6);
  }
  shimmer(0.3, 4.5, N.A5, 0.009);
  shimmer(1.2, 4.2, N.E5, 0.007);
  shimmer(21.9, 25.0, N.A5, 0.01);
  shimmer(22.6, 25.0, N.D6, 0.006);
  shimmer(25.0, 27.4, N.D6, 0.007);

  // ----- plucked string (guzheng-like)
  function pluck(time, midi, vel = 0.12, pan = 0, dur = 3.0) {
    const f = mtof(midi);
    const out = ctx.createGain(); out.gain.value = 1;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5;
    lp.frequency.setValueAtTime(3000, time); lp.frequency.exponentialRampToValueAtTime(1100, time + 1.6);
    const dry = ctx.createGain(); dry.gain.value = 0.72;
    const send = ctx.createGain(); send.gain.value = 0.6;
    lp.connect(out);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; out.connect(p); p.connect(dry); p.connect(send); } else { out.connect(dry); out.connect(send); }
    dry.connect(master); send.connect(reverb);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(vel, time + 0.008);
    env.gain.exponentialRampToValueAtTime(vel * 0.38, time + 0.28);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    env.connect(lp);
    const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.setValueAtTime(f, time); o1.frequency.linearRampToValueAtTime(f * 1.0018, time + 0.4); o1.detune.setValueAtTime(-5, time);
    o1.connect(env); o1.start(time); o1.stop(time + dur + 0.1);
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.setValueAtTime(f * 2, time);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, time); g2.gain.exponentialRampToValueAtTime(vel * 0.26, time + 0.01); g2.gain.exponentialRampToValueAtTime(0.0001, time + 1.1);
    o2.connect(g2); g2.connect(lp); o2.start(time); o2.stop(time + 1.2);
    const o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.setValueAtTime(f * 3, time);
    const g3 = ctx.createGain(); g3.gain.setValueAtTime(0.0001, time); g3.gain.exponentialRampToValueAtTime(vel * 0.08, time + 0.012); g3.gain.exponentialRampToValueAtTime(0.0001, time + 0.45);
    o3.connect(g3); g3.connect(lp); o3.start(time); o3.stop(time + 0.5);
  }

  const plucks = [
    // S01 prologue
    [1.05, N.D4, 0.12, -0.25], [1.72, N.A4, 0.1, 0.2], [2.45, N.Fs4, 0.1, -0.15], [3.12, N.E4, 0.09, 0.3], [3.72, N.D4, 0.11, -0.1],
    // S02 cloud stair
    [4.95, N.A3, 0.11, -0.3], [5.42, N.D4, 0.12, 0.15], [5.9, N.E4, 0.1, -0.15], [6.45, N.Fs4, 0.11, 0.25], [7.0, N.A4, 0.11, -0.2], [7.5, N.Fs4, 0.09, 0.15], [7.86, N.E4, 0.08, -0.1],
    // S03 mirror lake
    [8.62, N.D4, 0.11, -0.2], [9.05, N.E4, 0.1, 0.25], [9.5, N.Fs4, 0.11, -0.25], [9.95, N.A4, 0.12, 0.15], [10.4, N.B4, 0.1, -0.15], [10.86, N.A4, 0.1, 0.2], [11.3, N.Fs4, 0.09, -0.2], [11.62, N.E4, 0.08, 0.1],
    // S04 peach village
    [12.36, N.B3, 0.11, -0.2], [12.82, N.D4, 0.12, 0.2], [13.3, N.Fs4, 0.12, -0.25], [13.82, N.E4, 0.1, 0.15], [14.28, N.D4, 0.11, -0.15], [14.74, N.B3, 0.1, 0.25], [15.12, N.Fs4, 0.08, -0.1],
    // S05 close-up
    [15.86, N.A3, 0.1, -0.15], [16.38, N.E4, 0.1, 0.2], [16.92, N.A4, 0.11, -0.2], [17.42, N.Fs4, 0.09, 0.15], [17.9, N.E4, 0.1, -0.1], [18.22, N.B3, 0.08, 0.2],
    // S06 bridge & pagoda
    [18.86, N.G3, 0.11, -0.25], [19.26, N.D4, 0.12, 0.2], [19.7, N.G4, 0.1, -0.2], [20.1, N.B4, 0.11, 0.25], [20.52, N.A4, 0.1, -0.15], [20.94, N.Fs4, 0.1, 0.2], [21.34, N.E4, 0.09, -0.2], [21.66, N.D4, 0.08, 0.1],
    // S07 sea of clouds
    [22.42, N.D4, 0.12, -0.2], [22.92, N.A4, 0.11, 0.2], [23.42, N.Fs4, 0.1, -0.25], [23.88, N.E4, 0.1, 0.2], [24.32, N.D4, 0.1, -0.1], [24.7, N.A3, 0.09, 0.25],
    // S08 end card
    [25.28, N.D4, 0.11, -0.15], [25.62, N.Fs4, 0.1, 0.2], [25.96, N.A4, 0.1, -0.2], [26.32, N.D5, 0.11, 0.15], [26.72, N.A4, 0.09, -0.15], [27.06, N.Fs4, 0.07, 0.1]
  ];
  for (const [t, m, v, pan] of plucks) pluck(t, m, v, pan, 3.1);

  // ----- breathy reed lead (dizi-like) in the warm and night sections
  function reed(time, midi, dur, amp = 0.03, pan = 0) {
    const f = mtof(midi);
    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 2.003;
    const v = ctx.createOscillator(); v.frequency.value = 5.1; const vg = ctx.createGain(); vg.gain.value = 7; v.connect(vg); vg.connect(o1.detune); v.connect(vg); vg.connect(o2.detune);
    const g2 = ctx.createGain(); g2.gain.value = 0.16;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time); env.gain.exponentialRampToValueAtTime(amp, time + 0.32); env.gain.setValueAtTime(amp, time + Math.max(0.34, dur - 0.4)); env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.35);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1900; lp.Q.value = 0.4;
    o1.connect(env); o2.connect(g2); g2.connect(env); env.connect(lp);
    let out = lp;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; lp.connect(p); out = p; }
    const dry = ctx.createGain(); dry.gain.value = 0.55; out.connect(dry); dry.connect(master);
    const send = ctx.createGain(); send.gain.value = 0.7; out.connect(send); send.connect(reverb);
    o1.start(time); o2.start(time); v.start(time); o1.stop(time + dur + 0.45); o2.stop(time + dur + 0.45); v.stop(time + dur + 0.45);
  }
  reed(12.75, N.Fs4, 1.45, 0.032, -0.2);
  reed(14.0, N.E4, 1.25, 0.03, 0.2);
  reed(19.75, N.B4, 1.3, 0.032, 0.25);
  reed(20.85, N.A4, 1.25, 0.03, -0.2);
  reed(22.62, N.A4, 1.7, 0.033, 0.15);
  reed(23.82, N.Fs4, 1.35, 0.03, -0.2);
  reed(24.55, N.D5, 1.35, 0.028, 0.2);
  reed(25.75, N.A4, 1.9, 0.03, -0.1);

  // ----- bells & chimes on cuts
  function bell(time, midi, amp = 0.024, pan = 0, dur = 4.2) {
    const f = mtof(midi);
    [1, 1.5, 2.0, 2.98].forEach((ratio, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * ratio * (1 + (i % 2 ? 0.0012 : -0.0008));
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(amp / (i + 1.2), time + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur - i * 0.65);
      let out = g;
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan + (i - 1.5) * 0.12; g.connect(p); out = p; }
      o.connect(g); out.connect(master); const s = ctx.createGain(); s.gain.value = 0.7; out.connect(s); s.connect(reverb);
      o.start(time); o.stop(time + dur + 0.2);
    });
  }
  bell(0.55, N.A5, 0.022, -0.25);
  bell(4.52, N.D6, 0.024, 0.3);
  bell(8.27, N.B5, 0.022, -0.3);
  bell(12.02, N.A5, 0.026, 0.25);
  bell(15.52, N.Fs5, 0.024, -0.2);
  bell(18.52, N.B5, 0.026, 0.3);
  bell(22.02, N.D6, 0.026, -0.3);
  bell(25.02, N.A5, 0.028, 0.25, 5.0);
  bell(25.52, N.D5, 0.02, -0.2, 4.8);
  bell(26.4, N.A5, 0.015, 0.3, 4.2);
  // low gong at the opening & the finale
  function gong(time, amp = 0.04) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(mtof(N.D3), time); o.frequency.exponentialRampToValueAtTime(mtof(N.D3) * 0.985, time + 4);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(amp, time + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, time + 4.5);
    o.connect(g); g.connect(master); const s = ctx.createGain(); s.gain.value = 0.3; g.connect(s); s.connect(reverb);
    o.start(time); o.stop(time + 4.7);
  }
  gong(0.25, 0.035);
  gong(25.05, 0.04);

  // ----- soft risers into each cut
  function riser(cut) {
    const t0 = Math.max(0, cut - 0.85);
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(220, t0); bp.frequency.exponentialRampToValueAtTime(1500, cut - 0.05); bp.frequency.exponentialRampToValueAtTime(500, cut + 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.07, cut - 0.06); g.gain.exponentialRampToValueAtTime(0.0001, cut + 0.38);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.connect(bp); bp.connect(g);
    if (p) { p.pan.value = Math.sin(cut) * 0.35; g.connect(p); p.connect(master); const s = ctx.createGain(); s.gain.value = 0.4; p.connect(s); s.connect(reverb); } else { g.connect(master); }
    src.start(t0); src.stop(cut + 0.5);
    // low thump swell
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(mtof(N.D2), cut - 0.4); o.frequency.exponentialRampToValueAtTime(mtof(N.D2) * 0.72, cut + 0.5);
    const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, Math.max(0, cut - 0.5)); og.gain.exponentialRampToValueAtTime(0.075, cut - 0.04); og.gain.exponentialRampToValueAtTime(0.0001, cut + 0.55);
    o.connect(og); og.connect(master); o.start(Math.max(0, cut - 0.5)); o.stop(cut + 0.65);
  }
  for (const s of [4.5, 8.25, 12.0, 15.5, 18.5, 22.0, 25.0]) riser(s);

  const buffer = await ctx.startRendering();
  return buffer;
}

// 24-bit PCM stereo WAV (RIFF)
export function encodeWav24(buffer) {
  const ch = 2, frames = buffer.length, sr = buffer.sampleRate;
  const dataBytes = frames * ch * 3;
  const out = new ArrayBuffer(44 + dataBytes);
  const v = new DataView(out);
  const wr = (off, str) => { for (let i = 0; i < str.length; i++) v.setUint8(off + i, str.charCodeAt(i)); };
  wr(0, 'RIFF'); v.setUint32(4, 36 + dataBytes, true); wr(8, 'WAVE');
  wr(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * ch * 3, true); v.setUint16(32, ch * 3, true); v.setUint16(34, 24, true);
  wr(36, 'data'); v.setUint32(40, dataBytes, true);
  const l = buffer.getChannelData(0), r = buffer.getChannelData(1);
  let p = 44;
  for (let i = 0; i < frames; i++) {
    for (const s of [l[i], r[i]]) {
      const x = Math.max(-1, Math.min(1, s));
      const val = Math.round(x * 8388607);
      v.setUint8(p++, val & 0xff); v.setUint8(p++, (val >> 8) & 0xff); v.setUint8(p++, (val >> 16) & 0xff);
    }
  }
  return new Blob([out], { type: 'audio/wav' });
}

export async function downloadSoundtrack(filename = 'soundtrack.wav') {
  const buffer = await renderSoundtrack();
  let peak = 0, sum = 0, n = 0;
  for (let c = 0; c < 2; c++) { const d = buffer.getChannelData(c); for (let i = 0; i < d.length; i += 7) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += d[i] * d[i]; n++; } }
  const blob = encodeWav24(buffer);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return { duration: buffer.duration, sampleRate: buffer.sampleRate, channels: buffer.numberOfChannels, bytes: blob.size, peak: +peak.toFixed(4), rms: +Math.sqrt(sum / n).toFixed(4) };
}

if (typeof window !== 'undefined') {
  window.__VIDEO_AUDIO = { renderSoundtrack, downloadSoundtrack };
}