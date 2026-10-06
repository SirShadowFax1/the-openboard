/**
 * Offline synthesis of the wooden board sounds.
 *
 * Pure functions that write samples into Float32Arrays, so the same code runs in the
 * browser (copied into AudioBuffers by lib/audio.ts) and in Node (for measurement).
 *
 * The model is modal synthesis of an impact:
 *   - a contact pulse whose duration depends on hardness (short contact = bright),
 *   - which excites damped resonances of the piece and of the board,
 *   - each decaying with a constant loss factor, tau = 1 / (pi * f * eta), so high
 *     modes die away faster than low ones, as they do in real wood,
 *   - plus a crisp contact transient, a low table knock and a little grain noise.
 * Every hit is slightly randomised so repeated moves never sound machine-identical.
 */

export type Random = () => number;

/** Small, fast seeded PRNG (mulberry32). */
export function createRandom(seed: number = Math.floor(Math.random() * 2 ** 32)): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 1 ± amount, uniformly. */
const vary = (random: Random, amount: number) => 1 + (random() * 2 - 1) * amount;

/** Coefficient of a one-pole lowpass with the given cutoff. */
const onePole = (cutoff: number, sampleRate: number) => 1 - Math.exp((-2 * Math.PI * cutoff) / sampleRate);

type Mode = { freq: number; gain: number; loss: number };

/** A solid wooden board resting on a table: the "body" of the sound. */
const BOARD_MODES: readonly Mode[] = [
  { freq: 172, gain: 0.3, loss: 0.05 },
  { freq: 248, gain: 0.45, loss: 0.045 },
  { freq: 365, gain: 0.5, loss: 0.04 },
  { freq: 512, gain: 0.45, loss: 0.036 },
  { freq: 690, gain: 0.36, loss: 0.033 },
  { freq: 905, gain: 0.26, loss: 0.03 },
];

/** A weighted boxwood piece: the short, pitched "tok". */
const PIECE_MODES: readonly Mode[] = [
  { freq: 1140, gain: 0.75, loss: 0.02 },
  { freq: 1610, gain: 0.7, loss: 0.019 },
  { freq: 2280, gain: 0.52, loss: 0.018 },
  { freq: 3150, gain: 0.34, loss: 0.017 },
  { freq: 4300, gain: 0.2, loss: 0.016 },
];

/** Two lacquered pieces knocking together: harder, higher, shorter. */
const CLACK_MODES: readonly Mode[] = [
  { freq: 1850, gain: 0.7, loss: 0.02 },
  { freq: 2720, gain: 0.6, loss: 0.019 },
  { freq: 3830, gain: 0.45, loss: 0.018 },
  { freq: 5160, gain: 0.3, loss: 0.017 },
  { freq: 6900, gain: 0.18, loss: 0.016 },
];

type ModeSet = { modes: readonly Mode[]; level: number };

type Strike = {
  /** Start time in seconds. */
  at: number;
  /** Overall energy, 0..1. */
  velocity: number;
  /** 0..1. Harder contact is shorter, so it excites higher modes. */
  hardness: number;
  sets: ModeSet[];
  /** Level of the contact transient (the crack of lacquered wood). */
  snap: number;
  /** Level of the low knock of mass meeting a heavy table. */
  thump: number;
  /** Level of filtered noise that roughens the resonance like real grain. */
  grit: number;
};

function addStrike(out: Float32Array, sampleRate: number, strike: Strike, random: Random): void {
  const start = Math.round(strike.at * sampleRate);
  if (start >= out.length) return;
  const room = out.length - start;

  // A half-sine contact pulse of this length passes little energy above ~1 / (1.6 * contact).
  const contact = 0.0001 + 0.0004 * (1 - strike.hardness);
  const excitation = (freq: number) => 1 / (1 + (freq * contact * 1.6) ** 2);

  // 1. Resonant modes, each an exponentially decaying sine.
  for (const set of strike.sets) {
    const pitch = vary(random, 0.02);
    for (const mode of set.modes) {
      const freq = mode.freq * pitch * vary(random, 0.012);
      const tau = 1 / (Math.PI * freq * mode.loss);
      const amplitude = set.level * mode.gain * excitation(freq) * strike.velocity * vary(random, 0.15);
      const length = Math.min(room, Math.ceil(tau * 6.9 * sampleRate)); // to -60 dB
      const omega = (2 * Math.PI * freq) / sampleRate;
      const decay = Math.exp(-1 / (tau * sampleRate));
      let envelope = amplitude;
      for (let i = 0; i < length; i++) {
        out[start + i] += envelope * Math.sin(omega * i);
        envelope *= decay;
      }
    }
  }

  // 2. Contact transient: a band-limited noise burst a couple of milliseconds long.
  if (strike.snap > 0) {
    const length = Math.min(room, Math.ceil(0.006 * sampleRate));
    const tau = 0.0005 + 0.0007 * (1 - strike.hardness);
    const top = onePole(4500 + 5000 * strike.hardness, sampleRate);
    const bottom = onePole(1100, sampleRate);
    let low = 0;
    let lower = 0;
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const envelope = (1 - Math.exp(-t / 0.00008)) * Math.exp(-t / tau);
      low += (random() * 2 - 1 - low) * top;
      lower += (low - lower) * bottom;
      out[start + i] += (low - lower) * envelope * strike.snap * strike.velocity;
    }
  }

  // 3. Table knock: a low, quickly damped sine that sags slightly in pitch.
  if (strike.thump > 0) {
    const base = 92 * vary(random, 0.04);
    const tau = 0.032;
    const length = Math.min(room, Math.ceil(tau * 6.9 * sampleRate));
    let phase = 0;
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const freq = base * (1 - 0.08 * (1 - Math.exp(-t / 0.02)));
      phase += (2 * Math.PI * freq) / sampleRate;
      const attack = 1 - Math.exp(-t / 0.0012);
      out[start + i] += Math.sin(phase) * attack * Math.exp(-t / tau) * strike.thump * strike.velocity;
    }
  }

  // 4. Grain: short band-passed noise under the resonance.
  if (strike.grit > 0) {
    const length = Math.min(room, Math.ceil(0.03 * sampleRate));
    const top = onePole(2200, sampleRate);
    const bottom = onePole(380, sampleRate);
    let low = 0;
    let lower = 0;
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      low += (random() * 2 - 1 - low) * top;
      lower += (low - lower) * bottom;
      out[start + i] += (low - lower) * Math.exp(-t / 0.006) * strike.grit * strike.velocity;
    }
  }
}

/** Remove DC, normalise to `peak`, add gentle saturation for density, and fade the tail. */
function finish(out: Float32Array, peak: number): Float32Array<ArrayBuffer> {
  // One-pole DC blocker (about 35 Hz): decaying low sines leave a small offset otherwise.
  let previousIn = 0;
  let previousOut = 0;
  for (let i = 0; i < out.length; i++) {
    const value = out[i] - previousIn + 0.995 * previousOut;
    previousIn = out[i];
    previousOut = value;
    out[i] = value;
  }
  let max = 0;
  for (let i = 0; i < out.length; i++) max = Math.max(max, Math.abs(out[i]));
  const drive = 1.25;
  const scale = peak / Math.tanh(drive);
  const result = new Float32Array(out.length);
  for (let i = 0; i < out.length; i++) result[i] = Math.tanh((out[i] / (max || 1)) * drive) * scale;
  const fade = Math.min(result.length, 256);
  for (let i = 0; i < fade; i++) result[result.length - 1 - i] *= i / fade;
  return result;
}

/** A piece set down on the board: a soft, warm "tok". */
export function renderMove(sampleRate: number, random: Random): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.ceil(0.32 * sampleRate));
  addStrike(
    out,
    sampleRate,
    {
      at: 0,
      velocity: 0.72 * vary(random, 0.06),
      hardness: 0.62,
      sets: [
        { modes: BOARD_MODES, level: 1 },
        { modes: PIECE_MODES, level: 1.4 },
      ],
      snap: 0.6,
      thump: 0.18,
      grit: 0.25,
    },
    random,
  );
  return finish(out, 0.5 * vary(random, 0.05));
}

/**
 * A capture: the capturing piece clacks against its victim, then lands with weight
 * a fraction of a second later. The two contacts fuse into one dense, physical strike.
 */
export function renderCapture(sampleRate: number, random: Random): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.ceil(0.42 * sampleRate));
  addStrike(
    out,
    sampleRate,
    {
      at: 0,
      velocity: 0.55 * vary(random, 0.08),
      hardness: 1,
      sets: [{ modes: CLACK_MODES, level: 1 }],
      snap: 0.6,
      thump: 0,
      grit: 0.1,
    },
    random,
  );
  addStrike(
    out,
    sampleRate,
    {
      at: 0.017 * vary(random, 0.18),
      velocity: 1,
      hardness: 0.8,
      sets: [
        { modes: BOARD_MODES, level: 1.25 },
        { modes: PIECE_MODES, level: 1 },
      ],
      snap: 0.55,
      thump: 0.45,
      grit: 0.35,
    },
    random,
  );
  return finish(out, 0.82 * vary(random, 0.04));
}

/**
 * Stereo impulse response of a small, wood-panelled room: a few early reflections
 * off the table and nearby walls, then a short diffuse tail that darkens as it decays.
 */
export function renderRoom(sampleRate: number, random: Random): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const length = Math.ceil(0.7 * sampleRate);
  const left = new Float32Array(length);
  const right = new Float32Array(length);

  const reflections: Array<[seconds: number, gain: number, side: -1 | 1]> = [
    [0.0071, 0.55, -1],
    [0.0113, 0.42, 1],
    [0.0167, 0.34, -1],
    [0.0229, 0.27, 1],
    [0.0298, 0.21, -1],
    [0.0371, 0.16, 1],
  ];
  const spread = Math.round(0.0006 * sampleRate);
  for (const [seconds, gain, side] of reflections) {
    const i = Math.round(seconds * sampleRate);
    (side < 0 ? left : right)[i] += gain;
    (side < 0 ? right : left)[i + spread] += gain * 0.6;
  }

  const rt60 = 0.42;
  const tau = rt60 / 6.91;
  const onset = 0.012;
  for (const channel of [left, right]) {
    let low = 0;
    for (let i = Math.round(onset * sampleRate); i < length; i++) {
      const t = i / sampleRate;
      const cutoff = 7000 * Math.exp(-t / 0.18) + 900;
      low += (random() * 2 - 1 - low) * onePole(cutoff, sampleRate);
      const swell = 1 - Math.exp(-(t - onset) / 0.01);
      channel[i] += low * Math.exp(-t / tau) * swell * 0.5;
    }
  }
  return [left, right];
}
