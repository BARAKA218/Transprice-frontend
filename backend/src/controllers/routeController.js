import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';
import { listRows, getRow, createRow, updateRow, deleteRow } from '../repositories/generic.js';
import { logAudit } from '../utils/audit.js';

async function attachStops(route) {
  if (!route) return route;
  const stops = await query('SELECT * FROM route_stops WHERE route_id = ? ORDER BY stop_order ASC', [route.id]);
  route.stops = stops.map((s) => ({ id: s.id, name: s.name, lat: s.lat, lng: s.lng, order: s.stop_order, notes: s.notes }));
  // coordinates shape
  if (route.originLat !== undefined) {
    route.coordinates = route.coordinates || { origin: { lat: route.originLat, lng: route.originLng }, destination: { lat: route.destLat, lng: route.destLng } };
  }
  return route;
}

export async function list(req, res, next) {
  try {
    const filters = { ...req.query };
    const publicRequest = !req.user;
    const extraWhere = publicRequest ? "status = 'ACTIVE'" : '';
    const result = await listRows('routes', { filters, page: filters.page, pageSize: filters.pageSize ?? 1000, searchColumns: ['name', 'origin', 'destination', 'origin_district', 'destination_district'], orderBy: 'created_at', extraWhere });
    // attach stops for each
    for (const r of result.data) await attachStops(r);
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}

export async function get(req, res, next) {
  try {
    const row = await getRow('routes', req.params.id);
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    if (!req.user && row.status !== 'ACTIVE') {
      return res.status(404).json({ success: false, error: 'Not found' });
    }
    await attachStops(row);
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function create(req, res, next) {
  try {
    const data = { ...req.body };
    // coords
    if (data.coordinates) {
      data.originLat = data.coordinates.origin?.lat;
      data.originLng = data.coordinates.origin?.lng;
      data.destLat = data.coordinates.destination?.lat;
      data.destLng = data.coordinates.destination?.lng;
    }
    const stops = data.stops;
    delete data.stops;
    delete data.coordinates;
    if (req.user && !data.createdBy) data.createdBy = req.user.id;
    if (!data.status) data.status = 'ACTIVE';
    const row = await createRow('routes', data);
    // stops
    if (Array.isArray(stops)) {
      for (let i = 0; i < stops.length; i++) {
        const s = stops[i];
        await query('INSERT INTO route_stops (id, route_id, stop_order, name, lat, lng, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [generateId(), row.id, i + 1, s.name || s.label || '', s.lat ?? s.latitude ?? null, s.lng ?? s.longitude ?? null, s.notes || null]);
      }
    }
    await attachStops(row);
    await logAudit({ userId: req.user?.id, userName: req.user?.name, action: 'CREATE_ROUTE', resourceType: 'route', resourceId: row.id, ip: req.ip });
    return res.status(201).json({ success: true, data: row });
  } catch (e) { next(e); }
}

export async function update(req, res, next) {
  try {
    const data = { ...req.body };
    if (data.coordinates) {
      data.originLat = data.coordinates.origin?.lat;
      data.originLng = data.coordinates.origin?.lng;
      data.destLat = data.coordinates.destination?.lat;
      data.destLng = data.coordinates.destination?.lng;
    }
    const stops = data.stops;
    delete data.stops;
    delete data.coordinates;
    const row = await updateRow('routes', req.params.id, data);
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    if (Array.isArray(stops)) {
      await query('DELETE FROM route_stops WHERE route_id = ?', [req.params.id]);
      for (let i = 0; i < stops.length; i++) {
        const s = stops[i];
        await query('INSERT INTO route_stops (id, route_id, stop_order, name, lat, lng, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [generateId(), req.params.id, i + 1, s.name || s.label || '', s.lat ?? s.latitude ?? null, s.lng ?? s.longitude ?? null, s.notes || null]);
      }
    }
    await attachStops(row);
    await logAudit({ userId: req.user?.id, userName: req.user?.name, action: 'UPDATE_ROUTE', resourceType: 'route', resourceId: req.params.id, ip: req.ip });
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function archive(req, res, next) {
  try {
    const row = await updateRow('routes', req.params.id, { status: 'ARCHIVED' });
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function remove(req, res, next) {
  try {
    await deleteRow('routes', req.params.id);
    await query('DELETE FROM route_stops WHERE route_id = ?', [req.params.id]);
    return ok(res, { id: req.params.id, deleted: true });
  } catch (e) { next(e); }
}

export async function search(req, res, next) {
  try {
    const q = req.query.q || req.query.query || '';
    const publicRequest = !req.user;
    const rows = await query(
      publicRequest
        ? "SELECT * FROM routes WHERE deleted_at IS NULL AND status = 'ACTIVE'"
        : 'SELECT * FROM routes WHERE deleted_at IS NULL'
    );
    const filtered = rows.map(rowToApi).filter((r) =>
      (r.name && String(r.name).toLowerCase().includes(q.toLowerCase())) ||
      (r.origin && String(r.origin).toLowerCase().includes(q.toLowerCase())) ||
      (r.destination && String(r.destination).toLowerCase().includes(q.toLowerCase())) ||
      (r.originDistrict && String(r.originDistrict).toLowerCase().includes(q.toLowerCase())) ||
      (r.destinationDistrict && String(r.destinationDistrict).toLowerCase().includes(q.toLowerCase()))
    );
    for (const r of filtered) await attachStops(r);
    return ok(res, filtered);
  } catch (e) { next(e); }
}

export async function routeFares(req, res, next) {
  try {
    const publicRequest = !req.user;
    const rows = await query(
      publicRequest
        ? "SELECT * FROM fares WHERE route_id = ? AND deleted_at IS NULL AND status = 'PUBLISHED' AND verification_status = 'VERIFIED'"
        : 'SELECT * FROM fares WHERE route_id = ? AND deleted_at IS NULL',
      [req.params.routeId]
    );
    return ok(res, rows.map(rowToApi));
  } catch (e) { next(e); }
}