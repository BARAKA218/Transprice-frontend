import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { z } from 'zod';

export function makeResourceRouter(controller, {
  roles = { list: [], create: [], update: [], remove: [] },
  createSchema = null,
  updateSchema = null,
  validators = {},
} = {}) {
  const router = Router();
  // list & get: authenticated for all roles by default? Allow public for some? We'll require auth for all backend resources.
  router.get('/', authenticate, (req, res, next) => {
    if (roles.list?.length && !roles.list.includes(req.user.role)) return next({ status: 403, message: 'Forbidden' });
    controller.list(req, res, next);
  });
  router.get('/:id', authenticate, controller.get);
  router.post('/', authenticate, (req, res, next) => {
    if (roles.create?.length && !roles.create.includes(req.user.role)) return next({ status: 403, message: 'Forbidden' });
    if (createSchema) {
      const r = createSchema.safeParse(req.body);
      if (!r.success) return next({ status: 400, message: 'Validation failed', details: r.error.flatten() });
      req.body = r.data;
    }
    controller.create(req, res, next);
  });
  router.put('/:id', authenticate, (req, res, next) => {
    if (roles.update?.length && !roles.update.includes(req.user.role)) return next({ status: 403, message: 'Forbidden' });
    if (updateSchema) {
      const r = updateSchema.safeParse(req.body);
      if (!r.success) return next({ status: 400, message: 'Validation failed', details: r.error.flatten() });
    }
    controller.update(req, res, next);
  });
  router.delete('/:id', authenticate, (req, res, next) => {
    if (roles.remove?.length && !roles.remove.includes(req.user.role)) return next({ status: 403, message: 'Forbidden' });
    controller.remove(req, res, next);
  });
  return router;
}