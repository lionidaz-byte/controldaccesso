import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { httpError } from '../services/httpError.js';

const router = Router();

const createSchema = z.object({
  name: z.string().trim().min(2, 'El nombre es muy corto').max(80),
  email: z.string().trim().email('Correo inválido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  role: z.enum(['admin', 'operador'])
});

const updateSchema = z.object({
  name: z.string().trim().min(2, 'El nombre es muy corto').max(80),
  role: z.enum(['admin', 'operador']),
  active: z.boolean()
});

router.use(requireAuth, requireRole('admin'));

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const items = await User.find().sort({ name: 1 });
    res.json({ items });
  })
);

router.post(
  '/',
  validate(createSchema),
  asyncHandler(async (req, res) => {
    const email = req.body.email.toLowerCase();
    const taken = await User.findOne({ email });
    if (taken) throw httpError(409, 'Ese correo ya tiene cuenta');
    const passwordHash = await bcrypt.hash(req.body.password, 10);
    const user = await User.create({
      name: req.body.name,
      email,
      passwordHash,
      role: req.body.role
    });
    res.status(201).json(user);
  })
);

router.patch(
  '/:id',
  validate(updateSchema),
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user.id) {
      throw httpError(400, 'No puedes modificar tu propia cuenta desde aquí');
    }
    const user = await User.findById(req.params.id);
    if (!user) throw httpError(404, 'Operador no encontrado');

    const leavesAdmin = user.role === 'admin' && (req.body.role !== 'admin' || req.body.active === false);
    if (leavesAdmin) {
      const admins = await User.countDocuments({ role: 'admin', active: true, _id: { $ne: user._id } });
      if (admins < 1) throw httpError(400, 'Debe quedar al menos un administrador activo');
    }

    user.name = req.body.name;
    user.role = req.body.role;
    user.active = req.body.active;
    await user.save();
    res.json(user);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user.id) throw httpError(400, 'No puedes eliminar tu propia cuenta');
    const user = await User.findById(req.params.id);
    if (!user) throw httpError(404, 'Operador no encontrado');
    if (user.role === 'admin') {
      const admins = await User.countDocuments({ role: 'admin', _id: { $ne: user._id } });
      if (admins < 1) throw httpError(400, 'Debe quedar al menos un administrador');
    }
    await user.deleteOne();
    res.json({ ok: true });
  })
);

export default router;
