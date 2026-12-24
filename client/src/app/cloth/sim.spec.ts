import { Cloth, type ClothShape } from './sim';
import { WEAVES, weaveTile } from './weave';

const shape: ClothShape = { cols: 24, rows: 18, width: 1.5, length: 2, rail: 1.1, folds: 4, gsm: 200 };
const lowest = (c: Cloth) => Math.min(...c.pos.filter((_, k) => k % 3 === 1));
const run = (c: Cloth, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) c.step();
};

describe('cloth', () => {
  it('hangs as long as it is and does not stretch', () => {
    const c = new Cloth(shape);
    run(c, 4);
    expect(lowest(c)).toBeLessThan(-1.8);
    expect(lowest(c)).toBeGreaterThan(-2.03);
    expect(c.pos.every(Number.isFinite)).toBe(true);
  });
  it('grows and shrinks with the chosen length', () => {
    const c = new Cloth(shape);
    c.setLength(1);
    run(c, 3);
    expect(lowest(c)).toBeGreaterThan(-1.03);
  });
  it('falls out of the picture when the rail opens, and can hang again', () => {
    const c = new Cloth(shape);
    c.drop();
    run(c, 1.6);
    expect(c.highest).toBeLessThan(-2.5);
    c.hang();
    expect(c.falling).toBe(false);
    expect(c.highest).toBeCloseTo(0);
  });
  it('stays calm when somebody waves through it', () => {
    const c = new Cloth(shape);
    c.hand = { x: 0, y: -1, dx: 40, dy: -30 };
    run(c, 2);
    expect(Math.max(...c.pos.map(Math.abs))).toBeLessThan(4);
  });
});

describe('weaves', () => {
  it('uses both colours of a gingham equally often', () => {
    const { colour } = weaveTile('gingham', '#000000', '#ffffff');
    let light = 0;
    for (let k = 0; k < colour.length; k += 4) light += +(colour[k] > 100);
    expect(light / (colour.length / 4)).toBeCloseTo(0.5, 1);
  });
  it('weaves every cloth without holes', () => {
    for (const w of WEAVES) {
      const t = weaveTile(w, '#1f3bff', '#ffffff');
      expect(t.colour.length).toBe(t.size * t.size * 4);
      expect(t.cm).toBeGreaterThan(5);
    }
  });
});
