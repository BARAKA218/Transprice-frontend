import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';
import { listRows, getRow, updateRow, deleteRow } from '../repositories/generic.js';

export async function list(req, res, next) {
  try {
    const extraWhere = req.user ? '' : "status = 'PUBLISHED'";
    const result = await listRows('transport_updates', { filters: req.query, page: req.query.page, pageSize: req.query.pageSize, searchColumns: ['title', 'description'], orderBy: 'created_at', extraWhere });
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}
export async function get(req, res, next) {
  try {
    const row = await getRow('transport_updates', req.params.id);
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    if (!req.user && row.status !== 'PUBLISHED') {
      return res.status(404).json({ success: false, error: 'Not found' });
    }
    return ok(res, row);
  } catch (e) { next(e); }
}
export async function create(req, res, next) {
  try {
    const data = req.body || {};
    const id = generateId();
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    await query(
      `INSERT INTO transport_updates (id, title, category, description, source, source_url, publication_date, effective_date, expiry_date, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.title || '', data.category || 'ANNOUNCEMENT', data.description || '', data.source || '', data.sourceUrl || data.source_url || '', data.publicationDate || data.publication_date || null, data.effectiveDate || data.effective_date || null, data.expiryDate || data.expiry_date || null, data.status || 'DRAFT', now, now]
    );
    const row = await getRow('transport_updates', id);
    return res.status(201).json({ success: true, data: row });
  } catch (e) { next(e); }
}
export async function update(req, res, next) {
  try {
    const row = await updateRow('transport_updates', req.params.id, req.body || {});
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    return ok(res, row);
  } catch (e) { next(e); }
}
export async function publish(req, res, next) {
  try {
    const row = await updateRow('transport_updates', req.params.id, { status: 'PUBLISHED' });
    return ok(res, row);
  } catch (e) { next(e); }
}
export async function unpublish(req, res, next) {
  try {
    const row = await updateRow('transport_updates', req.params.id, { status: 'DRAFT' });
    return ok(res, row);
  } catch (e) { next(e); }
}
export async function remove(req, res, next) {
  try {
    await deleteRow('transport_updates', req.params.id, true);
    return ok(res, { id: req.params.id, deleted: true });
  } catch (e) { next(e); }
}