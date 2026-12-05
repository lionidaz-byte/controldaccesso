import { Router } from 'express';
import { AccessEvent } from '../models/AccessEvent.js';
import { AccessPoint } from '../models/AccessPoint.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { zonedStartOfDay } from '../services/time.js';
import { config } from '../config.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/summary',
  asyncHandler(async (_req, res) => {
    const start = zonedStartOfDay(config.timeZone);
    const [today, granted, denied, pointsOnline, pointsTotal] = await Promise.all([
      AccessEvent.countDocuments({ createdAt: { $gte: start } }),
      AccessEvent.countDocuments({ createdAt: { $gte: start }, result: 'concedido' }),
      AccessEvent.countDocuments({ createdAt: { $gte: start }, result: 'denegado' }),
      AccessPoint.countDocuments({ status: 'en_linea' }),
      AccessPoint.countDocuments()
    ]);
    res.json({ today, granted, denied, pointsOnline, pointsTotal });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 80, 200);
    const filter = {};
    if (req.query.result === 'concedido' || req.query.result === 'denegado') {
      filter.result = req.query.result;
    }
    const items = await AccessEvent.find(filter).sort({ createdAt: -1 }).limit(limit);
    res.json({ items });
  })
);

export default router;
