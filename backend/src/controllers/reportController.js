import { query } from '../config/db.js';
import { ok } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';

export async function getReport(req, res, next) {
  try {
    const type = req.query.type || req.body?.type || 'trips';
    const from = req.query.from || req.body?.from;
    const to = req.query.to || req.body?.to;
    let trips = await query('SELECT * FROM trips');
    if (from) trips = trips.filter((t) => (t.date || '').slice(0, 10) >= from);
    if (to) trips = trips.filter((t) => (t.date || '').slice(0, 10) <= to);
    const totalRevenue = trips.reduce((sum, t) => sum + Number(t.earnings || t.fare || 0), 0);
    const inRange = (value) => {
      const date = (value || '').slice(0, 10);
      if (from && date && date < from) return false;
      if (to && date && date > to) return false;
      return true;
    };
    let complaints = await query('SELECT * FROM complaints');
    complaints = complaints.filter((c) => inRange(c.created_at));
    const totalComplaints = complaints.length;

    const months = {};
    trips.forEach((trip) => {
      const month = (trip.date || '').slice(0, 7);
      if (!month) return;
      if (!months[month]) months[month] = { trips: 0, revenue: 0, complaints: 0 };
      months[month].trips += 1;
      months[month].revenue += Number(trip.earnings || trip.fare || 0);
    });
    complaints.forEach((complaint) => {
      const month = (complaint.created_at || '').slice(0, 7);
      if (!month) return;
      if (!months[month]) months[month] = { trips: 0, revenue: 0, complaints: 0 };
      months[month].complaints += 1;
    });
    const trends = Object.entries(months).sort(([a], [b]) => a.localeCompare(b)).map(([month, values]) => ({
      month: new Date(`${month}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short' }),
      ...values,
    }));

    let summary;
    if (type === 'revenue') {
      summary = { totalTrips: trips.length, total: totalRevenue, avgPerTrip: trips.length ? Math.round(totalRevenue / trips.length) : 0, refundedTrips: trips.filter((t) => t.status === 'CANCELLED').length };
    } else if (type === 'complaints') {
      const allComplaints = await query('SELECT * FROM complaints');
      summary = { totalTrips: trips.length, total: totalComplaints, open: allComplaints.filter((c) => c.status === 'OPEN').length, resolved: allComplaints.filter((c) => c.status === 'RESOLVED' || c.status === 'CLOSED').length };
    } else {
      summary = { totalTrips: trips.length, total: totalRevenue, completedTrips: trips.filter((t) => t.status === 'COMPLETED').length, cancelledTrips: trips.filter((t) => t.status === 'CANCELLED').length };
    }

    return ok(res, { type, summary, trends, generatedAt: new Date().toISOString() });
  } catch (e) { next(e); }
}