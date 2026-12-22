import bcrypt from 'bcryptjs';
import { query } from '../config/db.js';
import { hashPassword, verifyPassword, signAccessToken, signRefreshToken, verifyToken } from '../utils/auth.js';
import { AppError } from '../utils/response.js';
import { ok, created, fail } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { logAudit } from '../utils/audit.js';
import { generateId } from '../utils/id.js';
import { validateEnv } from '../config/env.js';

const PUBLIC_ROLES = ['PASSENGER', 'DRIVER', 'COOPERATIVE_ADMIN'];

export async function register(req, res, next) {
  try {
    const { name, email, password, role, phone, district, sector } = req.body;
    if (!PUBLIC_ROLES.includes(role)) throw new AppError(403, 'Cannot register as this role');
    const existing = await query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) throw new AppError(409, 'Email already registered');
    const id = generateId();
    const passwordHash = await hashPassword(password);
    await query(
      `INSERT INTO users (id, email, password_hash, name, role, phone, district, sector, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, NOW(), NOW())`,
      [id, email, passwordHash, name, role, phone || '', district || '', sector || '']
    );
    const rows = await query('SELECT * FROM users WHERE id = ?', [id]);
    const user = rowToApi(rows[0]);
    delete user.passwordHash;
    const token = signAccessToken({ sub: id, role });
    const refreshToken = signRefreshToken({ sub: id, role, type: 'refresh' });
    await logAudit({ userId: id, userName: name, action: 'REGISTER', resourceType: 'user', resourceId: id, ip: req.ip });
    return created(res, { user, token, refreshToken });
  } catch (e) { next(e); }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const rows = await query('SELECT * FROM users WHERE email = ? AND deleted_at IS NULL', [email]);
    if (!rows.length) throw new AppError(401, 'Invalid credentials');
    const userRow = rows[0];
    if (!userRow.is_active) throw new AppError(403, 'Account is suspended');
    const valid = await verifyPassword(password, userRow.password_hash);
    if (!valid) throw new AppError(401, 'Invalid credentials');
    await query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [userRow.id]);
    const user = rowToApi(userRow);
    delete user.passwordHash;
    const token = signAccessToken({ sub: userRow.id, role: userRow.role });
    const refreshToken = signRefreshToken({ sub: userRow.id, role: userRow.role, type: 'refresh' });
    await logAudit({ userId: userRow.id, userName: userRow.name, action: 'LOGIN', resourceType: 'user', resourceId: userRow.id, ip: req.ip });
    return ok(res, { user, token, refreshToken });
  } catch (e) { next(e); }
}

export async function me(req, res, next) {
  try {
    const rows = await query('SELECT * FROM users WHERE id = ? AND deleted_at IS NULL', [req.user.id]);
    if (!rows.length) throw new AppError(404, 'User not found');
    const user = rowToApi(rows[0]);
    delete user.passwordHash;
    return ok(res, user);
  } catch (e) { next(e); }
}

export async function updateProfile(req, res, next) {
  try {
    const data = req.body;
    const sets = [];
    const vals = [];
    const allowed = ['name', 'phone', 'district', 'sector', 'avatar'];
    for (const f of allowed) {
      if (data[f] !== undefined) {
        sets.push(`${f} = ?`);
        vals.push(data[f]);
      }
    }
    if (sets.length) {
      vals.push(req.user.id);
      await query(`UPDATE users SET ${sets.join(', ')}, updated_at = NOW() WHERE id = ?`, vals);
    }
    const rows = await query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    const user = rowToApi(rows[0]);
    delete user.passwordHash;
    return ok(res, user);
  } catch (e) { next(e); }
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const rows = await query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length) throw new AppError(404, 'User not found');
    const valid = await verifyPassword(currentPassword, rows[0].password_hash);
    if (!valid) throw new AppError(400, 'Current password is incorrect');
    const hash = await hashPassword(newPassword);
    await query('UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?', [hash, req.user.id]);
    return ok(res, { success: true, message: 'Password updated' });
  } catch (e) { next(e); }
}

export async function forgotPassword(req, res, next) {
  try {
    // Always respond success to avoid enumeration
    const { email } = req.body;
    const rows = await query('SELECT id FROM users WHERE email = ?', [email]);
    if (rows.length) {
      const token = generateId('reset');
      const expires = new Date(Date.now() + 1000 * 60 * 30);
      await query('INSERT INTO password_reset_tokens (id, user_id, token, expires_at, used, created_at) VALUES (?, ?, ?, ?, 0, NOW())',
        [generateId(), rows[0].id, token, expires.toISOString().slice(0, 19).replace('T', ' ')]);
      // In production, email the token. For dev, log it.
      console.log(`[forgotPassword] reset token for ${email}: ${token}`);
    }
    return ok(res, { success: true, message: 'If the email exists, a reset link has been sent.' });
  } catch (e) { next(e); }
}

export async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body;
    const rows = await query('SELECT * FROM password_reset_tokens WHERE token = ? AND used = 0', [token]);
    if (!rows.length) throw new AppError(400, 'Invalid or expired token');
    const t = rows[0];
    if (new Date(t.expires_at) < new Date()) throw new AppError(400, 'Token expired');
    const hash = await hashPassword(password);
    await query('UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?', [hash, t.user_id]);
    await query('UPDATE password_reset_tokens SET used = 1 WHERE id = ?', [t.id]);
    return ok(res, { success: true, message: 'Password reset successfully' });
  } catch (e) { next(e); }
}

export async function logout(req, res, next) {
  try {
    await logAudit({ userId: req.user?.id, userName: req.user?.name, action: 'LOGOUT', resourceType: 'user', resourceId: req.user?.id, ip: req.ip });
    return ok(res, { success: true });
  } catch (e) { next(e); }
}