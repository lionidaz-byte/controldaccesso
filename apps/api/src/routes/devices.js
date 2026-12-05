import { Router } from 'express';
import { Device } from '../models/Device.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { httpError } from '../services/httpError.js';
import { listRecentDevices } from '../services/devices.js';
import { publishDeviceRemoval } from '../services/hub.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const items = await listRecentDevices();
    res.json({ items });
  })
);

router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const item = await Device.findByIdAndDelete(req.params.id);
    if (!item) throw httpError(404, 'Dispositivo no encontrado');
    publishDeviceRemoval(String(item._id));
    res.json({ ok: true });
  })
);

export default router;
