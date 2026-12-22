import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { hashPassword } from '../utils/auth.js';
import { generateId } from '../utils/id.js';
import { listRows, getRow, updateRow, deleteRow } from '../repositories/generic.js';

function strip(u) { if (u) delete u.passwordHash; return u; }

export async function list(req, res, next) {
  try {
    const result = await listRows('users', { filters: req.query, page: req.query.page, pageSize: req.query.pageSize, searchColumns: ['name', 'email'], orderBy: 'created_at' });
    result.data = result.data.map(strip);
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}

export async function get(req, res, next) {
  try {
    const row = await getRow('users', req.params.id);
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    return ok(res, strip(row));
  } catch (e) { next(e); }
}

export async function create(req, res, next) {
  try {
    const data = { ...req.body };
    if (data.password) {
      data.passwordHash = await hashPassword(data.password);
      delete data.password;
    }
    if (!data.role) data.role = 'PASSENGER';
    const row = await (async () => {
      const id = generateId();
      const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
      await query(
        `INSERT INTO users (id, email, password_hash, name, role, phone, district, sector, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [id, data.email, data.passwordHash, data.name || '', data.role, data.phone || '', data.district || '', data.sector || '', now, now]
      );
      return getRow('users', id);
    })();
    return res.status(201).json({ success: true, data: strip(row) });
  } catch (e) { next(e); }
}

export async function update(req, res, next) {
  try {
    const data = { ...req.body };
    if (data.password) {
      data.passwordHash = await hashPassword(data.password);
      delete data.password;
    }
    const row = await updateRow('users', req.params.id, data);
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    return ok(res, strip(row));
  } catch (e) { next(e); }
}

export async function remove(req, res, next) {
  try {
    await deleteRow('users', req.params.id);
    return ok(res, { id: req.params.id, deleted: true });
  } catch (e) { next(e); }
}

export async function stats(req, res, next) {
  try {
    const rows = await query('SELECT role FROM users WHERE deleted_at IS NULL');
    const byRole = {};
    rows.forEach((u) => { byRole[u.role] = (byRole[u.role] || 0) + 1; });
    return ok(res, { total: rows.length, byRole });
  } catch (e) { next(e); }
}

export async function currentDriver(req, res, next) {
  // delegate to driverController
  const dc = await import('./driverController.js');
  return dc.currentDriver(req, res, next);
}