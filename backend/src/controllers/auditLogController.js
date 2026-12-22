import { query } from '../config/db.js';
import { ok } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';

export async function list(req, res, next) {
  try {
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 20;
    const offset = (page - 1) * pageSize;
    const rows = await query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ? OFFSET ?', [pageSize, offset]);
    const count = await query('SELECT COUNT(*) AS c FROM audit_logs');
    return res.json({ success: true, data: rows.map(rowToApi), total: Number(count[0].c), page, pageSize, totalPages: Math.max(1, Math.ceil(Number(count[0].c) / pageSize)) });
  } catch (e) { next(e); }
}
export async function get(req, res, next) {
  try {
    const rows = await query('SELECT * FROM audit_logs WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, error: 'Not found' });
    return ok(res, rowToApi(rows[0]));
  } catch (e) { next(e); }
}