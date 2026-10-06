/**
 * Medieval sound effects synthesized with the Web Audio API.
 * No audio files are loaded; every sound is built from oscillators and noise.
 */

export type SoundKind = "move" | "capture" | "check" | "gameover";

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let muted = false;

export function setMuted(value: boolean): void {
  muted = value;
}

export function isMuted(): boolean {
  return muted;
}

/** Lazily create the audio graph. Browsers only allow audio after a user gesture. */
function getAudio(): { ctx: AudioContext; out: GainNode } | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.7;
    // Compressor glues layered partials together and prevents clipping.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp);
    comp.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return { ctx, out: master! };
}

function getNoise(ac: AudioContext): AudioBuffer {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ac.sampleRate) {
    noiseBuffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

const SILENT = 0.0001;

/** Percussive attack/decay envelope on a gain param. */
function envelope(param: AudioParam, start: number, attack: number, peak: number, decay: number): void {
  param.setValueAtTime(SILENT, start);
  param.exponentialRampToValueAtTime(Math.max(peak, SILENT), start + attack);
  param.exponentialRampToValueAtTime(SILENT, start + attack + decay);
}

type ToneOptions = {
  type?: OscillatorType;
  freq: number;
  freqEnd?: number;
  glide?: number;
  start?: number;
  attack?: number;
  peak: number;
  decay: number;
};

function tone(ac: AudioContext, dest: AudioNode, o: ToneOptions): void {
  const t = ac.currentTime + (o.start ?? 0);
  const attack = o.attack ?? 0.005;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.freq, t);
  if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(o.freqEnd, t + (o.glide ?? o.decay));
  envelope(gain.gain, t, attack, o.peak, o.decay);
  osc.connect(gain).connect(dest);
  osc.start(t);
  osc.stop(t + attack + o.decay + 0.05);
}

type NoiseOptions = {
  filter: BiquadFilterType;
  freq: number;
  q?: number;
  start?: number;
  attack?: number;
  peak: number;
  decay: number;
};

function noise(ac: AudioContext, dest: AudioNode, o: NoiseOptions): void {
  const t = ac.currentTime + (o.start ?? 0);
  const attack = o.attack ?? 0.002;
  const src = ac.createBufferSource();
  src.buffer = getNoise(ac);
  const filter = ac.createBiquadFilter();
  filter.type = o.filter;
  filter.frequency.value = o.freq;
  filter.Q.value = o.q ?? 1;
  const gain = ac.createGain();
  envelope(gain.gain, t, attack, o.peak, o.decay);
  src.connect(filter).connect(gain).connect(dest);
  src.start(t);
  src.stop(t + attack + o.decay + 0.05);
}

/** Solid, resonant wooden thud: a piece set down on an oak board. */
function playMove(ac: AudioContext, out: AudioNode, level = 1): void {
  tone(ac, out, { freq: 150, freqEnd: 58, glide: 0.12, peak: 0.9 * level, decay: 0.22 });
  tone(ac, out, { type: "triangle", freq: 340, freqEnd: 190, glide: 0.06, peak: 0.25 * level, decay: 0.08 });
  noise(ac, out, { filter: "lowpass", freq: 1400, peak: 0.45 * level, decay: 0.035 });
  noise(ac, out, { filter: "bandpass", freq: 480, q: 4, peak: 0.35 * level, decay: 0.14 });
}

/** Sharp metallic blade clash: two steel edges striking and scraping. */
function playCapture(ac: AudioContext, out: AudioNode): void {
  playMove(ac, out, 0.55);
  const strikes: Array<{ at: number; partials: number[] }> = [
    { at: 0, partials: [1312, 1874, 2629, 3407, 4521, 5893] },
    { at: 0.055, partials: [1488, 2171, 2954, 3822, 5110] },
  ];
  for (const strike of strikes) {
    noise(ac, out, { filter: "highpass", freq: 3200, start: strike.at, peak: 0.55, decay: 0.09 });
    strike.partials.forEach((f, i) => {
      tone(ac, out, {
        type: i % 2 === 0 ? "sine" : "triangle",
        freq: f,
        start: strike.at,
        attack: 0.001,
        peak: 0.13 / (1 + i * 0.25),
        decay: 0.55 - i * 0.06,
      });
    });
  }
  // Scrape of steel sliding along steel.
  noise(ac, out, { filter: "bandpass", freq: 5200, q: 6, start: 0.07, attack: 0.02, peak: 0.18, decay: 0.25 });
}

/** Tense, brassy horn call with a ringing bell overtone. */
function playCheck(ac: AudioContext, out: AudioNode): void {
  const t = ac.currentTime;
  const hold = 0.38;
  const release = 0.32;
  // A bare fifth on two horns: Bb3 and F4.
  for (const freq of [233.08, 349.23]) {
    const osc = ac.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = freq;

    const vibrato = ac.createOscillator();
    const vibratoDepth = ac.createGain();
    vibrato.frequency.value = 5.5;
    vibratoDepth.gain.setValueAtTime(0, t);
    vibratoDepth.gain.linearRampToValueAtTime(freq * 0.008, t + 0.25);
    vibrato.connect(vibratoDepth).connect(osc.frequency);

    // Brass "blat": the filter opens quickly on the attack, then settles.
    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 2;
    filter.frequency.setValueAtTime(350, t);
    filter.frequency.exponentialRampToValueAtTime(2800, t + 0.07);
    filter.frequency.exponentialRampToValueAtTime(1300, t + 0.25);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(SILENT, t);
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.05);
    gain.gain.setValueAtTime(0.22, t + hold);
    gain.gain.exponentialRampToValueAtTime(SILENT, t + hold + release);

    osc.connect(filter).connect(gain).connect(out);
    osc.start(t);
    vibrato.start(t);
    osc.stop(t + hold + release + 0.05);
    vibrato.stop(t + hold + release + 0.05);
  }
  // Bell overtone ringing above the horns.
  tone(ac, out, { freq: 1864.6, start: 0.02, attack: 0.002, peak: 0.09, decay: 1.2 });
  tone(ac, out, { freq: 2797, start: 0.02, attack: 0.002, peak: 0.05, decay: 0.9 });
  noise(ac, out, { filter: "bandpass", freq: 2400, q: 3, peak: 0.12, decay: 0.03 });
}

/** One strike of a large bronze bell, built from its inharmonic partials. */
function bellToll(ac: AudioContext, out: AudioNode, base: number, start: number, level: number): void {
  // [ratio to strike note, relative amplitude, decay seconds]
  const partials: Array<[number, number, number]> = [
    [0.5, 0.6, 5.5], // hum
    [1, 1, 4.2], // prime
    [1.183, 0.5, 3.6], // minor third (the "sad" bell tierce)
    [1.506, 0.35, 3.0], // fifth
    [2, 0.45, 2.6], // nominal
    [2.514, 0.25, 2.0],
    [2.662, 0.2, 1.8],
    [3.011, 0.16, 1.4],
    [4.166, 0.11, 1.1],
    [5.433, 0.07, 0.8],
  ];
  for (const [ratio, amp, decay] of partials) {
    const f = base * ratio;
    // A pair of slightly detuned partials produces the slow "wow" beating of a real bell.
    tone(ac, out, { freq: f, start, attack: 0.004, peak: amp * level * 0.32, decay });
    tone(ac, out, { freq: f + 0.6 + ratio * 0.3, start, attack: 0.004, peak: amp * level * 0.18, decay: decay * 0.9 });
  }
  // Clapper strike.
  noise(ac, out, { filter: "bandpass", freq: 1800, q: 1.5, start, peak: 0.25 * level, decay: 0.05 });
}

/** Deep, solemn monastery bell: two slow tolls. */
function playGameOver(ac: AudioContext, out: AudioNode): void {
  bellToll(ac, out, 98, 0, 1);
  bellToll(ac, out, 98, 2.4, 0.75);
}

/** The sounds for one move: thud or clash, then the horn for check or the bell for game over. */
export function playMoveSounds(capture: boolean, check: boolean, gameOver: boolean): void {
  playSound(capture ? "capture" : "move");
  if (gameOver) playSound("gameover");
  else if (check) playSound("check");
}

export function playSound(kind: SoundKind): void {
  if (muted) return;
  const audio = getAudio();
  if (!audio) return;
  const { ctx: ac, out } = audio;
  switch (kind) {
    case "move":
      playMove(ac, out);
      break;
    case "capture":
      playCapture(ac, out);
      break;
    case "check":
      playCheck(ac, out);
      break;
    case "gameover":
      playGameOver(ac, out);
      break;
  }
}
