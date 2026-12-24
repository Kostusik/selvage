import { Router } from 'express';
import { z } from 'zod';
import { isDuplicate, pool, row, rows, run } from '../../db/pool.js';
import { conflict, notFound } from '../../lib/errors.js';
import { STEP_CM } from '../../lib/shop.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { idParam, parse } from '../../middleware/validate.js';
import { ROLL, type RollRow } from '../fabrics/service.js';
import { findOrders, markCut, send, trim } from '../orders/service.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('admin'));

/** Orders that wait for the scissors or the courier, oldest first. */
adminRouter.get('/table', async (_req, res) => {
  const [open, sent] = await Promise.all([findOrders("status IN ('new', 'cut') ORDER BY id LIMIT 200"), findOrders("status = 'sent' ORDER BY sent_at DESC, id DESC LIMIT 8")]);
  res.json({ open, sent });
});
adminRouter.post('/cuts/:id/done', async (req, res) => {
  res.json(await markCut(idParam(req.params.id)));
});
adminRouter.post('/orders/:id/send', async (req, res) => {
  res.json(await send(idParam(req.params.id)));
});

adminRouter.get('/rolls', async (_req, res) => {
  res.json(await rows<RollRow>(pool, `${ROLL} ORDER BY colour_id, left_cm DESC`));
});
const label = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,12}$/, 'Use 3 to 12 letters, digits or dashes.');
const cm = z.number('Enter centimetres.').int('Enter whole centimetres.');
adminRouter.post('/rolls', async (req, res) => {
  const r = parse(z.object({ colourId: z.number().int().positive(), label, cm: cm.min(100, 'A roll has at least 1 metre.').max(10_000, 'A roll has at most 100 metres.').multipleOf(STEP_CM, 'Round down to 10 cm.') }), req.body);
  if (!(await row(pool, 'SELECT id FROM colours WHERE id = ?', [r.colourId]))) throw notFound('This colour');
  const { insertId } = await run(pool, 'INSERT INTO rolls (colour_id, label, full_cm, left_cm) VALUES (?, ?, ?, ?)', [r.colourId, r.label, r.cm, r.cm]).catch((err) => {
    if (!isDuplicate(err)) throw err;
    const message = 'Another roll has this label.';
    throw conflict(message, 'LABEL_TAKEN', { label: message });
  });
  res.status(201).json(await row(pool, `${ROLL} WHERE id = ?`, [insertId]));
});
adminRouter.post('/rolls/:id/trim', async (req, res) => {
  await trim(idParam(req.params.id), parse(z.object({ cm: cm.min(STEP_CM, 'Cut off 10 cm or more.').max(10_000).multipleOf(STEP_CM, 'We cut in steps of 10 cm.') }), req.body).cm);
  res.status(204).end();
});
adminRouter.patch('/fabrics/:id', async (req, res) => {
  const { metreCents } = parse(z.object({ metreCents: z.number('Enter a price.').int().min(1_00, 'Enter €1 or more.').max(500_00, 'Enter €500 or less.') }), req.body);
  // Orders that exist keep the price they were placed for.
  const { affectedRows } = await run(pool, 'UPDATE fabrics SET metre_cents = ? WHERE id = ?', [metreCents, idParam(req.params.id)]);
  if (!affectedRows) throw notFound('This fabric');
  res.status(204).end();
});
