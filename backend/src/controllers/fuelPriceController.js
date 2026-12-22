import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';
import { listRows, getRow, updateRow, deleteRow } from '../repositories/generic.js';

export async function list(req, res, next) {
  try {
    const extraWhere = req.user ? '' : "status = 'ACTIVE'";
    const result = await listRows('fuel_prices', { filters: req.query, page: req.query.page, pageSize: req.query.pageSize, orderBy: 'created_at', extraWhere });
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}
export async function get(req, res, next) {
  try {
    const row = await getRow('fuel_prices', req.params.id);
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
      `INSERT INTO fuel_prices (id, fuel_type, price, currency, effective_date, source, source_url, status, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.fuelType || data.fuel_type || 'Petrol', data.price || 0, data.currency || 'RWF', data.effectiveDate || data.effective_date || null, data.source || '', data.sourceUrl || data.source_url || '', data.status || 'ACTIVE', data.notes || '', now, now]
    );
    const row = await getRow('fuel_prices', id);
    return res.status(201).json({ success: true, data: row });
  } catch (e) { next(e); }
}
export async function update(req, res, next) {
  try {
    const row = await updateRow('fuel_prices', req.params.id, req.body || {});
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    return ok(res, row);
  } catch (e) { next(e); }
}
export async function remove(req, res, next) {
  try {
    await deleteRow('fuel_prices', req.params.id, true);
    return ok(res, { id: req.params.id, deleted: true });
  } catch (e) { next(e); }
}
export async function current(req, res, next) {
  try {
    const rows = await query("SELECT * FROM fuel_prices WHERE status = 'ACTIVE'");
    return ok(res, rows.map(rowToApi));
  } catch (e) { next(e); }
}