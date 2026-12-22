import 'dotenv/config';
import readline from 'readline';
import bcrypt from 'bcryptjs';
import { getPool, closePool } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { generateId } from '../src/utils/id.js';

function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(q, (ans) => { rl.close(); resolve(ans); }));
}

async function run() {
  const pool = getPool();
  const email = await ask('Admin email: ');
  const name = await ask('Admin name: ');
  const password = await ask('Admin password (min 8 chars): ');
  if (!email || !password || password.length < 8) {
    console.error('Invalid input');
    process.exit(1);
  }
  const hash = await bcrypt.hash(password, env.bcryptRounds);
  const id = generateId('admin');
  await pool.execute(
    `INSERT INTO users (id, email, password_hash, name, role, is_active, created_at, updated_at)
     VALUES (?,?,?,?,1,NOW(),NOW())
     ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash), role='SUPER_ADMIN', is_active=1`,
    [id, email, hash, name || 'Super Admin', 'SUPER_ADMIN']
  );
  console.log(`Super admin ready: ${email}`);
  await closePool();
}

run().catch((e) => { console.error(e); process.exit(1); });