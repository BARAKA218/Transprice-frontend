import { Router } from 'express';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import * as rc from '../controllers/routeController.js';

const router = Router();
const ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN', 'AUTHORITY'];
router.get('/', optionalAuthenticate, rc.list);
router.get('/search', optionalAuthenticate, rc.search);
router.get('/:id', optionalAuthenticate, rc.get);
router.get('/:routeId/fares', optionalAuthenticate, rc.routeFares);
router.post('/', authenticate, authorize(...ADMIN_ROLES), rc.create);
router.put('/:id', authenticate, authorize(...ADMIN_ROLES), rc.update);
router.delete('/:id', authenticate, authorize(...ADMIN_ROLES), rc.remove);
router.patch('/:id/archive', authenticate, authorize(...ADMIN_ROLES), rc.archive);
export default router;