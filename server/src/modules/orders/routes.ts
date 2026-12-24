import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { notFound } from '../../lib/errors.js';
import { MAX_CM, MAX_SAMPLES, MIN_CM, STEP_CM } from '../../lib/shop.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { parse } from '../../middleware/validate.js';
import { cancel, getOrder, ordersOf, placeOrder, quote } from './service.js';

const id = z.number().int().positive();
const once = <T>(list: T[]) => new Set(list).size === list.length;
const basket = z.object({
  lengths: z.array(z.object({ colourId: id, cm: z.number().int().min(MIN_CM, `The shortest piece is ${MIN_CM} cm.`).max(MAX_CM).multipleOf(STEP_CM, `We cut in steps of ${STEP_CM} cm.`) })).max(20).refine((l) => once(l.map((x) => x.colourId)), 'Put every colour in once.'),
  remnants: z.array(id).max(20).refine(once, 'A remnant can be bought once.'),
  samples: z.array(id).max(MAX_SAMPLES, `${MAX_SAMPLES} samples at most.`).refine(once, 'One sample of a colour is enough.'),
});
const order = basket
  .extend({
    name: z.string().trim().min(2, 'Enter your name.').max(80, 'Use 80 characters or fewer.'),
    email: z.string().trim().toLowerCase().max(190).pipe(z.email('Enter a valid email, like name@example.com.')),
    phone: z
      .string()
      .transform((v) => v.replace(/[\s()-]/g, ''))
      .pipe(z.string().regex(/^\+?\d{10,15}$/, 'Enter a phone number with 10 to 15 digits.')),
    address: z.string().trim().min(10, 'Enter street, city and postcode.').max(200, 'Use 200 characters or fewer.'),
  })
  .refine((o) => o.lengths.length + o.remnants.length + o.samples.length > 0, 'Your basket is empty.');
const publicId = (value: unknown) => {
  const result = z.uuid().safeParse(value);
  if (!result.success) throw notFound('This order');
  return result.data;
};
const slow = (limit: number, message: string) => rateLimit({ windowMs: 10 * 60 * 1000, limit, standardHeaders: true, legacyHeaders: false, skip: () => env.NODE_ENV === 'test', message: { error: { code: 'RATE_LIMITED', message } } });

export const ordersRouter = Router();
ordersRouter.post('/quote', slow(600, 'Too many requests. Please wait a few minutes.'), async (req, res) => {
  res.json(await quote(parse(basket, req.body)));
});
ordersRouter.post('/', slow(20, 'Too many orders in a row. Please wait a few minutes.'), optionalAuth, async (req, res) => {
  const { name, email, phone, address, ...rest } = parse(order, req.body);
  res.status(201).json(await placeOrder(rest, { name, email, phone, address }, req.user?.id ?? null));
});
ordersRouter.get('/mine', requireAuth, async (req, res) => {
  res.json(await ordersOf(req.user!.id));
});
ordersRouter.get('/:id', async (req, res) => {
  res.json(await getOrder(publicId(req.params.id)));
});
ordersRouter.post('/:id/cancel', async (req, res) => {
  res.json(await cancel(publicId(req.params.id)));
});
