import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import * as c from '../controllers/driverController.js';
const router = Router();
router.get('/', authenticate, c.list);
router.get('/:id', authenticate, c.get);
router.post('/assign-vehicle', authenticate, c.assignVehicle);
export default router;