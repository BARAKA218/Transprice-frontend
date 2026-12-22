import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';
import { listRows, getRow, updateRow } from '../repositories/generic.js';

export async function list(req, res, next) {
  try {
    const result = await listRows('vehicles', { filters: req.query, page: req.query.page, pageSize: req.query.pageSize, orderBy: 'created_at' });
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}

export async function get(req, res, next) {
  try {
    const row = await getRow('vehicles', req.params.id);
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
      `INSERT INTO vehicles (id, plate_number, type, capacity, cooperative_id, driver_id, driver_name, status, registration_status, insurance_expiry, last_inspection, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.plateNumber || data.plate_number || '', data.type || '', data.capacity || 0, data.cooperativeId || data.cooperative_id || 'coop1', data.driverId || data.driver_id || null, data.driverName || data.driver_name || 'Unassigned', data.status || 'ACTIVE', data.registrationStatus || data.registration_status || 'PENDING_REVIEW', data.insuranceExpiry || data.insurance_expiry || '2026-12-31', data.lastInspection || data.last_inspection || null, now, now]
    );
    const row = await getRow('vehicles', id);
    return created(res, row);
  } catch (e) { next(e); }
}

export async function update(req, res, next) {
  try {
    const data = req.body || {};
    const row = await updateRow('vehicles', req.params.id, data);
    if (!row) return res.status(404).json({ success: false, error: 'Vehicle not found' });
    return ok(res, row);
  } catch (e) { next(e); }
}