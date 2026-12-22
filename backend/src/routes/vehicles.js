import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import * as c from '../controllers/vehicleController.js';
const router = Router();
router.get('/', authenticate, c.list);
router.get('/:id', authenticate, c.get);
router.post('/', authenticate, c.create);
router.put('/:id', authenticate, c.update);
export default router;