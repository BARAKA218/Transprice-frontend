import { query } from '../config/db.js';
import { ok } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';

export async function dashboardStats(req, res, next) {
  try {
    const [[users]] = [await query('SELECT COUNT(*) AS c FROM users WHERE deleted_at IS NULL')];
    const [[routes]] = [await query('SELECT COUNT(*) AS c FROM routes WHERE deleted_at IS NULL')];
    const [[activeRoutes]] = [await query("SELECT COUNT(*) AS c FROM routes WHERE status='ACTIVE' AND deleted_at IS NULL")];
    const [[fares]] = [await query('SELECT COUNT(*) AS c FROM fares WHERE deleted_at IS NULL')];
    const [[publishedFares]] = [await query("SELECT COUNT(*) AS c FROM fares WHERE status='PUBLISHED' AND deleted_at IS NULL")];
    const [[complaints]] = [await query('SELECT COUNT(*) AS c FROM complaints')];
    const [[openComplaints]] = [await query("SELECT COUNT(*) AS c FROM complaints WHERE status IN ('OPEN','IN_PROGRESS')")];
    const [[research]] = [await query('SELECT COUNT(*) AS c FROM research_items')];
    const [[pendingResearch]] = [await query("SELECT COUNT(*) AS c FROM research_items WHERE status IN ('NEW','PENDING_VERIFICATION')")];
    const [[updates]] = [await query("SELECT COUNT(*) AS c FROM transport_updates WHERE status IN ('DRAFT','PENDING_REVIEW')")];
    const [[sources]] = [await query("SELECT COUNT(*) AS c FROM data_sources WHERE status='ACTIVE'")];
    const pf = await query("SELECT fare FROM fares WHERE status='PUBLISHED' AND deleted_at IS NULL");
    const avgFare = pf.length ? Math.round(pf.reduce((s, r) => s + Number(r.fare), 0) / pf.length) : 0;
    const fareByTransportType = {};
    const fareByDistrict = {};
    pf.forEach((r) => {}); // placeholder; need join
    const allPublished = await query("SELECT transport_type, district FROM fares WHERE status='PUBLISHED' AND deleted_at IS NULL");
    allPublished.forEach((r) => {
      fareByTransportType[r.transport_type] = (fareByTransportType[r.transport_type] || 0) + 1;
      if (r.district) fareByDistrict[r.district] = (fareByDistrict[r.district] || 0) + 1;
    });
    const stats = {
      totalFares: Number(fares.c),
      publishedFares: Number(publishedFares.c),
      activeFares: Number(publishedFares.c),
      totalRoutes: Number(routes.c),
      publishedRoutes: Number(activeRoutes.c),
      totalUsers: Number(users.c),
      totalComplaints: Number(complaints.c),
      openComplaints: Number(openComplaints.c),
      pendingResearch: Number(pendingResearch.c),
      researchDiscoveries: Number(research.c),
      pendingUpdates: Number(updates.c),
      activeSources: Number(sources.c),
      avgFareRwf: avgFare,
      fareByTransportType,
      fareByDistrict,
    };
    return ok(res, stats);
  } catch (e) { next(e); }
}

export async function fareTrends(req, res, next) {
  try {
    const rows = await query("SELECT effective_date, created_at, fare FROM fares WHERE deleted_at IS NULL");
    const months = {};
    rows.forEach((f) => {
      const d = new Date(f.effective_date || f.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!months[key]) months[key] = { count: 0, totalFare: 0 };
      months[key].count += 1;
      months[key].totalFare += Number(f.fare);
    });
    const data = Object.entries(months).map(([month, d]) => ({
      month, count: d.count, fares: d.count, avgFare: Math.round(d.totalFare / d.count),
    })).sort((a, b) => a.month.localeCompare(b.month));
    return ok(res, data);
  } catch (e) { next(e); }
}

export async function routeActivity(req, res, next) {
  try {
    const rows = await query("SELECT route_name FROM fares WHERE deleted_at IS NULL");
    const counts = {};
    rows.forEach((f) => { if (f.route_name) counts[f.route_name] = (counts[f.route_name] || 0) + 1; });
    const data = Object.entries(counts).map(([route, count]) => ({ route, count })).sort((a, b) => b.count - a.count);
    return ok(res, data);
  } catch (e) { next(e); }
}

export async function complaintStats(req, res, next) {
  try {
    const rows = await query('SELECT status, category FROM complaints');
    const byStatus = {}, byCategory = {};
    rows.forEach((c) => { byStatus[c.status] = (byStatus[c.status] || 0) + 1; byCategory[c.category] = (byCategory[c.category] || 0) + 1; });
    return ok(res, { byStatus, byCategory, total: rows.length });
  } catch (e) { next(e); }
}

export async function researchStats(req, res, next) {
  try {
    const rows = await query('SELECT status, type FROM research_items');
    const byStatus = {}, byType = {};
    rows.forEach((r) => { byStatus[r.status] = (byStatus[r.status] || 0) + 1; byType[r.type] = (byType[r.type] || 0) + 1; });
    return ok(res, { byStatus, byType, total: rows.length });
  } catch (e) { next(e); }
}

export async function sourceActivity(req, res, next) {
  try {
    const sources = await query('SELECT * FROM data_sources');
    const out = [];
    for (const s of sources) {
      const discoveries = await query('SELECT status FROM research_items WHERE source_id = ?', [s.id]);
      out.push({ sourceId: s.id, sourceName: s.name, totalDiscoveries: discoveries.length, reliability: s.reliability_level, status: s.status });
    }
    return ok(res, out);
  } catch (e) { next(e); }
}

export async function districtActivity(req, res, next) {
  try {
    const fares = await query("SELECT district FROM fares WHERE deleted_at IS NULL");
    const routes = await query("SELECT origin_district, destination_district FROM routes WHERE deleted_at IS NULL");
    const districtFares = {}, districtRoutes = {};
    fares.forEach((f) => { const d = f.district || 'Unknown'; districtFares[d] = (districtFares[d] || 0) + 1; });
    routes.forEach((r) => { [r.origin_district, r.destination_district].filter(Boolean).forEach((d) => { districtRoutes[d] = (districtRoutes[d] || 0) + 1; }); });
    const data = Object.entries(districtFares).map(([district, count]) => ({ district, count, fares: count, routes: districtRoutes[district] || 0 })).sort((a, b) => b.count - a.count);
    return ok(res, data);
  } catch (e) { next(e); }
}

export async function transportUsage(req, res, next) {
  try {
    const rows = await query("SELECT transport_type FROM fares WHERE deleted_at IS NULL");
    const typeCounts = {};
    rows.forEach((f) => { typeCounts[f.transport_type] = (typeCounts[f.transport_type] || 0) + 1; });
    const palette = ['#1e40af', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2'];
    const data = Object.entries(typeCounts).map(([type, count], index) => ({ type, name: type.charAt(0).toUpperCase() + type.slice(1), value: count, count, color: palette[index % palette.length] })).sort((a, b) => b.count - a.count);
    return ok(res, data);
  } catch (e) { next(e); }
}

export async function routePopularity(req, res, next) {
  try {
    const rows = await query('SELECT route, route_name FROM trips');
    const tripCounts = {};
    rows.forEach((t) => { const route = t.route || t.route_name || 'Unknown'; tripCounts[route] = (tripCounts[route] || 0) + 1; });
    const data = Object.entries(tripCounts).map(([route, trips]) => ({ route, trips, count: trips })).sort((a, b) => b.trips - a.trips);
    return ok(res, { success: true, data });
  } catch (e) { next(e); }
}

export async function complaintTrends(req, res, next) {
  try {
    const rows = await query('SELECT created_at FROM complaints');
    const months = {};
    rows.forEach((c) => { const d = new Date(c.created_at); const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; months[key] = (months[key] || 0) + 1; });
    const data = Object.entries(months).map(([month, complaints]) => ({ month, complaints, count: complaints })).sort((a, b) => a.month.localeCompare(b.month));
    return ok(res, { success: true, data });
  } catch (e) { next(e); }
}

export async function recentActivity(req, res, next) {
  try {
    const rows = await query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 10');
    return ok(res, rows.map(rowToApi));
  } catch (e) { next(e); }
}