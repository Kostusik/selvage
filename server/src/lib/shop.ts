// ---- lengths ----

export const STEP_CM = 10;
export const MIN_CM = 50;
export const MAX_CM = 3000;
/** A roll with less than this is sold as one piece, for less. */
export const REMNANT_CM = 100;
export const MAX_SAMPLES = 5;

export interface Roll {
  id: number;
  leftCm: number;
}
export const isRemnant = (r: Roll) => r.leftCm > 0 && r.leftCm < REMNANT_CM;
/** The longest piece that can be cut in one go. */
export const longestCut = (rolls: Roll[]) => Math.max(0, ...rolls.filter((r) => !isRemnant(r)).map((r) => Math.floor(r.leftCm / STEP_CM) * STEP_CM));

/**
 * Which roll to cut from. A piece is never sewn together from two, so the shortest roll that is long
 * enough goes first and keeps the long ones long. A roll that would be left with a strip too short
 * to sell is used only when nothing else fits.
 */
export function pickRoll<R extends Roll>(rolls: R[], cm: number): R | undefined {
  const waste = (r: R) => (r.leftCm - cm > 0 && r.leftCm - cm < MIN_CM ? 1 : 0);
  return rolls
    .filter((r) => !isRemnant(r) && r.leftCm >= cm)
    .sort((a, b) => waste(a) - waste(b) || a.leftCm - b.leftCm || a.id - b.id)[0];
}

// ---- prices ----

export const REMNANT_OFF = 30;
export const LONG_CM = 1000;
export const LONG_OFF = 10;
export const FREE_SHIPPING_CENTS = 80_00;
export const SHIPPING_CENTS = 6_90;
/** Samples travel in an envelope. */
export const LETTER_CENTS = 2_00;

const off = (cents: number, percent: number) => Math.round((cents * (100 - percent)) / 100);
export const lengthCents = (metreCents: number, cm: number) => off((metreCents * cm) / 100, cm >= LONG_CM ? LONG_OFF : 0);
export const remnantCents = (metreCents: number, cm: number) => off((metreCents * cm) / 100, REMNANT_OFF);
export const shippingCents = (goods: number) => (goods === 0 ? LETTER_CENTS : goods >= FREE_SHIPPING_CENTS ? 0 : SHIPPING_CENTS);
