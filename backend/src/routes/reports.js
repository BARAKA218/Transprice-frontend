import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import * as c from '../controllers/reportController.js';
const router = Router();
router.get('/', authenticate, c.getReport);
export default router;