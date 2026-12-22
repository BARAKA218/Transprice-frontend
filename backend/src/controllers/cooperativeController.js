import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';
import { listRows, getRow, updateRow } from '../repositories/generic.js';

export async function list(req, res, next) {
  try {
    const extraWhere = req.user ? '' : "status = 'ACTIVE'";
    const result = await listRows('cooperatives', { filters: req.query, page: req.query.page, pageSize: req.query.pageSize, orderBy: 'created_at', extraWhere });
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}

export async function get(req, res, next) {
  try {
    const row = await getRow('cooperatives', req.params.id);
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    if (!req.user && row.status !== 'ACTIVE') {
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
      `INSERT INTO cooperatives (id, name, registration_number, district, sector, contact_person, phone, email, status, members, drivers, routes, active_tariffs, join_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.name || '', data.registrationNumber || data.registration_number || '', data.district || '', data.sector || '', data.contactPerson || data.contact_person || '', data.phone || '', data.email || '', data.status || 'PENDING_REVIEW', data.members || 0, data.drivers || 0, data.routes || 0, data.activeTariffs || data.active_tariffs || 0, data.joinDate || data.join_date || new Date().toISOString().slice(0, 10), now, now]
    );
    const row = await getRow('cooperatives', id);
    return created(res, row);
  } catch (e) { next(e); }
}

export async function update(req, res, next) {
  try {
    const row = await updateRow('cooperatives', req.params.id, req.body || {});
    if (!row) return res.status(404).json({ success: false, error: 'Cooperative not found' });
    return ok(res, row);
  } catch (e) { next(e); }
}