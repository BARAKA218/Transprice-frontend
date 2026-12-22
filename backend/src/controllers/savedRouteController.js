import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';

export async function list(req, res, next) {
  try {
    const userId = req.user?.id || req.query.userId;
    let rows;
    if (userId) rows = await query('SELECT * FROM saved_routes WHERE user_id = ?', [userId]);
    else rows = await query('SELECT * FROM saved_routes');
    return ok(res, rows.map(rowToApi));
  } catch (e) { next(e); }
}
export async function create(req, res, next) {
  try {
    const data = req.body || {};
    const id = generateId();
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    await query('INSERT INTO saved_routes (id, user_id, route_id, created_at) VALUES (?, ?, ?, ?)', [id, data.userId || data.user_id || req.user?.id, data.routeId || data.route_id, now]);
    const rows = await query('SELECT * FROM saved_routes WHERE id = ?', [id]);
    return created(res, rows.length ? rowToApi(rows[0]) : { id });
  } catch (e) { next(e); }
}
export async function remove(req, res, next) {
  try {
    await query('DELETE FROM saved_routes WHERE id = ?', [req.params.id]);
    return ok(res, { id: req.params.id, deleted: true });
  } catch (e) { next(e); }
}