import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi, keysToSnake } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';
import { listRows, getRow, createRow, updateRow, deleteRow } from '../repositories/generic.js';
import { logAudit } from '../utils/audit.js';

export async function list(req, res, next) {
  try {
    const filters = { ...req.query };
    const publicRequest = !req.user;
    const extraWhere = publicRequest ? "status = 'PUBLISHED' AND verification_status = 'VERIFIED'" : '';
    const result = await listRows('fares', { filters, page: filters.page, pageSize: filters.pageSize, searchColumns: ['route_name', 'origin', 'destination'], orderBy: 'created_at', extraWhere });
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}

export async function get(req, res, next) {
  try {
    const row = await getRow('fares', req.params.id);
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    if (!req.user && (row.status !== 'PUBLISHED' || row.verificationStatus !== 'VERIFIED')) {
      return res.status(404).json({ success: false, error: 'Not found' });
    }
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function create(req, res, next) {
  try {
    const data = { ...req.body };
    if (!data.currency) data.currency = 'RWF';
    if (req.user && !data.createdBy) data.createdBy = req.user.id;
    const row = await createRow('fares', data);
    await logAudit({ userId: req.user?.id, userName: req.user?.name, action: 'CREATE_FARE', resourceType: 'fare', resourceId: row?.id, ip: req.ip });
    return res.status(201).json({ success: true, data: row });
  } catch (e) { next(e); }
}

export async function update(req, res, next) {
  try {
    const row = await updateRow('fares', req.params.id, req.body || {});
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function publish(req, res, next) {
  try {
    const row = await updateRow('fares', req.params.id, { status: 'PUBLISHED', verificationStatus: 'VERIFIED' });
    await logAudit({ userId: req.user?.id, userName: req.user?.name, action: 'PUBLISH_FARE', resourceType: 'fare', resourceId: req.params.id, ip: req.ip });
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function unpublish(req, res, next) {
  try {
    const row = await updateRow('fares', req.params.id, { status: 'VERIFIED' });
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function archive(req, res, next) {
  try {
    const row = await updateRow('fares', req.params.id, { status: 'ARCHIVED' });
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function remove(req, res, next) {
  try {
    await deleteRow('fares', req.params.id);
    return ok(res, { id: req.params.id, deleted: true });
  } catch (e) { next(e); }
}

export async function history(req, res, next) {
  try {
    const routeId = req.params.routeId || req.query.routeId;
    const publicRequest = !req.user;
    const visibilitySql = publicRequest
      ? " AND status = 'PUBLISHED' AND verification_status = 'VERIFIED'"
      : '';
    let rows;
    if (routeId) rows = await query(`SELECT * FROM fares WHERE route_id = ? AND deleted_at IS NULL${visibilitySql} ORDER BY effective_date ASC`, [routeId]);
    else rows = await query(`SELECT * FROM fares WHERE deleted_at IS NULL${visibilitySql} ORDER BY effective_date ASC`);
    const routeFares = rows.map(rowToApi);
    if (routeId) {
      const out = routeFares.map((fare, index) => {
        const previous = routeFares.slice(0, index).reverse().find((p) => p.transportType === fare.transportType);
        return {
          id: fare.id, route: fare.routeName || fare.route, transportType: fare.transportType,
          oldFare: previous?.fare ?? fare.fare, newFare: fare.fare, changedBy: fare.updatedBy || fare.source || 'System',
          changedAt: fare.effectiveDate || fare.updatedAt || fare.createdAt, reason: fare.notes || 'Fare record published', status: fare.status,
        };
      }).reverse();
      return ok(res, out);
    }
    // all history grouped
    const groups = {};
    routeFares.forEach((fare) => {
      const key = `${fare.routeId || fare.routeName}::${fare.transportType}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(fare);
    });
    const out = Object.values(groups).flatMap((group) =>
      [...group].sort((a, b) => (a.effectiveDate || '').localeCompare(b.effectiveDate || '')).map((fare, index, sorted) => {
        const previous = sorted[index - 1];
        return {
          id: fare.id, route: fare.routeName, routeName: fare.routeName, transportType: fare.transportType,
          oldFare: previous?.fare ?? fare.fare, newFare: fare.fare, previous: previous?.fare ?? fare.fare, updated: fare.fare,
          changedBy: fare.updatedBy || fare.source || 'System', changedAt: fare.effectiveDate || fare.updatedAt || fare.createdAt || '',
          reason: fare.notes || 'Fare record published', status: fare.status,
        };
      })
    ).sort((a, b) => (b.changedAt || '').localeCompare(a.changedAt || ''));
    return ok(res, out);
  } catch (e) { next(e); }
}

export async function search(req, res, next) {
  try {
    const q = req.query.q || req.query.query || req.body?.query;
    if (typeof q === 'string' && q.trim()) {
      const visibilitySql = req.user
        ? 'SELECT * FROM fares WHERE deleted_at IS NULL'
        : "SELECT * FROM fares WHERE deleted_at IS NULL AND status = 'PUBLISHED' AND verification_status = 'VERIFIED'";
      const rows = await query(visibilitySql);
      const fares = rows.map(rowToApi);
      const filtered = fares.filter((f) =>
        (f.routeName && String(f.routeName).toLowerCase().includes(q.toLowerCase())) ||
        (f.origin && String(f.origin).toLowerCase().includes(q.toLowerCase())) ||
        (f.destination && String(f.destination).toLowerCase().includes(q.toLowerCase())) ||
        (f.transportType && String(f.transportType).toLowerCase().includes(q.toLowerCase()))
      );
      return ok(res, filtered);
    }
    // findFareResult style: origin/destination
    const { origin, destination, transportType } = req.query.origin ? req.query : (req.body || {});
    if (origin && destination) {
      const visibilitySql = req.user
        ? 'SELECT * FROM fares WHERE deleted_at IS NULL'
        : "SELECT * FROM fares WHERE deleted_at IS NULL AND status = 'PUBLISHED' AND verification_status = 'VERIFIED'";
      const rows = await query(visibilitySql);
      const routes = await query('SELECT * FROM routes WHERE deleted_at IS NULL');
      const fares = rows.map(rowToApi);
      const routesApi = routes.map(rowToApi);
      // Build result similar to searchService buildFareResult? That logic is frontend. Just return matching fares.
      const matched = fares.filter((f) => {
        const oMatch = String(f.origin || '').toLowerCase() === String(origin).toLowerCase() ||
          String(f.routeName || '').toLowerCase().includes(String(origin).toLowerCase());
        const dMatch = String(f.destination || '').toLowerCase() === String(destination).toLowerCase() ||
          String(f.routeName || '').toLowerCase().includes(String(destination).toLowerCase());
        return oMatch && dMatch;
      });
      return ok(res, { ok: true, origin, destination, fares: matched });
    }
    return ok(res, []);
  } catch (e) { next(e); }
}

export async function findFareResult(req, res, next) {
  try {
    const { origin, destination, transportType } = req.query.origin ? req.query : (req.body || {});
    const rows = await query("SELECT * FROM fares WHERE deleted_at IS NULL AND status = 'PUBLISHED' AND verification_status = 'VERIFIED'");
    const routes = await query('SELECT * FROM routes WHERE deleted_at IS NULL');
    const fares = rows.map(rowToApi);
    const routesApi = routes.map(rowToApi);
    const matched = fares.filter((f) => {
      const oMatch = String(f.origin || '').toLowerCase() === String(origin || '').toLowerCase();
      const dMatch = String(f.destination || '').toLowerCase() === String(destination || '').toLowerCase();
      return oMatch && dMatch;
    });
    return ok(res, { ok: true, origin, destination, fares: matched, routes: routesApi });
  } catch (e) { next(e); }
}

export async function searchSuggestions(req, res, next) {
  try {
    const q = (req.query.q || req.query.query || '').toLowerCase();
    const rows = await query("SELECT * FROM routes WHERE deleted_at IS NULL AND status = 'ACTIVE' LIMIT 100");
    const routes = rows.map(rowToApi);
    const suggestions = routes
      .filter((r) => (r.name && r.name.toLowerCase().includes(q)) || (r.origin && r.origin.toLowerCase().includes(q)) || (r.destination && r.destination.toLowerCase().includes(q)))
      .slice(0, Number(req.query.limit) || 6)
      .map((r) => ({ id: `route-${r.id}`, kind: 'route', label: `${r.origin} → ${r.destination}`, sublabel: 'Route' }));
    return ok(res, suggestions);
  } catch (e) { next(e); }
}

export async function popularRoutes(req, res, next) {
  try {
    const rows = await query("SELECT * FROM routes WHERE deleted_at IS NULL AND status = 'ACTIVE' LIMIT 20");
    const routes = rows.map(rowToApi);
    return ok(res, routes.map((r) => ({ from: r.origin, to: r.destination, fromId: r.id, toId: r.id, distanceKm: r.distance, fare: null, isOfficial: false })));
  } catch (e) { next(e); }
}

export async function recentFares(req, res, next) {
  try {
    const limit = Number(req.query.limit || req.params.limit || 5);
    const visibilitySql = req.user
      ? 'SELECT * FROM fares WHERE deleted_at IS NULL'
      : "SELECT * FROM fares WHERE deleted_at IS NULL AND status = 'PUBLISHED' AND verification_status = 'VERIFIED'";
    const rows = await query(`${visibilitySql} ORDER BY created_at DESC LIMIT ?`, [limit]);
    return ok(res, rows.map(rowToApi));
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