import { Router } from 'express';
import { z } from 'zod';
import { Permission } from '../models/Permission.js';
import { Credential } from '../models/Credential.js';
import { AccessPoint } from '../models/AccessPoint.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { httpError } from '../services/httpError.js';

const router = Router();

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Hora inválida')
  .transform((value) => value.slice(0, 5));

const schema = z.object({
  credentialId: z.string().min(1, 'Elige una credencial'),
  accessPointId: z.string().min(1, 'Elige un punto de acceso'),
  days: z.array(z.number().int().min(0).max(6)).min(1, 'Selecciona al menos un día'),
  startTime: time,
  endTime: time,
  active: z.boolean()
});

function listQuery() {
  return Permission.find()
    .populate('credential', 'code holderName status')
    .populate('accessPoint', 'name location status')
    .sort({ createdAt: -1 });
}

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const items = await listQuery();
    res.json({ items });
  })
);

router.post(
  '/',
  requireRole('admin'),
  validate(schema),
  asyncHandler(async (req, res) => {
    const credential = await Credential.findById(req.body.credentialId);
    const accessPoint = await AccessPoint.findById(req.body.accessPointId);
    if (!credential || !accessPoint) throw httpError(400, 'Credencial o punto de acceso inexistente');
    const taken = await Permission.findOne({ credential: credential._id, accessPoint: accessPoint._id });
    if (taken) throw httpError(409, 'Ese permiso ya existe');
    const created = await Permission.create({
      credential: credential._id,
      accessPoint: accessPoint._id,
      days: req.body.days,
      startTime: req.body.startTime,
      endTime: req.body.endTime,
      active: req.body.active
    });
    const item = await Permission.findById(created._id)
      .populate('credential', 'code holderName status')
      .populate('accessPoint', 'name location status');
    res.status(201).json(item);
  })
);

router.patch(
  '/:id',
  requireRole('admin'),
  validate(schema),
  asyncHandler(async (req, res) => {
    const credential = await Credential.findById(req.body.credentialId);
    const accessPoint = await AccessPoint.findById(req.body.accessPointId);
    if (!credential || !accessPoint) throw httpError(400, 'Credencial o punto de acceso inexistente');
    const taken = await Permission.findOne({
      credential: credential._id,
      accessPoint: accessPoint._id,
      _id: { $ne: req.params.id }
    });
    if (taken) throw httpError(409, 'Ese permiso ya existe');
    const item = await Permission.findByIdAndUpdate(
      req.params.id,
      {
        credential: credential._id,
        accessPoint: accessPoint._id,
        days: req.body.days,
        startTime: req.body.startTime,
        endTime: req.body.endTime,
        active: req.body.active
      },
      { new: true, runValidators: true }
    )
      .populate('credential', 'code holderName status')
      .populate('accessPoint', 'name location status');
    if (!item) throw httpError(404, 'Permiso no encontrado');
    res.json(item);
  })
);

router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const item = await Permission.findByIdAndDelete(req.params.id);
    if (!item) throw httpError(404, 'Permiso no encontrado');
    res.json({ ok: true });
  })
);

export default router;
