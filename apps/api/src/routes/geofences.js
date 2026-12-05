import { Router } from 'express';
import { z } from 'zod';
import { Geofence } from '../models/Geofence.js';
import { Device } from '../models/Device.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { httpError } from '../services/httpError.js';
import { publishGeofenceChange, publishGeofenceRemoval } from '../services/hub.js';

const router = Router();

const schema = z.object({
  name: z.string().trim().min(2, 'El nombre es muy corto').max(80),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusM: z.coerce.number().min(20, 'El radio mínimo es 20 m').max(50000),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Usa un color hexadecimal')
    .optional()
    .or(z.literal('')),
  active: z.coerce.boolean().optional(),
  description: z.string().trim().max(240).optional().or(z.literal(''))
});

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const items = await Geofence.find().sort({ name: 1 });
    res.json({ items });
  })
);

router.post(
  '/',
  requireRole('admin'),
  validate(schema),
  asyncHandler(async (req, res) => {
    const item = await Geofence.create({
      name: req.body.name,
      lat: req.body.lat,
      lng: req.body.lng,
      radiusM: req.body.radiusM,
      color: req.body.color || '#d6ff4a',
      active: req.body.active ?? true,
      description: req.body.description || ''
    });
    const body = JSON.parse(JSON.stringify(item));
    publishGeofenceChange(body);
    res.status(201).json(body);
  })
);

router.patch(
  '/:id',
  requireRole('admin'),
  validate(schema),
  asyncHandler(async (req, res) => {
    const item = await Geofence.findByIdAndUpdate(
      req.params.id,
      {
        name: req.body.name,
        lat: req.body.lat,
        lng: req.body.lng,
        radiusM: req.body.radiusM,
        color: req.body.color || '#d6ff4a',
        active: req.body.active ?? true,
        description: req.body.description || ''
      },
      { new: true, runValidators: true }
    );
    if (!item) throw httpError(404, 'Geocerca no encontrada');
    const body = JSON.parse(JSON.stringify(item));
    publishGeofenceChange(body);
    res.json(body);
  })
);

router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const item = await Geofence.findByIdAndDelete(req.params.id);
    if (!item) throw httpError(404, 'Geocerca no encontrada');
    await Device.updateMany({ insideGeofences: item._id }, { $pull: { insideGeofences: item._id } });
    publishGeofenceRemoval(String(item._id));
    res.json({ ok: true });
  })
);

export default router;
