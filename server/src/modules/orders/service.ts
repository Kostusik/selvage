import { randomUUID } from 'node:crypto';
import { type Db, pool, row, rows, run, transaction } from '../../db/pool.js';
import { conflict, notFound } from '../../lib/errors.js';
import { sendOrderMail, sendParcelMail } from '../../lib/mailer.js';
import { isRemnant, lengthCents, longestCut, MIN_CM, pickRoll, remnantCents, shippingCents } from '../../lib/shop.js';
import { ROLL, type RollRow } from '../fabrics/service.js';

export interface Basket {
  lengths: { colourId: number; cm: number }[];
  remnants: number[];
  samples: number[];
}
interface Cut {
  colourId: number;
  rollId: number | null;
  cm: number;
  kind: 'length' | 'remnant' | 'sample';
  cents: number;
}
interface Problem {
  colourId?: number;
  rollId?: number;
  message: string;
}
const metres = (cm: number) => `${cm / 100} m`;

/** The same code answers "how much is it" and takes the cloth off the shelf. */
async function plan(db: Db, basket: Basket, lock: boolean) {
  const colourIds = [...new Set([...basket.lengths.map((l) => l.colourId), ...basket.samples])];
  const [colours, rolls] = await Promise.all([
    colourIds.length ? rows<{ id: number; metreCents: number; name: string }>(db, "SELECT c.id, f.metre_cents AS metreCents, CONCAT(f.name, ' in ', LOWER(c.name)) AS name FROM colours c JOIN fabrics f ON f.id = c.fabric_id WHERE c.id IN (?)", [colourIds]) : [],
    // Everybody who wants cloth from these rolls waits here for the customer before. One fixed order, so nobody blocks nobody.
    rows<RollRow>(db, `${ROLL} WHERE colour_id IN (?) OR id IN (?) ORDER BY id ${lock ? 'FOR UPDATE' : ''}`, [colourIds.length ? colourIds : [0], basket.remnants.length ? basket.remnants : [0]]),
  ]);
  const cuts: Cut[] = [];
  const problems: Problem[] = [];
  const colour = (id: number) => {
    const c = colours.find((x) => x.id === id);
    if (!c) throw notFound('One of the colours');
    return c;
  };
  for (const rollId of basket.remnants) {
    const r = rolls.find((x) => x.id === rollId);
    if (!r) throw notFound('One of the remnants');
    if (!isRemnant(r)) {
      problems.push({ rollId, message: 'Somebody was faster. This remnant is gone.' });
      continue;
    }
    const f = await row<{ metreCents: number }>(db, 'SELECT f.metre_cents AS metreCents FROM colours c JOIN fabrics f ON f.id = c.fabric_id WHERE c.id = ?', [r.colourId]);
    cuts.push({ colourId: r.colourId, rollId, cm: r.leftCm, kind: 'remnant', cents: remnantCents(f!.metreCents, r.leftCm) });
    r.leftCm = 0;
  }
  for (const { colourId, cm } of basket.lengths) {
    const { metreCents, name } = colour(colourId);
    const own = rolls.filter((r) => r.colourId === colourId);
    const roll = pickRoll(own, cm);
    if (!roll) {
      const most = longestCut(own);
      problems.push({ colourId, message: most >= MIN_CM ? `The longest piece of ${name} is ${metres(most)} now.` : `${name} is sold out.` });
      continue;
    }
    cuts.push({ colourId, rollId: roll.id, cm, kind: 'length', cents: lengthCents(metreCents, cm) });
    roll.leftCm -= cm;
  }
  for (const id of basket.samples) cuts.push({ colourId: colour(id).id, rollId: null, cm: 10, kind: 'sample', cents: 0 });
  const goodsCents = cuts.reduce((sum, c) => sum + c.cents, 0);
  return { cuts, problems, goodsCents, shippingCents: shippingCents(goodsCents) };
}
export async function quote(basket: Basket) {
  const { cuts, ...sums } = await plan(pool, basket, false);
  return { ...sums, lines: cuts.map(({ rollId, ...c }) => ({ ...c, rollId: c.kind === 'remnant' ? rollId : null })) };
}

export async function placeOrder(basket: Basket, who: { name: string; email: string; phone: string; address: string }, userId: number | null) {
  const publicId = randomUUID();
  await transaction(async (tx) => {
    const p = await plan(tx, basket, true);
    if (p.problems.length) throw conflict(p.problems.map((x) => x.message).join(' '), 'NOT_ENOUGH');
    const { insertId } = await run(tx, 'INSERT INTO orders (public_id, user_id, name, email, phone, address, goods_cents, shipping_cents) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [publicId, userId, who.name, who.email, who.phone, who.address, p.goodsCents, p.shippingCents]);
    await run(tx, 'INSERT INTO cuts (order_id, colour_id, roll_id, cm, kind, cents) VALUES ?', [p.cuts.map((c) => [insertId, c.colourId, c.rollId, c.cm, c.kind, c.cents])]);
    for (const c of p.cuts) if (c.rollId) await run(tx, 'UPDATE rolls SET left_cm = left_cm - ? WHERE id = ?', [c.cm, c.rollId]);
  });
  const order = await getOrder(publicId);
  void sendOrderMail(order);
  return order;
}

type Status = 'new' | 'cut' | 'sent' | 'cancelled';
interface OrderRow {
  id: number;
  publicId: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  status: Status;
  goodsCents: number;
  shippingCents: number;
  createdAt: Date;
  sentAt: Date | null;
}
interface CutRow extends Omit<Cut, 'rollId'> {
  id: number;
  orderId: number;
  cutAt: Date | null;
  rollLabel: string | null;
  colour: string;
  colourSlug: string;
  fabric: string;
  fabricSlug: string;
}
export async function findOrders(where: string, values: unknown[] = []) {
  const orders = await rows<OrderRow>(pool, `SELECT id, public_id AS publicId, name, email, phone, address, status, goods_cents AS goodsCents, shipping_cents AS shippingCents, created_at AS createdAt, sent_at AS sentAt FROM orders WHERE ${where}`, values);
  if (!orders.length) return [];
  const cuts = await rows<CutRow>(
    pool,
    `SELECT x.id, x.order_id AS orderId, x.colour_id AS colourId, x.cm, x.kind, x.cents, x.cut_at AS cutAt, r.label AS rollLabel, c.name AS colour, c.slug AS colourSlug, f.name AS fabric, f.slug AS fabricSlug
     FROM cuts x JOIN colours c ON c.id = x.colour_id JOIN fabrics f ON f.id = c.fabric_id LEFT JOIN rolls r ON r.id = x.roll_id WHERE x.order_id IN (?) ORDER BY x.id`,
    [orders.map((o) => o.id)],
  );
  return orders.map((o) => {
    const own = cuts.filter((c) => c.orderId === o.id);
    return { ...o, cuts: own, canCancel: o.status === 'new' && own.every((c) => !c.cutAt) };
  });
}
export type Order = Awaited<ReturnType<typeof findOrders>>[number];
export async function getOrder(publicId: string) {
  const [order] = await findOrders('public_id = ?', [publicId]);
  if (!order) throw notFound('This order');
  return order;
}
export const ordersOf = (userId: number) => findOrders('user_id = ? ORDER BY id DESC LIMIT 50', [userId]);

const lockOrder = async (tx: Db, column: 'id' | 'public_id', value: number | string) => {
  const o = await row<{ id: number; publicId: string; status: Status }>(tx, `SELECT id, public_id AS publicId, status FROM orders WHERE ${column} = ? FOR UPDATE`, [value]);
  if (!o) throw notFound('This order');
  return o;
};

/** Cloth that is still in one piece goes back to its roll. After the first cut nothing can. */
export async function cancel(publicId: string) {
  await transaction(async (tx) => {
    const o = await lockOrder(tx, 'public_id', publicId);
    if (o.status !== 'new') throw conflict('This order can no longer be cancelled.', 'WRONG_STATUS');
    const cuts = await rows<{ rollId: number | null; cm: number; cutAt: Date | null }>(tx, 'SELECT roll_id AS rollId, cm, cut_at AS cutAt FROM cuts WHERE order_id = ? ORDER BY roll_id', [o.id]);
    if (cuts.some((c) => c.cutAt)) throw conflict('We have already cut a piece of this order.', 'ALREADY_CUT');
    for (const c of cuts) if (c.rollId) await run(tx, 'UPDATE rolls SET left_cm = left_cm + ? WHERE id = ?', [c.cm, c.rollId]);
    await run(tx, "UPDATE orders SET status = 'cancelled' WHERE id = ?", [o.id]);
  });
  return getOrder(publicId);
}

// ---- the cutting table ----

export async function markCut(id: number) {
  return transaction(async (tx) => {
    const found = await row<{ orderId: number }>(tx, 'SELECT order_id AS orderId FROM cuts WHERE id = ?', [id]);
    if (!found) throw notFound('This piece');
    // The order is locked first, as in cancel(), so a piece is either cut or given back.
    const order = await lockOrder(tx, 'id', found.orderId);
    if (order.status !== 'new') throw conflict(order.status === 'cancelled' ? 'The customer has cancelled. Do not cut.' : 'This order is already cut.', 'WRONG_STATUS');
    const { affectedRows } = await run(tx, 'UPDATE cuts SET cut_at = NOW() WHERE id = ? AND cut_at IS NULL', [id]);
    if (!affectedRows) throw conflict('This piece is already cut.', 'ALREADY_CUT');
    const left = await row<{ n: number }>(tx, 'SELECT COUNT(*) AS n FROM cuts WHERE order_id = ? AND cut_at IS NULL', [order.id]);
    if (!left!.n) await run(tx, "UPDATE orders SET status = 'cut' WHERE id = ?", [order.id]);
    return { orderReady: !left!.n };
  });
}

export async function send(id: number) {
  const publicId = await transaction(async (tx) => {
    const o = await lockOrder(tx, 'id', id);
    if (o.status !== 'cut') throw conflict(o.status === 'sent' ? 'This parcel has already left.' : 'Not every piece is cut yet.', 'WRONG_STATUS');
    await run(tx, "UPDATE orders SET status = 'sent', sent_at = NOW() WHERE id = ?", [id]);
    return o.publicId;
  });
  const order = await getOrder(publicId);
  void sendParcelMail(order);
  return order;
}

/** A flaw in the cloth: take a strip off the free end of a roll. */
export async function trim(rollId: number, cm: number) {
  await transaction(async (tx) => {
    const r = await row<RollRow>(tx, `${ROLL} WHERE id = ? FOR UPDATE`, [rollId]);
    if (!r) throw notFound('This roll');
    if (cm > r.leftCm) throw conflict(`Only ${metres(r.leftCm)} of ${r.label} is free. The rest is sold.`, 'NOT_ENOUGH');
    await run(tx, 'UPDATE rolls SET left_cm = left_cm - ? WHERE id = ?', [cm, rollId]);
  });
}
