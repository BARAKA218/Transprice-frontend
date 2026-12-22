import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';
import { listRows, getRow, updateRow } from '../repositories/generic.js';

export async function list(req, res, next) {
  try {
    const result = await listRows('cooperative_members', { filters: req.query, page: req.query.page, pageSize: req.query.pageSize, orderBy: 'created_at' });
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}

export async function get(req, res, next) {
  try {
    const row = await getRow('cooperative_members', req.params.id);
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function create(req, res, next) {
  try {
    const data = req.body || {};
    const id = generateId();
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    await query(
      `INSERT INTO cooperative_members (id, cooperative_id, user_id, name, phone, status, join_date, trips, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.cooperativeId || data.cooperative_id || 'coop1', data.userId || data.user_id || null, data.name || '', data.phone || '', data.status || 'PENDING_VERIFICATION', data.joinDate || data.join_date || new Date().toISOString().slice(0, 10), data.trips || 0, now, now]
    );
    const row = await getRow('cooperative_members', id);
    return created(res, row);
  } catch (e) { next(e); }
}

export async function update(req, res, next) {
  try {
    const row = await updateRow('cooperative_members', req.params.id, req.body || {});
    if (!row) return res.status(404).json({ success: false, error: 'Member not found' });
    return ok(res, row);
  } catch (e) { next(e); }
}