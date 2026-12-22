import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import * as uc from '../controllers/userController.js';

const router = Router();
router.get('/', authenticate, authorize('ADMIN', 'SUPER_ADMIN', 'AUTHORITY'), uc.list);
router.get('/stats', authenticate, authorize('ADMIN', 'SUPER_ADMIN', 'AUTHORITY'), uc.stats);
router.get('/current-driver', authenticate, uc.currentDriver);
router.get('/:id', authenticate, uc.get);
router.post('/', authenticate, authorize('ADMIN', 'SUPER_ADMIN'), uc.create);
router.put('/:id', authenticate, uc.update);
router.delete('/:id', authenticate, authorize('ADMIN', 'SUPER_ADMIN'), uc.remove);
export default router;