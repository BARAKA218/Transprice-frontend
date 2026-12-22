import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';
import { listRows, getRow, updateRow } from '../repositories/generic.js';

export async function list(req, res, next) {
  try {
    const result = await listRows('research_items', { filters: req.query, page: req.query.page, pageSize: req.query.pageSize, searchColumns: ['title', 'description', 'route_name'], orderBy: 'created_at' });
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}
export async function get(req, res, next) {
  try {
    const row = await getRow('research_items', req.params.id);
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    return ok(res, row);
  } catch (e) { next(e); }
}
export async function verify(req, res, next) {
  try {
    const data = req.body || {};
    await query('UPDATE research_items SET status = ?, admin_notes = ? WHERE id = ?', ['PENDING_VERIFICATION', data.adminNotes || data.admin_notes || null, req.params.id]);
    const row = await getRow('research_items', req.params.id);
    return ok(res, row);
  } catch (e) { next(e); }
}
export async function reject(req, res, next) {
  try {
    const data = req.body || {};
    await query('UPDATE research_items SET status = ?, admin_notes = ?, verified_by = ?, verified_at = NOW() WHERE id = ?', ['REJECTED', data.adminNotes || data.admin_notes || 'Rejected by admin', data.verifiedBy || data.verified_by || 'admin', req.params.id]);
    const row = await getRow('research_items', req.params.id);
    return ok(res, row);
  } catch (e) { next(e); }
}
export async function approve(req, res, next) {
  try {
    await query('UPDATE research_items SET status = ?, verified_at = NOW() WHERE id = ?', ['APPROVED', req.params.id]);
    const row = await getRow('research_items', req.params.id);
    return ok(res, row);
  } catch (e) { next(e); }
}
export async function publish(req, res, next) {
  try {
    await query('UPDATE research_items SET status = ?, published_at = NOW() WHERE id = ?', ['PUBLISHED', req.params.id]);
    const row = await getRow('research_items', req.params.id);
    return ok(res, row);
  } catch (e) { next(e); }
}
export async function importDiscovery(req, res, next) {
  try {
    const item = await getRow('research_items', req.params.id);
    if (!item) return res.status(404).json({ success: false, error: 'Not found' });
    if (item.type === 'fare' && item.routeName && item.newFare) {
      const id = generateId();
      const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
      await query(
        `INSERT INTO fares (id, route_id, route_name, origin, destination, transport_type, fare, currency, district, sector, effective_date, source, source_date, verification_status, status, notes, created_by, updated_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'RWF', ?, ?, ?, ?, ?, 'VERIFIED', 'PUBLISHED', ?, ?, ?, ?, ?)`,
        [id, '', item.routeName, (item.routeName.split('→')[0] || '').trim(), (item.routeName.split('→')[1] || '').trim(), item.transportType || 'bus', item.newFare, item.district || '', item.sector || '', new Date().toISOString().slice(0, 10), item.sourceName || item.source_name || '', item.discoveryDate || item.discovery_date || null, `Imported from research item ${item.id}`, req.user?.id || 'system', req.user?.id || 'system', now, now]
      );
      const fare = await getRow('fares', id);
      return ok(res, { success: true, fare });
    }
    return ok(res, { success: false, error: 'Unable to auto-import this discovery' });
  } catch (e) { next(e); }
}
export async function update(req, res, next) {
  try {
    const data = req.body || {};
    const row = await updateRow('research_items', req.params.id, data);
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    if (row.status === 'APPROVED' && !row.verifiedAt) {
      await query('UPDATE research_items SET verified_at = NOW() WHERE id = ?', [req.params.id]);
    }
    const updated = await getRow('research_items', req.params.id);
    return ok(res, updated);
  } catch (e) { next(e); }
}