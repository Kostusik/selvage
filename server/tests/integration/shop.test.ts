import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { migrate } from '../../src/db/migrate.js';
import { pool, row, run } from '../../src/db/pool.js';
import { signAccessToken } from '../../src/modules/auth/tokens.js';

const app = createApp();
const as = (id: number, role: 'admin' | 'client') => ({ Authorization: `Bearer ${signAccessToken(id, role)}` });
const [admin, client] = [as(1, 'admin'), as(2, 'client')];
const order = (basket: object, who = {}) => request(app).post('/api/orders').set(who).send({ lengths: [], remnants: [], samples: [], name: 'Ann Lee', email: 'a@example.com', phone: '+380501112233', address: 'Main street 1, Kyiv', ...basket });
const shop = (path: string, body: object = {}) => request(app).post(`/api/admin${path}`).set(admin).send(body);
const left = async (id: number) => (await row<{ cm: number }>(pool, 'SELECT left_cm AS cm FROM rolls WHERE id = ?', [id]))!.cm;

beforeAll(async () => {
  await migrate();
});
beforeEach(async () => {
  for (const t of ['cuts', 'orders', 'rolls', 'colours', 'fabrics', 'users']) await run(pool, `DELETE FROM ${t}`);
  await run(pool, `INSERT INTO users (id, name, email, phone, password_hash, role) VALUES (1, 'V', 'v@example.com', '1', 'x', 'admin'), (2, 'D', 'd@example.com', '2', 'x', 'client')`);
  await run(pool, `INSERT INTO fabrics (id, slug, name, weave, fibre, content, gsm, width_cm, about, care, uses, metre_cents) VALUES (1, 'linen', 'Linen', 'plain', 'linen', '', 185, 150, '', '', 'clothes,table', 2400)`);
  await run(pool, `INSERT INTO colours (id, fabric_id, slug, name, family, warp, weft) VALUES (1, 1, 'blue', 'Blue', 'blue', '#0000ff', '#0000ff'), (2, 1, 'red', 'Red', 'red', '#ff0000', '#ff0000')`);
  await run(pool, `INSERT INTO rolls (id, colour_id, label, full_cm, left_cm) VALUES (1, 1, 'A', 5000, 700), (2, 1, 'B', 5000, 300), (3, 1, 'C', 5000, 80), (4, 2, 'D', 5000, 200)`);
});
afterAll(() => pool.end());

describe('orders', () => {
  it('sells the last metres once when eight people want them', async () => {
    const all = await Promise.all(Array.from({ length: 8 }, () => order({ lengths: [{ colourId: 1, cm: 300 }] })));
    // 700 + 300 cm is three pieces of 300, whatever the order they arrive in.
    expect(all.map((r) => r.status).sort()).toEqual([201, 201, 201, ...Array(5).fill(409)]);
    expect([await left(1), await left(2)]).toEqual([100, 0]);
  });
  it('sells a remnant to one person, whole and cheaper', async () => {
    const all = await Promise.all([0, 1, 2].map(() => order({ remnants: [3] })));
    expect(all.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(all.find((r) => r.status === 201)!.body).toMatchObject({ goodsCents: 13_44, shippingCents: 6_90, cuts: [{ cm: 80, kind: 'remnant' }] });
  });
  it('charges what it quoted and ignores prices from outside', async () => {
    const basket = { lengths: [{ colourId: 1, cm: 500 }, { colourId: 2, cm: 150 }], remnants: [], samples: [2] };
    const quoted = (await request(app).post('/api/orders/quote').send(basket)).body;
    const { body } = await order({ ...basket, goodsCents: 1 });
    expect(quoted).toMatchObject({ goodsCents: 156_00, shippingCents: 0, problems: [] });
    expect([body.goodsCents, body.shippingCents]).toEqual([quoted.goodsCents, quoted.shippingCents]);
  });
  it('says how much is left when a piece is too long', async () => {
    const basket = { lengths: [{ colourId: 1, cm: 800 }], remnants: [], samples: [] };
    expect((await request(app).post('/api/orders/quote').send(basket)).body.problems[0]).toMatchObject({ colourId: 1, message: expect.stringContaining('7 m') });
    expect((await order(basket)).body.error.code).toBe('NOT_ENOUGH');
  });
  it('sends samples as a letter, five at most', async () => {
    expect((await order({ samples: [1, 2] })).body).toMatchObject({ goodsCents: 0, shippingCents: 2_00 });
    expect((await order({ samples: [1, 2, 3, 4, 5, 6] })).status).toBe(422);
    expect((await order({})).status).toBe(422);
    expect((await order({ lengths: [{ colourId: 1, cm: 55 }] })).status).toBe(422);
    expect((await order({ lengths: [{ colourId: 9, cm: 100 }] })).status).toBe(404);
  });
  it('gives the cloth back once when an order is cancelled', async () => {
    const { body } = await order({ lengths: [{ colourId: 1, cm: 300 }] });
    const two = await Promise.all([0, 1].map(() => request(app).post(`/api/orders/${body.publicId}/cancel`)));
    expect(two.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await left(2)).toBe(300);
  });
  it('shows clients their own orders only', async () => {
    await order({ samples: [1] }, client);
    await order({ samples: [1] });
    expect((await request(app).get('/api/orders/mine').set(client)).body).toHaveLength(1);
    expect((await request(app).get('/api/orders/mine')).status).toBe(401);
    expect((await request(app).get('/api/orders/nope')).status).toBe(404);
  });
});

describe('cutting table', () => {
  it('is for admins', async () => {
    expect((await request(app).get('/api/admin/table').set(client)).status).toBe(403);
    expect((await request(app).get('/api/admin/table')).status).toBe(401);
  });
  it('cuts, then sends, in this order', async () => {
    const { body } = await order({ lengths: [{ colourId: 1, cm: 100 }], samples: [2] });
    expect((await shop(`/orders/${body.id}/send`)).status).toBe(409);
    expect((await shop(`/cuts/${body.cuts[0].id}/done`)).body).toEqual({ orderReady: false });
    expect((await shop(`/cuts/${body.cuts[0].id}/done`)).body.error.code).toBe('ALREADY_CUT');
    expect((await request(app).post(`/api/orders/${body.publicId}/cancel`)).body.error.code).toBe('ALREADY_CUT');
    expect((await shop(`/cuts/${body.cuts[1].id}/done`)).body).toEqual({ orderReady: true });
    expect((await shop(`/orders/${body.id}/send`)).body.status).toBe('sent');
  });
  it('either cuts or cancels, never both', async () => {
    const { body } = await order({ lengths: [{ colourId: 1, cm: 100 }] });
    const both = await Promise.all([shop(`/cuts/${body.cuts[0].id}/done`), request(app).post(`/api/orders/${body.publicId}/cancel`)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
  });
  it('adds rolls and trims flaws from the free end', async () => {
    expect((await shop('/rolls', { colourId: 2, label: 'new-1', cm: 4000 })).body).toMatchObject({ label: 'NEW-1', leftCm: 4000 });
    expect((await shop('/rolls', { colourId: 2, label: 'NEW-1', cm: 4000 })).status).toBe(409);
    await shop('/rolls/4/trim', { cm: 50 }).expect(204);
    expect(await left(4)).toBe(150);
    expect((await shop('/rolls/4/trim', { cm: 200 })).body.error.code).toBe('NOT_ENOUGH');
  });
  it('changes prices for new orders only', async () => {
    const { body } = await order({ lengths: [{ colourId: 1, cm: 100 }] });
    await request(app).patch('/api/admin/fabrics/1').set(admin).send({ metreCents: 30_00 }).expect(204);
    expect((await request(app).get(`/api/orders/${body.publicId}`)).body.goodsCents).toBe(24_00);
    expect((await request(app).get('/api/fabrics/linen')).body.metreCents).toBe(30_00);
  });
});
