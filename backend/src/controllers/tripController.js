import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';
import { listRows, getRow, updateRow } from '../repositories/generic.js';

export async function list(req, res, next) {
  try {
    const filters = { ...req.query };
    const result = await listRows('trips', { filters, page: filters.page, pageSize: filters.pageSize, orderBy: 'created_at' });
    if (filters.userId) {
      result.data = result.data.filter((t) => !t.userId || t.userId === filters.userId);
    }
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}

export async function get(req, res, next) {
  try {
    const row = await getRow('trips', req.params.id);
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
      `INSERT INTO trips (id, user_id, driver_id, route, route_name, origin, destination, status, passengers, fare, earnings, date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.userId || req.user?.id || null, data.driverId || null, data.route || data.routeName || '', data.routeName || data.route || '', data.origin || '', data.destination || '', data.status || 'ONGOING', data.passengers || 0, data.fare || 0, data.earnings || 0, data.date || new Date().toISOString(), now, now]
    );
    const row = await getRow('trips', id);
    return created(res, row);
  } catch (e) { next(e); }
}

export async function startTrip(req, res, next) {
  try {
    const data = req.body || {};
    const id = generateId();
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    await query(
      `INSERT INTO trips (id, user_id, driver_id, route, route_name, origin, destination, status, passengers, fare, earnings, date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'ONGOING', ?, ?, ?, ?, ?, ?)`,
      [id, data.userId || req.user?.id || null, data.driverId || null, data.route || data.routeName || '', data.routeName || data.route || '', data.origin || '', data.destination || '', data.passengers || 0, data.fare || 0, data.earnings || 0, new Date().toISOString(), now, now]
    );
    const row = await getRow('trips', id);
    return created(res, row);
  } catch (e) { next(e); }
}

export async function completeTrip(req, res, next) {
  try {
    const data = req.body || {};
    const sets = ['status = ?'];
    const vals = ['COMPLETED'];
    if (data.fare !== undefined) { sets.push('fare = ?'); vals.push(data.fare); }
    if (data.earnings !== undefined) { sets.push('earnings = ?'); vals.push(data.earnings); }
    if (data.passengers !== undefined) { sets.push('passengers = ?'); vals.push(data.passengers); }
    vals.push(req.params.id);
    await query(`UPDATE trips SET ${sets.join(', ')}, updated_at = NOW() WHERE id = ?`, vals);
    const row = await getRow('trips', req.params.id);
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function cancelTrip(req, res, next) {
  try {
    const reason = req.body?.reason || req.body?.cancelReason || '';
    await query("UPDATE trips SET status = 'CANCELLED', cancel_reason = ?, updated_at = NOW() WHERE id = ?", [reason, req.params.id]);
    const row = await getRow('trips', req.params.id);
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function activeTrip(req, res, next) {
  try {
    const rows = await query("SELECT * FROM trips WHERE status = 'ONGOING' ORDER BY created_at DESC LIMIT 1");
    return ok(res, rows.length ? rowToApi(rows[0]) : null);
  } catch (e) { next(e); }
}

export async function tripStats(req, res, next) {
  try {
    const userId = req.query.userId || req.params.userId;
    let rows;
    if (userId) rows = await query('SELECT * FROM trips WHERE user_id = ?', [userId]);
    else rows = await query('SELECT * FROM trips');
    const completed = rows.filter((t) => t.status === 'COMPLETED');
    return ok(res, {
      totalTrips: rows.length,
      completedTrips: completed.length,
      cancelledTrips: rows.filter((t) => t.status === 'CANCELLED').length,
      totalSpent: completed.reduce((sum, t) => sum + Number(t.fare || 0), 0),
    });
  } catch (e) { next(e); }
}

export async function update(req, res, next) {
  try {
    const row = await updateRow('trips', req.params.id, req.body || {});
    return ok(res, row);
  } catch (e) { next(e); }
}