import type { TrackId } from "../patterns";

/**
 * Synthesized drum voices. Every voice builds a short-lived node graph that
 * connects to `out`. The graph starts at `t` (AudioContext time) and stops
 * itself.
 * `v` is the linear gain of the hit (velocity times track volume).
 */
export interface VoiceContext {
  ctx: AudioContext;
  out: AudioNode;
  noise: AudioBuffer;
  /** The gain node of the ringing open hat, so a closed hat can choke it */
  openHat: { gain: GainNode; until: number } | null;
}

type Voice = (vc: VoiceContext, t: number, v: number) => void;

const env = (
  g: GainNode,
  t: number,
  peak: number,
  decay: number,
  attack = 0.001,
) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
};

const noiseSource = (vc: VoiceContext, t: number, duration: number) => {
  const src = vc.ctx.createBufferSource();
  src.buffer = vc.noise;
  // start somewhere random in the buffer so repeated hits don't sound identical
  src.start(
    t,
    Math.random() * (vc.noise.duration - duration - 0.05),
    duration + 0.05,
  );
  return src;
};

const kick: Voice = (vc, t, v) => {
  const { ctx } = vc;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(165, t);
  osc.frequency.exponentialRampToValueAtTime(52, t + 0.09);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.45);
  env(g, t, v * 1.1, 0.48, 0.002);
  osc.connect(g).connect(vc.out);
  osc.start(t);
  osc.stop(t + 0.55);

  // a tiny click for the beater
  const click = ctx.createOscillator();
  const cg = ctx.createGain();
  click.type = "square";
  click.frequency.setValueAtTime(1400, t);
  env(cg, t, v * 0.18, 0.012);
  click.connect(cg).connect(vc.out);
  click.start(t);
  click.stop(t + 0.03);
};

const snare: Voice = (vc, t, v) => {
  const { ctx } = vc;
  const tone = ctx.createOscillator();
  const tg = ctx.createGain();
  tone.type = "triangle";
  tone.frequency.setValueAtTime(240, t);
  tone.frequency.exponentialRampToValueAtTime(170, t + 0.08);
  env(tg, t, v * 0.55, 0.11);
  tone.connect(tg).connect(vc.out);
  tone.start(t);
  tone.stop(t + 0.15);

  const n = noiseSource(vc, t, 0.25);
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 1200;
  const ng = ctx.createGain();
  env(ng, t, v * 0.7, 0.2);
  n.connect(hp).connect(ng).connect(vc.out);
};

const clap: Voice = (vc, t, v) => {
  const { ctx } = vc;
  const n = noiseSource(vc, t, 0.35);
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1150;
  bp.Q.value = 1.1;
  const g = ctx.createGain();
  const p = v * 0.95;
  // three quick slaps, then the room tail
  g.gain.setValueAtTime(0.0001, t);
  for (const [i, offset] of [0, 0.011, 0.022].entries()) {
    g.gain.setValueAtTime(p * (1 - i * 0.12), t + offset);
    g.gain.exponentialRampToValueAtTime(p * 0.15, t + offset + 0.009);
  }
  g.gain.setValueAtTime(p * 0.8, t + 0.033);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  n.connect(bp).connect(g).connect(vc.out);
};

/** 808-style metal: six detuned square waves, band-limited */
const metal = (vc: VoiceContext, t: number, duration: number) => {
  const { ctx } = vc;
  const mix = ctx.createGain();
  mix.gain.value = 0.25;
  for (const ratio of [2, 3, 4.16, 5.43, 6.79, 8.21]) {
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.value = 40 * ratio;
    o.connect(mix);
    o.start(t);
    o.stop(t + duration + 0.05);
  }
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 10000;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 7000;
  mix.connect(bp).connect(hp);
  return hp;
};

const chokeOpenHat = (vc: VoiceContext, t: number) => {
  const oh = vc.openHat;
  if (!oh || t >= oh.until) return;
  oh.gain.gain.cancelScheduledValues(t);
  oh.gain.gain.setTargetAtTime(0.0001, t, 0.008);
  vc.openHat = null;
};

const closedHat: Voice = (vc, t, v) => {
  chokeOpenHat(vc, t);
  const src = metal(vc, t, 0.08);
  const g = vc.ctx.createGain();
  env(g, t, v * 0.9, 0.06);
  src.connect(g).connect(vc.out);
};

const openHat: Voice = (vc, t, v) => {
  chokeOpenHat(vc, t);
  const src = metal(vc, t, 0.45);
  const g = vc.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v * 0.8, t + 0.002);
  g.gain.exponentialRampToValueAtTime(v * 0.3, t + 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
  src.connect(g).connect(vc.out);
  vc.openHat = { gain: g, until: t + 0.45 };
};

const tom: Voice = (vc, t, v) => {
  const { ctx } = vc;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(190, t);
  o.frequency.exponentialRampToValueAtTime(105, t + 0.3);
  env(g, t, v * 0.95, 0.38, 0.002);
  o.connect(g).connect(vc.out);
  o.start(t);
  o.stop(t + 0.45);

  const n = noiseSource(vc, t, 0.05);
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 3000;
  const ng = ctx.createGain();
  env(ng, t, v * 0.15, 0.03);
  n.connect(lp).connect(ng).connect(vc.out);
};

const rim: Voice = (vc, t, v) => {
  const { ctx } = vc;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 400;
  const g = ctx.createGain();
  env(g, t, v * 0.75, 0.035);
  for (const [freq, type] of [
    [455, "triangle"],
    [1667, "square"],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.connect(hp);
    o.start(t);
    o.stop(t + 0.06);
  }
  hp.connect(g).connect(vc.out);
};

const cowbell: Voice = (vc, t, v) => {
  const { ctx } = vc;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 800;
  bp.Q.value = 1.6;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v * 0.7, t + 0.002);
  g.gain.exponentialRampToValueAtTime(v * 0.22, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
  for (const freq of [540, 800]) {
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.value = freq;
    o.connect(bp);
    o.start(t);
    o.stop(t + 0.4);
  }
  bp.connect(g).connect(vc.out);
};

export const VOICES: Record<TrackId, Voice> = {
  kick,
  snare,
  clap,
  closedHat,
  openHat,
  tom,
  rim,
  cowbell,
};
