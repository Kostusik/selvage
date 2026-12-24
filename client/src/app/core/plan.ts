import { STEP_CM } from './shop';

export interface Field {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  start: number;
  unit: string;
}
export interface PatternPart {
  name: string;
  w: number;
  h: number;
  count: number;
}
export interface Project {
  slug: string;
  name: string;
  /** What `uses` a fabric needs to be right for it. */
  use: string;
  fields: Field[];
  parts: (v: Record<string, number>) => PatternPart[];
}
const field = (key: string, label: string, start: number, min: number, max: number, step = 5, unit = 'cm'): Field => ({ key, label, start, min, max, step, unit });
const SEAM = 1.5;

/** Sizes include seams and hems. Garments are simple shapes and leave room for a normal fit. */
export const PROJECTS: Project[] = [
  {
    slug: 'curtains', name: 'Curtains', use: 'curtains',
    fields: [field('window', 'Window width', 140, 60, 400, 10), field('drop', 'From rail to floor', 230, 80, 320)],
    // Twice as much cloth as window makes full folds, shared between two sides.
    parts: ({ window, drop }) => [{ name: 'Side', w: window + 8, h: drop + 25, count: 2 }],
  },
  {
    slug: 'tablecloth', name: 'Tablecloth', use: 'table',
    fields: [field('long', 'Table length', 180, 60, 300, 10), field('wide', 'Table width', 90, 50, 130)],
    parts: ({ long, wide }) => [{ name: 'Cloth', w: wide + 50, h: long + 50, count: 1 }],
  },
  {
    slug: 'cushions', name: 'Cushions', use: 'cushions',
    fields: [field('side', 'Side of a cushion', 50, 30, 70), field('count', 'How many', 4, 1, 10, 1, '')],
    parts: ({ side, count }) => [{ name: 'Front', w: side + SEAM * 2, h: side + SEAM * 2, count }, { name: 'Back', w: side + SEAM * 2, h: side * 0.65 + 5, count: count * 2 }],
  },
  {
    slug: 'bag', name: 'Tote bags', use: 'bags',
    fields: [field('count', 'How many', 2, 1, 10, 1, '')],
    parts: ({ count }) => [{ name: 'Side', w: 41, h: 47, count: count * 2 }, { name: 'Handle', w: 10, h: 70, count: count * 2 }],
  },
  {
    slug: 'shirt', name: 'Shirt', use: 'clothes',
    fields: [field('chest', 'Chest', 100, 76, 136, 4), field('back', 'Length of the back', 76, 56, 96, 2)],
    parts: ({ chest, back }) => [{ name: 'Back', w: chest / 2 + 14, h: back + 5, count: 1 }, { name: 'Front', w: chest / 4 + 13, h: back + 5, count: 2 }, { name: 'Sleeve', w: chest / 4 + 25, h: 62, count: 2 }, { name: 'Collar', w: 50, h: 12, count: 2 }, { name: 'Cuff', w: 28, h: 14, count: 2 }],
  },
  {
    slug: 'trousers', name: 'Trousers', use: 'clothes',
    fields: [field('hips', 'Hips', 100, 80, 140, 4), field('leg', 'Side seam', 104, 80, 120, 2)],
    parts: ({ hips, leg }) => [{ name: 'Front', w: hips / 4 + 9, h: leg + 6, count: 2 }, { name: 'Back', w: hips / 4 + 16, h: leg + 6, count: 2 }, { name: 'Waistband', w: 10, h: hips / 2 + 8, count: 2 }],
  },
];

export interface Placed {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Layout {
  parts: Placed[];
  /** What the parts take, and what to buy: rounded up with a little spare. */
  used: number;
  cm: number;
}

/**
 * Lays the parts on the cloth, all in the direction of the thread. Each part goes to the highest place where it fits
 * (a "skyline"). Returns null if a part is wider than the cloth.
 */
export function layOut(parts: PatternPart[], width: number): Layout | null {
  if (parts.some((p) => p.w > width)) return null;
  const all = parts.flatMap((p) => Array.from({ length: Math.round(p.count) }, () => p)).sort((a, b) => b.h - a.h || b.w - a.w);
  let line = [{ x: 0, y: 0, w: width }];
  const placed: Placed[] = [];
  for (const p of all) {
    let best: { x: number; y: number } | null = null;
    for (const { x } of line) {
      if (x + p.w > width + 1e-6) continue;
      const y = Math.max(...line.filter((s) => s.x < x + p.w - 1e-6 && s.x + s.w > x + 1e-6).map((s) => s.y));
      if (!best || y < best.y - 1e-6) best = { x, y };
    }
    const { x, y } = best!;
    placed.push({ name: p.name, x, y, w: p.w, h: p.h });
    const end = x + p.w;
    line = [...line.flatMap((s) => {
      const out = [];
      if (s.x < x - 1e-6) out.push({ x: s.x, y: s.y, w: Math.min(s.w, x - s.x) });
      if (s.x + s.w > end + 1e-6) out.push({ x: Math.max(s.x, end), y: s.y, w: s.x + s.w - Math.max(s.x, end) });
      return out;
    }), { x, y: y + p.h, w: p.w }].sort((a, b) => a.x - b.x);
  }
  const used = Math.max(...placed.map((p) => p.y + p.h));
  return { parts: placed, used, cm: Math.max(50, Math.ceil((used * 1.03) / STEP_CM) * STEP_CM) };
}
