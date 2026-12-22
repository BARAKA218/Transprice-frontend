import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';
import { listRows, getRow, updateRow, deleteRow } from '../repositories/generic.js';

export async function list(req, res, next) {
  try {
    const filters = { ...req.query };
    const result = await listRows('complaints', { filters, page: filters.page, pageSize: filters.pageSize, searchColumns: ['subject', 'description', 'reporter_name'], orderBy: 'created_at' });
    // filter by userId
    if (filters.userId) {
      result.data = result.data.filter((c) => !c.userId || c.userId === filters.userId);
    }
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}
export async function get(req, res, next) {
  try {
    const row = await getRow('complaints', req.params.id);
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
      `INSERT INTO complaints (id, user_id, reporter_name, category, subject, description, route, district, status, priority, response, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?, ?, ?)`,
      [id, data.userId || data.user_id || req.user?.id || null, data.reporterName || data.reporter_name || req.user?.name || 'Passenger', data.category || 'OTHER', data.subject || '', data.description || '', data.route || '', data.district || '', data.priority || 'NORMAL', data.response || '', now, now]
    );
    const row = await getRow('complaints', id);
    return res.status(201).json({ success: true, data: row });
  } catch (e) { next(e); }
}
export async function update(req, res, next) {
  try {
    const row = await updateRow('complaints', req.params.id, req.body || {});
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    return ok(res, row);
  } catch (e) { next(e); }
}
export async function respond(req, res, next) {
  try {
    const response = req.body?.response || req.body;
    await query('UPDATE complaints SET response = ?, status = ?, responded_at = NOW(), responded_by = ?, updated_at = NOW() WHERE id = ?', [typeof response === 'string' ? response : (response.response || ''), 'IN_PROGRESS', req.user?.id || 'admin', req.params.id]);
    const row = await getRow('complaints', req.params.id);
    return ok(res, row);
  } catch (e) { next(e); }
}
export async function remove(req, res, next) {
  try {
    await deleteRow('complaints', req.params.id, true);
    return ok(res, { id: req.params.id, deleted: true });
  } catch (e) { next(e); }
}