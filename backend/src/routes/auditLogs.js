import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import * as c from '../controllers/auditLogController.js';
const router = Router();
router.get('/', authenticate, authorize('ADMIN', 'SUPER_ADMIN', 'AUTHORITY'), c.list);
router.get('/:id', authenticate, authorize('ADMIN', 'SUPER_ADMIN', 'AUTHORITY'), c.get);
export default router;