export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** 240 is "2.4 m", 80 is "80 cm". */
export const metres = (cm: number) => (cm < 100 ? `${cm} cm` : `${+(cm / 100).toFixed(2)} m`);
const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
export const shortDay = (iso: string) => day.format(new Date(iso));
/** A flat square of the cloth. */
export const swatch = (fabric: string, colour: string) => `/cloth/flat/${fabric}-${colour}.webp`;
/** The cloth on its hooks. */
export const picture = (fabric: string, colour: string) => `/cloth/${fabric}-${colour}.webp`;
