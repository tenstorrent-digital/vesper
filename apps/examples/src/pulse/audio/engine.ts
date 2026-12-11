import { STEPS, TRACKS, type Pattern, type TrackId } from "../patterns";
import { VOICES, type VoiceContext } from "./voices";

export interface MixerChannel {
  /** 0 to 100 */
  volume: number;
  mute: boolean;
  solo: boolean;
}

export type Mixer = Record<TrackId, MixerChannel>;

/** Everything the scheduler reads on each tick. Read through a getter so it's always current. */
export interface EngineSnapshot {
  pattern: Pattern;
  bpm: number;
  /** MPC-style swing, 50 (straight) to 75 */
  swing: number;
  mixer: Mixer;
  /** 0 to 100 */
  master: number;
}

export interface ScheduledStep {
  step: number;
  time: number;
}

const LOOKAHEAD_S = 0.12;
const TICK_MS = 25;

const velocityGain = (accent: boolean) => (accent ? 1 : 0.62);
/** Perceptual-ish volume curve */
const volumeGain = (v: number) => (v <= 0 ? 0 : (v / 100) ** 1.6);

export const isAudible = (mixer: Mixer, id: TrackId) => {
  const anySolo = TRACKS.some((t) => mixer[t.id].solo);
  return anySolo ? mixer[id].solo : !mixer[id].mute;
};

/**
 * A lookahead step sequencer on top of the Web Audio clock. A `setInterval`
 * timer schedules every step that falls inside the next `LOOKAHEAD_S` seconds
 * at a sample-accurate time, and records it in `queue` so the UI can draw the
 * playhead in sync with what you hear.
 */
export class DrumEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private voice: VoiceContext | null = null;
  private timer: number | null = null;
  private starting = false;
  private run = 0;
  private nextStep = 0;
  private nextTime = 0;
  readonly queue: ScheduledStep[] = [];
  analyser: AnalyserNode | null = null;

  constructor(private readonly read: () => EngineSnapshot) {}

  get playing() {
    return this.timer !== null;
  }

  get currentTime() {
    return this.ctx?.currentTime ?? 0;
  }

  /** Creates the AudioContext on first use. Throws if Web Audio isn't available. */
  private ensure(): AudioContext {
    if (this.ctx) return this.ctx;
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) throw new Error("Web Audio isn't supported in this browser");

    const ctx = new Ctor({ latencyHint: "interactive" });
    const bus = ctx.createGain();
    bus.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.12;
    const master = ctx.createGain();
    master.gain.value = volumeGain(this.read().master);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.6;
    bus
      .connect(comp)
      .connect(master)
      .connect(analyser)
      .connect(ctx.destination);

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this.ctx = ctx;
    this.master = master;
    this.analyser = analyser;
    this.voice = { ctx, out: bus, noise, openHat: null };
    return ctx;
  }

  /** Resumes a suspended context. Browsers only allow this after a user gesture. */
  private async wake() {
    const ctx = this.ensure();
    if (ctx.state === "suspended") {
      // resume() can stay pending (or reject) without a user gesture, so don't wait on it forever
      await Promise.race([
        ctx.resume().catch(() => undefined),
        new Promise((resolve) => window.setTimeout(resolve, 250)),
      ]);
    }
    return ctx;
  }

  setMasterVolume(v: number) {
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(volumeGain(v), this.ctx.currentTime, 0.02);
  }

  async start() {
    if (this.playing || this.starting) return;
    this.starting = true;
    const run = ++this.run;
    const ctx = await this.wake();
    this.starting = false;
    // stop() was called while we were waiting on the context
    if (run !== this.run) return;
    this.nextStep = 0;
    this.nextTime = ctx.currentTime + 0.06;
    this.queue.length = 0;
    this.tick();
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
  }

  stop() {
    this.run++;
    this.starting = false;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.queue.length = 0;
  }

  /** Plays one hit right now, for auditioning and finger drumming */
  async trigger(id: TrackId, accent = true) {
    const ctx = await this.wake();
    const { mixer } = this.read();
    this.play(id, ctx.currentTime + 0.005, accent, mixer[id].volume);
  }

  private play(id: TrackId, time: number, accent: boolean, volume: number) {
    if (!this.voice) return;
    const v = velocityGain(accent) * volumeGain(volume);
    if (v <= 0) return;
    VOICES[id](this.voice, time, v);
  }

  private tick() {
    const ctx = this.ctx;
    if (!ctx) return;
    // if the tab was asleep, skip ahead instead of firing a burst of late steps
    if (this.nextTime < ctx.currentTime - 0.2)
      this.nextTime = ctx.currentTime + 0.05;

    while (this.nextTime < ctx.currentTime + LOOKAHEAD_S) {
      const snap = this.read();
      const sixteenth = 60 / snap.bpm / 4;
      const step = this.nextStep;
      // swing delays every off-beat 16th; 66% lands on the triplet
      const offset = step % 2 === 1 ? ((snap.swing - 50) / 50) * sixteenth : 0;
      const time = this.nextTime + offset;

      for (const t of TRACKS) {
        const s = snap.pattern[t.id][step];
        if (s && isAudible(snap.mixer, t.id)) {
          this.play(t.id, time, s === 2, snap.mixer[t.id].volume);
        }
      }
      this.queue.push({ step, time });

      this.nextTime += sixteenth;
      this.nextStep = (step + 1) % STEPS;
    }
  }

  dispose() {
    this.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
