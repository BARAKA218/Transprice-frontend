import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';
import { listRows, getRow, updateRow, deleteRow } from '../repositories/generic.js';

export async function list(req, res, next) {
  try {
    const result = await listRows('data_sources', { filters: req.query, page: req.query.page, pageSize: req.query.pageSize, searchColumns: ['name'], orderBy: 'created_at' });
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}
export async function get(req, res, next) {
  try {
    const row = await getRow('data_sources', req.params.id);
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
      `INSERT INTO data_sources (id, name, type, url, reliability_level, status, last_checked, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.name || '', data.type || '', data.url || data.sourceUrl || '', data.reliabilityLevel || data.reliability_level || 'MEDIUM', data.status || 'PENDING_REVIEW', data.lastChecked || data.last_checked || null, now, now]
    );
    const row = await getRow('data_sources', id);
    return res.status(201).json({ success: true, data: row });
  } catch (e) { next(e); }
}
export async function update(req, res, next) {
  try {
    const row = await updateRow('data_sources', req.params.id, req.body || {});
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    return ok(res, row);
  } catch (e) { next(e); }
}
export async function remove(req, res, next) {
  try {
    await deleteRow('data_sources', req.params.id, true);
    return ok(res, { id: req.params.id, deleted: true });
  } catch (e) { next(e); }
}
export async function health(req, res, next) {
  try {
    const source = await getRow('data_sources', req.params.id);
    if (!source) return res.status(404).json({ success: false, error: 'Not found' });
    const items = await query('SELECT status FROM research_items WHERE source_id = ?', [req.params.id]);
    return ok(res, {
      sourceId: req.params.id,
      totalDiscoveries: items.length,
      verified: items.filter((r) => r.status === 'PUBLISHED' || r.status === 'APPROVED').length,
      rejected: items.filter((r) => r.status === 'REJECTED').length,
      pending: items.filter((r) => r.status === 'NEW' || r.status === 'PENDING_VERIFICATION').length,
      lastChecked: source.lastChecked || source.last_checked,
      reliabilityLevel: source.reliabilityLevel || source.reliability_level,
    });
  } catch (e) { next(e); }
}