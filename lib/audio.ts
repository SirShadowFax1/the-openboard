/**
 * Board sounds, played with the Web Audio API. No audio files are loaded.
 *
 * - move / capture: physically modelled wooden impacts, rendered sample by sample in
 *   lib/audio-synthesis.ts, slightly different on every play.
 * - check: a short, muted brass call with a small bell overtone.
 * - gameover: a deep bronze bell, tolled twice.
 * - start: a knock on the board and a small bright bell: the game is on.
 * - notify: a hand bell struck twice, rising: someone is asking for you.
 *
 * Everything plays through one small, wood-panelled "room" (a synthesized convolution
 * reverb), so the sounds share a space instead of floating in a vacuum.
 */

import { createRandom, renderCapture, renderMove, renderRoom } from "@/lib/audio-synthesis";

export type SoundKind = "move" | "capture" | "check" | "gameover" | "start" | "notify";

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

type Engine = {
  ctx: AudioContext;
  /** Every voice connects here; the bus feeds the dry path and the room. */
  bus: GainNode;
  noise: AudioBuffer;
};

const ROOM_LEVEL = 0.3;
const SILENT = 0.0001;

let engine: Engine | null = null;
let muted = false;
const random = createRandom();

export function setMuted(value: boolean): void {
  muted = value;
}

/** Start the audio engine during a click, so sounds triggered later (a match found) can play. */
export function primeAudio(): void {
  if (!muted) getEngine();
}

export function isMuted(): boolean {
  return muted;
}

/** Build the audio graph lazily: browsers only allow audio after a user gesture. */
function getEngine(): Engine | null {
  if (typeof window === "undefined") return null;
  if (!engine) {
    const Ctor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
    if (!Ctor) return null;
    const ctx = new Ctor({ latencyHint: "interactive" });

    // Master with a transparent safety limiter.
    const master = ctx.createGain();
    master.gain.value = 0.9;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -4;
    limiter.knee.value = 3;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.12;
    master.connect(limiter).connect(ctx.destination);

    const bus = ctx.createGain();
    bus.connect(master);

    const [left, right] = renderRoom(ctx.sampleRate, random);
    const impulse = ctx.createBuffer(2, left.length, ctx.sampleRate);
    impulse.copyToChannel(left, 0);
    impulse.copyToChannel(right, 1);
    const room = ctx.createConvolver();
    room.buffer = impulse;
    const roomLevel = ctx.createGain();
    roomLevel.gain.value = ROOM_LEVEL;
    bus.connect(room).connect(roomLevel).connect(master);

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;

    engine = { ctx, bus, noise };
  }
  if (engine.ctx.state === "suspended") void engine.ctx.resume();
  return engine;
}

function playSamples({ ctx, bus }: Engine, samples: Float32Array<ArrayBuffer>, delay = 0): void {
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buffer.copyToChannel(samples, 0);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(bus);
  source.start(ctx.currentTime + delay);
}

/** An exponentially decaying sine. */
function tone(
  { ctx, bus }: Engine,
  options: { freq: number; start: number; attack: number; peak: number; decay: number },
): void {
  const t = ctx.currentTime + options.start;
  const osc = ctx.createOscillator();
  osc.frequency.value = options.freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(SILENT, t);
  gain.gain.exponentialRampToValueAtTime(options.peak, t + options.attack);
  gain.gain.exponentialRampToValueAtTime(SILENT, t + options.attack + options.decay);
  osc.connect(gain).connect(bus);
  osc.start(t);
  osc.stop(t + options.attack + options.decay + 0.05);
}

/** A short band-passed noise burst. */
function burst(
  { ctx, bus, noise }: Engine,
  options: { freq: number; q: number; start: number; peak: number; decay: number },
): void {
  const t = ctx.currentTime + options.start;
  const source = ctx.createBufferSource();
  source.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = options.freq;
  filter.Q.value = options.q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(SILENT, t);
  gain.gain.exponentialRampToValueAtTime(options.peak, t + 0.002);
  gain.gain.exponentialRampToValueAtTime(SILENT, t + 0.002 + options.decay);
  source.connect(filter).connect(gain).connect(bus);
  source.start(t, random() * 0.5);
  source.stop(t + options.decay + 0.05);
}

/** A short, muted brass call (a bare fifth) with a small bell overtone above it. */
function playCheck(e: Engine): void {
  const { ctx, bus } = e;
  const t = ctx.currentTime + 0.05; // let the piece land first
  const hold = 0.24;
  const release = 0.28;
  for (const freq of [233.08, 349.23]) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = freq;

    const vibrato = ctx.createOscillator();
    const depth = ctx.createGain();
    vibrato.frequency.value = 5;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(freq * 0.004, t + 0.3);
    vibrato.connect(depth).connect(osc.frequency);

    // The filter opens on the attack and settles, the way brass brightens as it speaks.
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(300, t);
    filter.frequency.exponentialRampToValueAtTime(2000, t + 0.06);
    filter.frequency.exponentialRampToValueAtTime(1050, t + 0.22);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(SILENT, t);
    gain.gain.exponentialRampToValueAtTime(0.13, t + 0.045);
    gain.gain.setValueAtTime(0.13, t + hold);
    gain.gain.exponentialRampToValueAtTime(SILENT, t + hold + release);

    osc.connect(filter).connect(gain).connect(bus);
    osc.start(t);
    vibrato.start(t);
    osc.stop(t + hold + release + 0.05);
    vibrato.stop(t + hold + release + 0.05);
  }
  tone(e, { freq: 1864.6, start: 0.07, attack: 0.002, peak: 0.06, decay: 1.1 });
  tone(e, { freq: 2797, start: 0.07, attack: 0.002, peak: 0.035, decay: 0.8 });
}

/** One strike of a large bronze bell, built from its inharmonic partials. */
function bellToll(e: Engine, base: number, start: number, level: number): void {
  // [ratio to the strike note, relative amplitude, decay in seconds]
  const partials: Array<[number, number, number]> = [
    [0.5, 0.6, 5.5], // hum
    [1, 1, 4.2], // prime
    [1.183, 0.5, 3.6], // minor third, the bell's sombre tierce
    [1.506, 0.35, 3.0], // fifth
    [2, 0.45, 2.6], // nominal
    [2.514, 0.25, 2.0],
    [2.662, 0.2, 1.8],
    [3.011, 0.16, 1.4],
    [4.166, 0.11, 1.1],
    [5.433, 0.07, 0.8],
  ];
  for (const [ratio, amp, decay] of partials) {
    const freq = base * ratio;
    // Pairs of slightly detuned partials give the slow "wow" beating of real bronze.
    tone(e, { freq, start, attack: 0.004, peak: amp * level * 0.3, decay });
    tone(e, { freq: freq + 0.6 + ratio * 0.3, start, attack: 0.004, peak: amp * level * 0.17, decay: decay * 0.9 });
  }
  // The clapper.
  burst(e, { freq: 1400, q: 1.4, start, peak: 0.16 * level, decay: 0.05 });
}

function playGameOver(e: Engine): void {
  bellToll(e, 98, 0.08, 1);
  bellToll(e, 98, 2.5, 0.72);
}

/** A small hand bell: a bright prime with a high tierce and twelfth, quick to fade. */
function handBell(e: Engine, base: number, start: number, level: number): void {
  tone(e, { freq: base, start, attack: 0.002, peak: 0.075 * level, decay: 0.95 });
  tone(e, { freq: base + 1.1, start, attack: 0.002, peak: 0.04 * level, decay: 0.8 });
  tone(e, { freq: base * 2.4, start, attack: 0.002, peak: 0.028 * level, decay: 0.42 });
  tone(e, { freq: base * 3, start, attack: 0.002, peak: 0.016 * level, decay: 0.28 });
  burst(e, { freq: 3800, q: 2, start, peak: 0.03 * level, decay: 0.015 });
}

function playStart(e: Engine): void {
  playSamples(e, renderMove(e.ctx.sampleRate, random));
  handBell(e, 1174.7, 0.09, 0.9);
}

function playNotify(e: Engine): void {
  handBell(e, 880, 0, 0.75);
  handBell(e, 1318.5, 0.14, 1);
}

export function playSound(kind: SoundKind): void {
  if (muted) return;
  const e = getEngine();
  if (!e) return;
  switch (kind) {
    case "move":
      playSamples(e, renderMove(e.ctx.sampleRate, random));
      break;
    case "capture":
      playSamples(e, renderCapture(e.ctx.sampleRate, random));
      break;
    case "check":
      playCheck(e);
      break;
    case "gameover":
      playGameOver(e);
      break;
    case "start":
      playStart(e);
      break;
    case "notify":
      playNotify(e);
      break;
  }
}

/** The sounds for one move: the piece landing, then the check call or the closing bell. */
export function playMoveSounds(capture: boolean, check: boolean, gameOver: boolean): void {
  playSound(capture ? "capture" : "move");
  if (gameOver) playSound("gameover");
  else if (check) playSound("check");
}
