import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middleware/auth.js';
import { env } from '../config/env.js';
import * as c from '../controllers/aiController.js';
const router = Router();
const limiter = rateLimit({ windowMs: env.rateLimit.windowMs, max: 30 });
router.post('/chat', limiter, c.chat);
export default router;