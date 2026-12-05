import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { validateAccess } from '../services/access.js';

const router = Router();

const schema = z.object({
  code: z.string().trim().min(1, 'Escribe el código'),
  accessPointId: z.string().min(1, 'Elige un punto de acceso'),
  source: z.enum(['web', 'socket', 'movil']).optional()
});

router.use(requireAuth);

router.post(
  '/validate',
  validate(schema),
  asyncHandler(async (req, res) => {
    const result = await validateAccess({
      code: req.body.code,
      accessPointId: req.body.accessPointId,
      source: req.body.source || 'web',
      operator: { id: req.user.id, name: req.user.name, role: req.user.role }
    });
    res.json(result);
  })
);

export default router;
