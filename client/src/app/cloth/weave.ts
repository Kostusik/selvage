import type { Weave } from './look';

export const WEAVES: readonly Weave[] = ['plain', 'twill', 'chambray', 'herringbone', 'gingham', 'stripe', 'cord', 'tartan', 'dots', 'velvet', 'satin', 'waffle'];

/** Pixels across one thread, and threads in one centimetre. */
const PX = 8;
export const THREADS_PER_CM = 10;

interface Structure {
  /** Threads after which the cloth repeats. */
  repeat: number;
  /** True where the warp (the thread that runs along the cloth) lies on top. */
  over: (i: number, j: number) => boolean;
  /** Which of the two colours a thread has: 0 is warp, 1 is weft, between them is a mix. */
  warp?: (i: number) => number;
  weft?: (j: number) => number;
  /** Extra height of the cloth, from 0 to 1. */
  relief?: (x: number, y: number) => number;
  /** How uneven the threads are. */
  slub: number;
}
const band = (n: number, repeat: number, from: number, to: number) => ((n % repeat) + repeat) % repeat >= from && ((n % repeat) + repeat) % repeat < to;
const plain = (i: number, j: number) => (i + j) % 2 === 0;
const twill = (i: number, j: number) => (i + j) % 4 < 2;
/** The order of colours in the tartan, the same along and across. */
const sett = (n: number) => (band(n, 128, 0, 34) ? 0 : band(n, 128, 34, 40) ? 1 : band(n, 128, 40, 46) ? 0 : band(n, 128, 46, 92) ? 1 : band(n, 128, 104, 107) ? 2 : 0);

const STRUCTURES: Record<Weave, Structure> = {
  plain: { repeat: 64, over: plain, slub: 0.2 },
  twill: { repeat: 64, over: twill, slub: 0.08 },
  chambray: { repeat: 64, over: plain, slub: 0.12 },
  herringbone: { repeat: 64, over: (i, j) => ((i % 32 < 16 ? i : 31 - (i % 32)) + j) % 4 < 2, slub: 0.14 },
  gingham: { repeat: 60, over: plain, warp: (i) => +(i % 20 < 10), weft: (j) => +(j % 20 < 10), slub: 0.05 },
  stripe: { repeat: 80, over: (i, j) => (i + j) % 4 !== 0, warp: (i) => +(i % 80 < 40), weft: () => 0.5, slub: 0.09 },
  cord: { repeat: 64, over: (_i, j) => j % 2 === 0, relief: (x) => Math.sin(Math.PI * ((x / 8) % 1)) ** 0.7, slub: 0.05 },
  tartan: { repeat: 128, over: twill, warp: sett, weft: sett, slub: 0.1 },
  dots: { repeat: 64, over: plain, relief: (x, y) => (dot(x, y) ? 0 : 0.7), slub: 0.1 },
  velvet: { repeat: 64, over: () => true, relief: () => 0.5, slub: 0.05 },
  satin: { repeat: 64, over: (i, j) => (i * 2 + j) % 8 !== 0, slub: 0.05 },
  waffle: { repeat: 64, over: plain, relief: (x, y) => Math.max(Math.abs(((x / 8) % 1) - 0.5), Math.abs(((y / 8) % 1) - 0.5)) * 2, slub: 0.05 },
};
function dot(x: number, y: number) {
  const row = Math.floor(y / 16);
  const dx = (((x + (row % 2) * 16) % 32) + 32) % 32;
  return Math.hypot(dx - 16, (y % 16) - 8) < 2.6;
}

type Rgb = [number, number, number];
export const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
/** A small random generator that always gives the same cloth. */
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Tile {
  size: number;
  cm: number;
  colour: Uint8ClampedArray<ArrayBuffer>;
  height: Uint8ClampedArray<ArrayBuffer>;
}
/** Weaves one repeat of a cloth, thread by thread. */
export function weaveTile(weave: Weave, warpHex: string, weftHex: string): Tile {
  const s = STRUCTURES[weave];
  const n = s.repeat;
  const size = n * PX;
  const colour = new Uint8ClampedArray(size * size * 4);
  const height = new Uint8ClampedArray(size * size * 4);
  const next = random(7);
  const uneven = (count: number) => Array.from({ length: count }, () => 1 + (next() - 0.5) * s.slub * 2);
  const [warpTone, weftTone] = [uneven(n), uneven(n)];
  const [a, b] = [rgb(warpHex), rgb(weftHex)];
  const third: Rgb = [242, 236, 220];
  const mix = (k: number): Rgb => (k === 2 ? third : [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * k) as Rgb);
  const warpRgb = Array.from({ length: n }, (_, i) => mix(s.warp?.(i) ?? 0));
  const weftRgb = Array.from({ length: n }, (_, j) => mix(s.weft?.(j) ?? 1));
  const pile = weave === 'velvet';

  for (let y = 0; y < size; y++) {
    const j = Math.floor(y / PX);
    const v = (y % PX) / PX - 0.44;
    for (let x = 0; x < size; x++) {
      const i = Math.floor(x / PX);
      const u = (x % PX) / PX - 0.44;
      const top = s.over(i, j);
      // Round across the thread, and bent down where the other one crosses it.
      const across = 1 - (top ? u * u : v * v) * 3.4;
      const along = 1 - (top ? v * v : u * u) * 1.1;
      let h = pile ? 0.45 + next() * 0.35 : across * along;
      let tone = 0.74 + 0.26 * h;
      const relief = s.relief?.(x / PX, y / PX);
      if (relief !== undefined && !pile) {
        h = h * 0.3 + relief * 0.7;
        tone *= 0.72 + 0.28 * relief;
      }
      const spot = weave === 'dots' && dot(x / PX, y / PX);
      const c = spot ? b : weave === 'dots' ? a : top ? warpRgb[i] : weftRgb[j];
      const thread = top ? warpTone[i] : weftTone[j];
      const p = (y * size + x) * 4;
      for (let k = 0; k < 3; k++) colour[p + k] = c[k] * (spot ? 1 : tone) * thread;
      height[p] = height[p + 1] = height[p + 2] = h * 255;
      colour[p + 3] = height[p + 3] = 255;
    }
  }
  return { size, cm: n / THREADS_PER_CM, colour, height };
}
