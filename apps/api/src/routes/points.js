import { Router } from 'express';
import { z } from 'zod';
import { AccessPoint } from '../models/AccessPoint.js';
import { Permission } from '../models/Permission.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { httpError } from '../services/httpError.js';

const router = Router();

const schema = z.object({
  name: z.string().trim().min(2, 'El nombre es muy corto').max(80),
  location: z.string().trim().min(2, 'Indica la ubicación').max(80),
  type: z.enum(['puerta', 'torniquete', 'barrera']),
  status: z.enum(['en_linea', 'fuera_de_linea', 'mantenimiento']),
  description: z.string().trim().max(240).optional().or(z.literal(''))
});

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const items = await AccessPoint.find().sort({ name: 1 });
    res.json({ items });
  })
);

router.post(
  '/',
  requireRole('admin'),
  validate(schema),
  asyncHandler(async (req, res) => {
    const item = await AccessPoint.create({ ...req.body, description: req.body.description || '' });
    res.status(201).json(item);
  })
);

router.patch(
  '/:id',
  requireRole('admin'),
  validate(schema),
  asyncHandler(async (req, res) => {
    const item = await AccessPoint.findByIdAndUpdate(
      req.params.id,
      { ...req.body, description: req.body.description || '' },
      { new: true, runValidators: true }
    );
    if (!item) throw httpError(404, 'Punto de acceso no encontrado');
    res.json(item);
  })
);

router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const item = await AccessPoint.findByIdAndDelete(req.params.id);
    if (!item) throw httpError(404, 'Punto de acceso no encontrado');
    await Permission.deleteMany({ accessPoint: item._id });
    res.json({ ok: true });
  })
);

export default router;
