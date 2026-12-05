import { Router } from 'express';
import { z } from 'zod';
import { Credential } from '../models/Credential.js';
import { Permission } from '../models/Permission.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { httpError } from '../services/httpError.js';
import { parseDateInput } from '../services/time.js';
import { config } from '../config.js';

const router = Router();

const optionalDate = z.string().trim().max(40).optional().or(z.literal(''));

const schema = z.object({
  code: z.string().trim().min(3, 'El código es muy corto').max(32),
  holderName: z.string().trim().min(2, 'El nombre es muy corto').max(80),
  holderDocument: z.string().trim().max(40).optional().or(z.literal('')),
  type: z.enum(['tarjeta', 'qr', 'pin']),
  status: z.enum(['activa', 'suspendida', 'revocada']),
  validFrom: optionalDate,
  validUntil: optionalDate,
  notes: z.string().trim().max(240).optional().or(z.literal(''))
});

function toPayload(body) {
  const payload = {
    code: body.code.toUpperCase(),
    holderName: body.holderName,
    holderDocument: body.holderDocument || '',
    type: body.type,
    status: body.status,
    validFrom: parseDateInput(body.validFrom, { timeZone: config.timeZone }),
    validUntil: parseDateInput(body.validUntil, { endOfDay: true, timeZone: config.timeZone }),
    notes: body.notes || ''
  };
  if (payload.validFrom && payload.validUntil && payload.validFrom > payload.validUntil) {
    throw httpError(400, 'La vigencia inicial es posterior a la final');
  }
  return payload;
}

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const items = await Credential.find().sort({ holderName: 1 });
    res.json({ items });
  })
);

router.post(
  '/',
  requireRole('admin'),
  validate(schema),
  asyncHandler(async (req, res) => {
    const payload = toPayload(req.body);
    const taken = await Credential.findOne({ code: payload.code });
    if (taken) throw httpError(409, 'Ese código ya existe');
    const item = await Credential.create(payload);
    res.status(201).json(item);
  })
);

router.patch(
  '/:id',
  requireRole('admin'),
  validate(schema),
  asyncHandler(async (req, res) => {
    const payload = toPayload(req.body);
    const taken = await Credential.findOne({ code: payload.code, _id: { $ne: req.params.id } });
    if (taken) throw httpError(409, 'Ese código ya existe');
    const item = await Credential.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
    if (!item) throw httpError(404, 'Credencial no encontrada');
    res.json(item);
  })
);

router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const item = await Credential.findByIdAndDelete(req.params.id);
    if (!item) throw httpError(404, 'Credencial no encontrada');
    await Permission.deleteMany({ credential: item._id });
    res.json({ ok: true });
  })
);

export default router;
