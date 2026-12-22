import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';
import { listRows, getRow, updateRow } from '../repositories/generic.js';

export async function list(req, res, next) {
  try {
    const result = await listRows('fare_proposals', { filters: req.query, page: req.query.page, pageSize: req.query.pageSize, orderBy: 'created_at' });
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}

export async function get(req, res, next) {
  try {
    const row = await getRow('fare_proposals', req.params.id);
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
      `INSERT INTO fare_proposals (id, cooperative_id, route_id, route_name, transport_type, proposed_fare, current_fare, status, submitted_date, review_notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.cooperativeId || data.cooperative_id || 'coop1', data.routeId || data.route_id || null, data.routeName || data.route_name || '', data.transportType || data.transport_type || 'bus', data.proposedFare || data.proposed_fare || 0, data.currentFare || data.current_fare || 0, 'PENDING', data.submittedDate || data.submitted_date || new Date().toISOString().slice(0, 10), data.reviewNotes || data.review_notes || '', now, now]
    );
    const row = await getRow('fare_proposals', id);
    return created(res, row);
  } catch (e) { next(e); }
}

export async function review(req, res, next) {
  try {
    const status = req.body?.status || req.params.status;
    const notes = req.body?.notes || req.body?.reviewNotes || '';
    await query('UPDATE fare_proposals SET status = ?, review_notes = ?, reviewed_at = NOW(), updated_at = NOW() WHERE id = ?', [status, notes, req.params.id]);
    const row = await getRow('fare_proposals', req.params.id);
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function withdraw(req, res, next) {
  try {
    await query("UPDATE fare_proposals SET status = 'REJECTED', updated_at = NOW() WHERE id = ?", [req.params.id]);
    const row = await getRow('fare_proposals', req.params.id);
    return ok(res, row);
  } catch (e) { next(e); }
}