import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { AppError } from './utils/response.js';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import routeRoutes from './routes/routes.js';
import fareRoutes from './routes/fares.js';
import transportUpdateRoutes from './routes/transportUpdates.js';
import fuelPriceRoutes from './routes/fuelPrices.js';
import sourceRoutes from './routes/sources.js';
import researchRoutes from './routes/research.js';
import complaintRoutes from './routes/complaints.js';
import notificationRoutes from './routes/notifications.js';
import auditLogRoutes from './routes/auditLogs.js';
import locationRoutes from './routes/locations.js';
import tripRoutes from './routes/trips.js';
import vehicleRoutes from './routes/vehicles.js';
import driverRoutes from './routes/drivers.js';
import cooperativeRoutes from './routes/cooperatives.js';
import memberRoutes from './routes/members.js';
import proposalRoutes from './routes/proposals.js';
import reportRoutes from './routes/reports.js';
import savedRouteRoutes from './routes/savedRoutes.js';
import analyticsRoutes from './routes/analytics.js';
import aiRoutes from './routes/ai.js';

const app = express();

app.use(helmet());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

const allowed = env.allowedOrigins.length ? env.allowedOrigins : [env.frontendUrl];
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowed.includes(origin)) return cb(null, true);
    return cb(new Error('CORS not allowed'));
  },
  credentials: true,
}));

const limiter = rateLimit({ windowMs: env.rateLimit.windowMs, max: env.rateLimit.max });
app.use('/api', limiter);

app.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

const prefix = env.apiPrefix;
app.use(`${prefix}/auth`, authRoutes);
app.use(`${prefix}/users`, userRoutes);
app.use(`${prefix}/routes`, routeRoutes);
app.use(`${prefix}/fares`, fareRoutes);
app.use(`${prefix}/transport-updates`, transportUpdateRoutes);
app.use(`${prefix}/fuel-prices`, fuelPriceRoutes);
app.use(`${prefix}/sources`, sourceRoutes);
app.use(`${prefix}/research`, researchRoutes);
app.use(`${prefix}/complaints`, complaintRoutes);
app.use(`${prefix}/notifications`, notificationRoutes);
app.use(`${prefix}/audit-logs`, auditLogRoutes);
app.use(`${prefix}/locations`, locationRoutes);
app.use(`${prefix}/trips`, tripRoutes);
app.use(`${prefix}/vehicles`, vehicleRoutes);
app.use(`${prefix}/drivers`, driverRoutes);
app.use(`${prefix}/cooperatives`, cooperativeRoutes);
app.use(`${prefix}/members`, memberRoutes);
app.use(`${prefix}/proposals`, proposalRoutes);
app.use(`${prefix}/reports`, reportRoutes);
app.use(`${prefix}/saved-routes`, savedRouteRoutes);
app.use(`${prefix}/analytics`, analyticsRoutes);
app.use(`${prefix}/ai`, aiRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;