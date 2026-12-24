import { Router } from 'express';
import { getFabric, listFabrics } from './service.js';

export const fabricsRouter = Router();
fabricsRouter.get('/', async (_req, res) => {
  res.json(await listFabrics());
});
fabricsRouter.get('/:slug', async (req, res) => {
  res.json(await getFabric(req.params.slug));
});
