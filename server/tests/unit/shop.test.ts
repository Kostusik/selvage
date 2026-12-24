import { describe, expect, it } from 'vitest';
import { lengthCents, longestCut, pickRoll, remnantCents, shippingCents } from '../../src/lib/shop.js';

const rolls = (...cm: number[]) => cm.map((leftCm, id) => ({ id, leftCm }));

describe('rolls', () => {
  it('cuts from the shortest roll that is long enough', () => {
    expect(pickRoll(rolls(3000, 400, 900), 350)?.leftCm).toBe(400);
    expect(pickRoll(rolls(3000, 400, 900), 500)?.leftCm).toBe(900);
  });
  it('does not leave a strip too short to sell when it can choose', () => {
    expect(pickRoll(rolls(330, 900), 300)?.leftCm).toBe(900);
    expect(pickRoll(rolls(300, 900), 300)?.leftCm).toBe(300);
    expect(pickRoll(rolls(330), 300)?.leftCm).toBe(330);
  });
  it('never joins two rolls, and leaves remnants alone', () => {
    expect(pickRoll(rolls(300, 300), 400)).toBeUndefined();
    expect(pickRoll(rolls(90), 50)).toBeUndefined();
    expect(longestCut(rolls(90, 455, 300))).toBe(450);
    expect(longestCut(rolls(90))).toBe(0);
  });
});

describe('prices', () => {
  it('count centimetres and take 10% off from ten metres', () => {
    expect(lengthCents(24_00, 250)).toBe(60_00);
    expect(lengthCents(24_00, 990)).toBe(237_60);
    expect(lengthCents(24_00, 1000)).toBe(216_00);
  });
  it('sell remnants for 30% less', () => expect(remnantCents(24_00, 80)).toBe(13_44));
  it('send samples as a letter and big orders for free', () => {
    expect([0, 1, 79_99, 80_00].map(shippingCents)).toEqual([2_00, 6_90, 6_90, 0]);
  });
});
