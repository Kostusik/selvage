import { layOut, PROJECTS } from './plan';

const start = (p: (typeof PROJECTS)[number]) => Object.fromEntries(p.fields.map((f) => [f.key, f.start]));

describe('cutting plan', () => {
  it('puts parts side by side while they fit', () => {
    const one = layOut([{ name: 'A', w: 50, h: 100, count: 3 }], 150)!;
    expect(one.used).toBe(100);
    expect(one.cm).toBe(110);
    expect(layOut([{ name: 'A', w: 50, h: 100, count: 3 }], 140)!.used).toBe(200);
  });
  it('fills the gap beside a long part', () => {
    expect(layOut([{ name: 'long', w: 60, h: 100, count: 1 }, { name: 'short', w: 80, h: 50, count: 2 }], 140)!.used).toBe(100);
  });
  it('says when the cloth is too narrow', () => {
    expect(layOut([{ name: 'wide', w: 160, h: 50, count: 1 }], 150)).toBeNull();
  });
  it('never overlaps parts or leaves the cloth, for any project and size', () => {
    for (const p of PROJECTS)
      for (const end of ['start', 'min', 'max'] as const)
        for (const width of [114, 150]) {
          const values = Object.fromEntries(p.fields.map((f) => [f.key, f[end]]));
          const plan = layOut(p.parts(values), width);
          if (!plan) continue;
          plan.parts.forEach((a, i) => {
            expect(a.x + a.w).toBeLessThanOrEqual(width + 0.001);
            for (const b of plan.parts.slice(i + 1)) expect(a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01, `${p.slug} ${a.name} on ${b.name}`).toBe(false);
          });
        }
  });
  it('gives sensible lengths for a normal shirt and curtains', () => {
    const cm = (slug: string) => { const p = PROJECTS.find((x) => x.slug === slug)!; return layOut(p.parts(start(p)), 150)!.cm; };
    expect(cm('shirt')).toBeGreaterThan(130);
    expect(cm('shirt')).toBeLessThan(260);
    expect(cm('curtains')).toBe(530);
  });
});
