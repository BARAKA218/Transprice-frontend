import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { getPool, closePool } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import {
  mockDistricts, mockSectors, mockRoutes, mockFares, mockFuelPrices,
  mockTransportUpdates, mockSources, mockResearchItems, mockComplaints,
  mockAuditLogs, mockUsers, mockNotifications, mockTrips, mockVehicles,
  mockDrivers, mockProposals, mockCooperatives, mockMembers,
} from '../../src/data/mockData.js';

async function q(sql, params = []) { await getPool().execute(sql, params); }

async function run() {
  const pool = getPool();
  const rounds = env.bcryptRounds;
  const demoHash = await bcrypt.hash('DemoPass123!', rounds);

  // roles
  const roles = [
    ['r_passenger', 'PASSENGER', 'Passenger'],
    ['r_driver', 'DRIVER', 'Driver'],
    ['r_coop', 'COOPERATIVE_ADMIN', 'Cooperative admin'],
    ['r_authority', 'AUTHORITY', 'Transport authority'],
    ['r_admin', 'ADMIN', 'Administrator'],
    ['r_super', 'SUPER_ADMIN', 'Super administrator'],
  ];
  for (const [id, name, desc] of roles) {
    await q('INSERT IGNORE INTO roles (id, name, description) VALUES (?,?,?)', [id, name, desc]);
  }

  // districts
  for (const d of mockDistricts) {
    await q('INSERT IGNORE INTO districts (id, name, province, lat, lng) VALUES (?,?,?,?,?)',
      [d.id, d.name, d.province, d.lat ?? null, d.lng ?? null]);
  }
  // sectors
  for (const s of mockSectors) {
    await q('INSERT IGNORE INTO sectors (id, name, district_id, district_name) VALUES (?,?,?,?)',
      [s.id, s.name, s.districtId, s.districtName]);
  }

  // routes
  for (const r of mockRoutes) {
    await q(`INSERT IGNORE INTO routes (id, name, origin, destination, origin_district, destination_district, distance, estimated_time, transport_types, origin_lat, origin_lng, dest_lat, dest_lng, status, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [r.id, r.name, r.origin, r.destination, r.originDistrict, r.destinationDistrict, r.distance, r.estimatedTime,
        JSON.stringify(r.transportTypes || []), r.coordinates?.origin?.lat, r.coordinates?.origin?.lng, r.coordinates?.destination?.lat, r.coordinates?.destination?.lng,
        r.status || 'ACTIVE', r.createdAt || new Date().toISOString().slice(0,19).replace('T',' '), r.updatedAt || new Date().toISOString().slice(0,19).replace('T',' ')]);
  }

  // fares
  for (const f of mockFares) {
    await q(`INSERT IGNORE INTO fares (id, route_id, route_name, origin, destination, transport_type, fare, currency, district, sector, effective_date, expiry_date, source, source_url, source_date, verification_status, status, notes, created_by, updated_by, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [f.id, f.routeId, f.routeName, f.origin, f.destination, f.transportType, f.fare, f.currency || 'RWF', f.district, f.sector,
        f.effectiveDate, f.expiryDate, f.source, f.sourceUrl, f.sourceDate, f.verificationStatus, f.status, f.notes, f.updatedBy, f.updatedBy,
        f.createdAt, f.updatedAt]);
  }

  // fuel prices
  for (const f of mockFuelPrices) {
    await q(`INSERT IGNORE INTO fuel_prices (id, fuel_type, price, currency, effective_date, source, source_url, status, notes, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [f.id, f.fuelType, f.price, f.currency || 'RWF', f.effectiveDate, f.source, f.sourceUrl, f.status, f.notes, f.createdAt]);
  }

  // transport updates
  for (const u of mockTransportUpdates) {
    await q(`INSERT IGNORE INTO transport_updates (id, title, category, description, source, source_url, publication_date, effective_date, expiry_date, status, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [u.id, u.title, u.category, u.description, u.source, u.sourceUrl, u.publicationDate, u.effectiveDate, u.expiryDate, u.status, u.createdAt]);
  }

  // sources
  for (const s of mockSources) {
    await q(`INSERT IGNORE INTO data_sources (id, name, type, url, reliability_level, status, last_checked, created_at)
      VALUES (?,?,?,?,?,?,?,?)`,
      [s.id, s.name, s.type, s.url, s.reliabilityLevel, s.status, s.lastChecked, s.createdAt]);
  }

  // research items
  for (const r of mockResearchItems) {
    await q(`INSERT IGNORE INTO research_items (id, type, title, description, source_id, source_name, route_name, origin, destination, transport_type, new_fare, discovery_date, status, admin_notes, verified_by, verified_at, published_at, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [r.id, r.type, r.title, r.description, r.sourceId, r.sourceName, r.routeName, r.origin, r.destination, r.transportType, r.newFare, r.discoveryDate, r.status, r.adminNotes, r.verifiedBy, r.verifiedAt, r.publishedAt, r.createdAt]);
  }

  // complaints
  for (const c of mockComplaints) {
    await q(`INSERT IGNORE INTO complaints (id, user_id, reporter_name, category, subject, description, route, district, status, priority, response, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [c.id, c.userId, c.reporterName || c.userName, c.category, c.subject, c.description, c.route, c.district, c.status, c.priority || 'NORMAL', c.response, c.createdAt, c.updatedAt || c.createdAt]);
  }

  // audit logs
  for (const a of mockAuditLogs) {
    await q(`INSERT IGNORE INTO audit_logs (id, user_id, user_name, action, resource_type, resource_id, details, ip_address, created_at)
      VALUES (?,?,?,?,?,?,?,?,?)`,
      [a.id, a.userId, a.userName, a.action, a.resourceType, a.resourceId, a.details ? JSON.stringify(a.details) : null, a.ip, a.createdAt]);
  }

  // users
  for (const u of mockUsers) {
    await q(`INSERT IGNORE INTO users (id, email, password_hash, name, role, phone, district, sector, is_active, last_login_at, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [u.id, u.email, demoHash, u.name, u.role, u.phone || '', u.district || '', u.sector || '', u.isActive ? 1 : 0, u.lastLoginAt, u.createdAt, u.updatedAt]);
  }

  // notifications
  for (const n of mockNotifications) {
    await q(`INSERT IGNORE INTO notifications (id, user_id, title, message, type, is_read, created_at)
      VALUES (?,?,?,?,?,?,?)`,
      [n.id, n.userId, n.title, n.message, n.type, n.isRead ? 1 : 0, n.createdAt]);
  }

  // trips
  for (const t of mockTrips) {
    await q(`INSERT IGNORE INTO trips (id, user_id, driver_id, route, route_name, origin, destination, status, passengers, fare, earnings, date, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [t.id, t.userId, t.driverId, t.route || t.routeName, t.routeName || t.route, t.origin, t.destination, t.status, t.passengers || 0, t.fare || 0, t.earnings || 0, t.date, t.createdAt || new Date().toISOString().slice(0,19).replace('T',' '), t.updatedAt || t.createdAt || new Date().toISOString().slice(0,19).replace('T',' ')]);
  }

  // vehicles
  for (const v of mockVehicles) {
    await q(`INSERT IGNORE INTO vehicles (id, plate_number, type, capacity, cooperative_id, driver_id, driver_name, status, registration_status, insurance_expiry, last_inspection, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [v.id, v.plateNumber, v.type, v.capacity || 0, v.cooperativeId, v.driverId, v.driverName, v.status, v.registrationStatus, v.insuranceExpiry, v.lastInspection, v.createdAt, v.updatedAt || v.createdAt]);
  }

  // drivers
  for (const d of mockDrivers) {
    await q(`INSERT IGNORE INTO drivers (id, user_id, cooperative_id, name, phone, license_number, rating, vehicle, vehicle_id, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [d.id, d.userId, d.cooperativeId, d.name, d.phone, d.licenseNumber, d.rating, d.vehicle, d.vehicleId, d.createdAt, d.updatedAt || d.createdAt]);
  }

  // cooperatives
  for (const c of mockCooperatives) {
    await q(`INSERT IGNORE INTO cooperatives (id, name, registration_number, district, sector, contact_person, phone, email, status, members, drivers, routes, active_tariffs, join_date, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [c.id, c.name, c.registrationNumber, c.district, c.sector, c.contactPerson, c.phone, c.email, c.status, c.members || 0, c.drivers || 0, c.routes || 0, c.activeTariffs || 0, c.joinDate, c.createdAt, c.updatedAt || c.createdAt]);
  }

  // members
  for (const m of mockMembers) {
    await q(`INSERT IGNORE INTO cooperative_members (id, cooperative_id, user_id, name, phone, status, join_date, trips, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [m.id, m.cooperativeId, m.userId, m.name, m.phone, m.status, m.joinDate, m.trips || 0, m.createdAt, m.updatedAt || m.createdAt]);
  }

  // proposals
  for (const p of mockProposals) {
    await q(`INSERT IGNORE INTO fare_proposals (id, cooperative_id, route_id, route_name, transport_type, proposed_fare, current_fare, status, submitted_date, review_notes, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [p.id, p.cooperativeId, p.routeId, p.routeName, p.transportType, p.proposedFare, p.currentFare, p.status, p.submittedDate, p.reviewNotes, p.createdAt, p.updatedAt || p.createdAt]);
  }

  console.log('Seed completed.');
  await closePool();
}

run().catch((e) => { console.error(e); process.exit(1); });