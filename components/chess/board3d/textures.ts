import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import type { BoardTheme } from "@/lib/board-theme";

/** Everything here is drawn at runtime from a fixed seed: no image downloads, identical on every load. */

function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LATTICE = 256;
let lattice: Float32Array | null = null;

function getLattice(): Float32Array {
  if (!lattice) {
    const rng = mulberry32(0x0b0a2d);
    lattice = new Float32Array(LATTICE * LATTICE);
    for (let i = 0; i < lattice.length; i++) lattice[i] = rng();
  }
  return lattice;
}

/** Smooth 2D value noise in [0, 1]. */
function noise(l: Float32Array, x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = xi & 255;
  const x1 = (xi + 1) & 255;
  const y0 = (yi & 255) * LATTICE;
  const y1 = ((yi + 1) & 255) * LATTICE;
  const a = l[y0 + x0] + (l[y0 + x1] - l[y0 + x0]) * u;
  const b = l[y1 + x0] + (l[y1 + x1] - l[y1 + x0]) * u;
  return a + (b - a) * v;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

let grain: HTMLCanvasElement | null = null;

/** Greyscale wood grain, one independent patch per square (8 x 8), to be multiplied over the theme colours. */
function boardGrain(): HTMLCanvasElement {
  if (grain) return grain;
  const size = 768;
  const cell = size / 8;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const l = getLattice();
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 8; i++) {
      const rng = mulberry32(9100 + j * 8 + i);
      const flip = rng() < 0.5;
      const ox = rng() * 60;
      const oy = rng() * 60;
      const tone = 0.975 + rng() * 0.05;
      for (let py = 0; py < cell; py++) {
        for (let px = 0; px < cell; px++) {
          let u = px / cell;
          let v = py / cell;
          if (flip) [u, v] = [v, u];
          const a = noise(l, u * 1.6 + ox, v * 9 + oy);
          const b = noise(l, u * 5 + oy, v * 44 + ox);
          const c = noise(l, u * 0.9 + ox, v * 2.2 + oy);
          let ring = Math.abs(Math.sin((v * 5 + a * 2.6) * Math.PI));
          ring = ring * ring * ring;
          const g = Math.min(1, tone * (1.03 - 0.07 * ring - 0.045 * b - 0.05 * c));
          const o = ((j * cell + py) * size + (i * cell + px)) * 4;
          const byte = g * 255;
          data[o] = byte;
          data[o + 1] = byte;
          data[o + 2] = byte;
          data[o + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  grain = canvas;
  return canvas;
}

function finish(canvas: HTMLCanvasElement, colour: boolean): CanvasTexture {
  const t = new CanvasTexture(canvas);
  if (colour) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The playing surface: 8 x 8 squares in the theme's colours with a faint wood grain over them. */
export function boardTexture(theme: BoardTheme): CanvasTexture {
  const size = 1024;
  const cell = size / 8;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    for (let row = 0; row < 8; row++) {
      for (let file = 0; file < 8; file++) {
        // Rank 1 is the bottom row; a1 is dark.
        const light = (file + (8 - row)) % 2 === 0;
        ctx.fillStyle = light ? theme.light : theme.dark;
        ctx.fillRect(file * cell, row * cell, cell, cell);
      }
    }
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(boardGrain(), 0, 0, size, size);
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = "rgba(0,0,0,0.07)";
    ctx.lineWidth = 2;
    for (let row = 0; row < 8; row++) {
      for (let file = 0; file < 8; file++) ctx.strokeRect(file * cell + 1, row * cell + 1, cell - 2, cell - 2);
    }
  }
  return finish(canvas, true);
}

/** The same grain as a bump map, so the light catches the fibres. */
export function grainBumpTexture(): CanvasTexture {
  return finish(boardGrain(), false);
}

/** Long, straight-grained wood for the frame. */
export function frameTexture(): CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const l = getLattice();
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const v = y / h;
        const a = noise(l, u * 2 + 31, v * 14 + 7);
        const b = noise(l, u * 6 + 3, v * 70 + 19);
        let ring = Math.abs(Math.sin((v * 9 + a * 3) * Math.PI));
        ring = ring * ring * ring * ring;
        const g = Math.min(1, 1.0 - 0.18 * ring - 0.1 * b - 0.06 * a);
        const o = (y * w + x) * 4;
        const byte = g * 255;
        img.data[o] = byte;
        img.data[o + 1] = byte;
        img.data[o + 2] = byte;
        img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const t = finish(canvas, true);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(0.2, 0.2);
  return t;
}

/** Engraved-gold coordinate letter. */
export function labelTexture(char: string): CanvasTexture {
  const canvas = makeCanvas(96, 96);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "rgba(227, 181, 91, 0.82)";
    ctx.font = "600 54px ui-monospace, Menlo, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(char, 48, 52);
  }
  return finish(canvas, true);
}

/** Soft round falloff, white to transparent: tinted by the material that uses it. */
export function blobTexture(): CanvasTexture {
  const canvas = makeCanvas(128, 128);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return finish(canvas, true);
}

/** A soft ring (transparent centre) for the check pulse. */
export function ringTexture(): CanvasTexture {
  const canvas = makeCanvas(128, 128);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,0.12)");
    g.addColorStop(0.5, "rgba(255,255,255,0.1)");
    g.addColorStop(0.7, "rgba(255,255,255,0.95)");
    g.addColorStop(0.84, "rgba(255,255,255,0.4)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return finish(canvas, true);
}
