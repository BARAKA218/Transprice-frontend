import 'dotenv/config';
import { validateEnv } from './config/env.js';
import { getPool, closePool } from './config/db.js';
import app from './app.js';

validateEnv();

const port = (await import('./config/env.js')).env.port;

const server = app.listen(port, () => {
  console.log(`TransPrice backend listening on port ${port}`);
});

// Ensure DB pool is created
try { getPool(); } catch (e) { console.error('DB pool error', e.message); }

process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down');
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down');
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
});