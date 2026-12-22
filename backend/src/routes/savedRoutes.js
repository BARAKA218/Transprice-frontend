import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import * as c from '../controllers/savedRouteController.js';
const router = Router();
router.get('/', authenticate, c.list);
router.post('/', authenticate, c.create);
router.delete('/:id', authenticate, c.remove);
export default router;