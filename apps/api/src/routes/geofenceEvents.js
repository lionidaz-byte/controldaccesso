import { Router } from 'express';
import { GeofenceEvent } from '../models/GeofenceEvent.js';
import { Geofence } from '../models/Geofence.js';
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
    const [today, enters, exits, activeFences] = await Promise.all([
      GeofenceEvent.countDocuments({ createdAt: { $gte: start } }),
      GeofenceEvent.countDocuments({ createdAt: { $gte: start }, type: 'enter' }),
      GeofenceEvent.countDocuments({ createdAt: { $gte: start }, type: 'exit' }),
      Geofence.countDocuments({ active: true })
    ]);
    res.json({ today, enters, exits, activeFences });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 80, 200);
    const filter = {};
    if (req.query.type === 'enter' || req.query.type === 'exit') {
      filter.type = req.query.type;
    }
    const items = await GeofenceEvent.find(filter).sort({ createdAt: -1 }).limit(limit);
    res.json({ items });
  })
);

export default router;
