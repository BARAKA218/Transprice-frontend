import { Router } from 'express';
import * as c from '../controllers/locationController.js';
const router = Router();
router.get('/districts', c.districts);
router.get('/sectors', c.sectors);
export default router;