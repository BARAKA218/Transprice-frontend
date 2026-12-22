import { http, apiError } from './http';

const qs = (params) => {
  const p = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    if (Array.isArray(v)) v.forEach((x) => p.append(k, x));
    else p.append(k, v);
  });
  const s = p.toString();
  return s ? `?${s}` : '';
};

async function get(path, params) {
  try {
    const res = await http.get(path + qs(params));
    return res.data;
  } catch (e) { throw apiError(e); }
}
async function post(path, body) {
  try {
    const res = await http.post(path, body);
    return res.data;
  } catch (e) { throw apiError(e); }
}
async function put(path, body) {
  try {
    const res = await http.put(path, body);
    return res.data;
  } catch (e) { throw apiError(e); }
}
async function del(path) {
  try {
    const res = await http.delete(path);
    return res.data;
  } catch (e) { throw apiError(e); }
}

// Normalize a single-object response so both `obj.field` and `obj.data.field` work.
function single(res) {
  const body = res;
  const e = body && body.data !== undefined && !Array.isArray(body.data) ? body.data : body;
  if (e === null || e === undefined) return e;
  if (typeof e !== 'object' || Array.isArray(e)) return e;
  return Object.assign({}, e, { success: body?.success, data: e });
}

// ─── AUTH ──────────────────────────────────────────────────────────────────────
export const authService = {
  async login(email, password) {
    const data = await post('/auth/login', { email, password });
    if (data?.token) localStorage.setItem('transprice_token', data.token);
    if (data?.user) localStorage.setItem('transprice_user', JSON.stringify(data.user));
    return { success: true, user: data.user, token: data.token };
  },
  async register(data) {
    const res = await post('/auth/register', data);
    if (res?.token) localStorage.setItem('transprice_token', res.token);
    if (res?.user) localStorage.setItem('transprice_user', JSON.stringify(res.user));
    return { success: true, user: res.user, token: res.token };
  },
  async logout() {
    try { await post('/auth/logout'); } catch { /* ignore */ }
    localStorage.removeItem('transprice_token');
    localStorage.removeItem('transprice_user');
    return { success: true };
  },
  async updateProfile(data) {
    const res = await put('/auth/profile', data);
    const user = single(res);
    if (user) localStorage.setItem('transprice_user', JSON.stringify(user));
    return user;
  },
  async changePassword(currentPassword, newPassword) {
    const res = await post('/auth/change-password', { currentPassword, newPassword });
    return single(res);
  },
  async getCurrentUser() {
    try {
      const res = await get('/auth/me');
      return single(res);
    } catch { return null; }
  },
  async forgotPassword(email) {
    const res = await post('/auth/forgot-password', { email });
    return single(res);
  },
  async resetPassword(token, password) {
    const res = await post('/auth/reset-password', { token, password });
    return single(res);
  },
};

// ─── FARES ─────────────────────────────────────────────────────────────────────
export const fareService = {
  async getFares(filters = {}) { return get('/fares', filters); },
  async getFare(id) { const res = await get(`/fares/${id}`); return single(res); },
  async createFare(data) { const res = await post('/fares', data); return single(res); },
  async updateFare(id, data) { const res = await put(`/fares/${id}`, data); return single(res); },
  async publishFare(id) { const res = await post(`/fares/${id}/publish`); return single(res); },
  async unpublishFare(id) { const res = await post(`/fares/${id}/unpublish`); return single(res); },
  async archiveFare(id) { const res = await post(`/fares/${id}/archive`); return single(res); },
  async getFareHistory(routeId) {
    if (routeId) { const res = await get(`/fares/history/${routeId}`); return res?.data || res || []; }
    const res = await get('/fares/history'); return res?.data || res || [];
  },
  async getAllFareHistory() { const res = await get('/fares/history'); return res?.data || res || []; },
  async searchFares(query) {
    if (typeof query === 'string') {
      const res = await get('/fares/search', { q: query });
      return res?.data || res || [];
    }
    const res = await get('/fares/find', query || {});
    const data = res?.data || res;
    return data?.fares || data || [];
  },
  async findFareResult({ origin, destination, transportType }) {
    const res = await get('/fares/find', { origin, destination, transportType });
    const data = res?.data || res;
    if (!data?.fares) return data || { ok: false };
    const { buildFareResult } = await import('./searchService');
    return buildFareResult({ origin, destination, transportType }, data);
  },
  async getSearchSuggestions(query, limit = 6) {
    try { const res = await get('/fares/suggestions', { q: query, limit }); return res?.data || res || []; }
    catch { return []; }
  },
  async getPopularRoutes() {
    try { const res = await get('/fares/popular'); return res?.data || res || []; }
    catch { return []; }
  },
  async getRecentFares(limit = 5) {
    try { const res = await get('/fares/recent', { limit }); return res?.data || res || []; }
    catch { return []; }
  },
  getAll(filters = {}) { return this.getFares(filters); },
  getById(id) { return this.getFare(id); },
  create(data) { return this.createFare(data); },
  update(id, data) { return this.updateFare(id, data); },
  delete(id) { return this.archiveFare(id); },
};

// ─── ROUTES ───────────────────────────────────────────────────────────────────
export const routeService = {
  async getRoutes(filters = {}) { return get('/routes', filters); },
  async getRoute(id) { const res = await get(`/routes/${id}`); return single(res); },
  async createRoute(data) { const res = await post('/routes', data); return single(res); },
  async updateRoute(id, data) { const res = await put(`/routes/${id}`, data); return single(res); },
  async archiveRoute(id) {
    try { const res = await post(`/routes/${id}/archive`); return single(res); }
    catch { return this.updateRoute(id, { status: 'ARCHIVED' }); }
  },
  async searchRoutes(query) {
    const res = await get('/routes/search', { q: query });
    return res?.data || res || [];
  },
  async getRouteFares(routeId) {
    const res = await get(`/routes/${routeId}/fares`);
    return res?.data || res || [];
  },
  getAll(filters = {}) { return this.getRoutes(filters); },
  getById(id) { return this.getRoute(id); },
  create(data) { return this.createRoute(data); },
  update(id, data) { return this.updateRoute(id, data); },
  delete(id) { return this.archiveRoute(id); },
};

// ─── TRANSPORT UPDATES ────────────────────────────────────────────────────────
export const transportUpdateService = {
  async getUpdates(filters = {}) { return get('/transport-updates', filters); },
  async getUpdate(id) { const res = await get(`/transport-updates/${id}`); return single(res); },
  async createUpdate(data) { const res = await post('/transport-updates', data); return single(res); },
  async updateUpdate(id, data) { const res = await put(`/transport-updates/${id}`, data); return single(res); },
  async publishUpdate(id) { const res = await post(`/transport-updates/${id}/publish`); return single(res); },
  async unpublishUpdate(id) { const res = await post(`/transport-updates/${id}/unpublish`); return single(res); },
  async delete(id) { const res = await del(`/transport-updates/${id}`); return res?.data || res; },
  getAll(filters = {}) { return this.getUpdates(filters); },
  getById(id) { return this.getUpdate(id); },
  create(data) { return this.createUpdate(data); },
  update(id, data) { return this.updateUpdate(id, data); },
};

// ─── FUEL PRICES ──────────────────────────────────────────────────────────────
export const fuelPriceService = {
  async getFuelPrices(filters = {}) { return get('/fuel-prices', filters); },
  async getFuelPrice(id) { const res = await get(`/fuel-prices/${id}`); return single(res); },
  async createFuelPrice(data) { const res = await post('/fuel-prices', data); return single(res); },
  async updateFuelPrice(id, data) { const res = await put(`/fuel-prices/${id}`, data); return single(res); },
  async getCurrentFuelPrices() { const res = await get('/fuel-prices/current'); return res?.data || res || []; },
  async delete(id) { const res = await del(`/fuel-prices/${id}`); return res?.data || res; },
  getAll(filters = {}) { return this.getFuelPrices(filters); },
  getById(id) { return this.getFuelPrice(id); },
  create(data) { return this.createFuelPrice(data); },
  update(id, data) { return this.updateFuelPrice(id, data); },
};

// ─── SOURCES ──────────────────────────────────────────────────────────────────
export const sourceService = {
  async getSources(filters = {}) { return get('/sources', filters); },
  async getSource(id) { const res = await get(`/sources/${id}`); return single(res); },
  async createSource(data) { const res = await post('/sources', data); return single(res); },
  async updateSource(id, data) { const res = await put(`/sources/${id}`, data); return single(res); },
  async getSourceHealth(id) { const res = await get(`/sources/${id}/health`); return single(res); },
  async delete(id) { const res = await del(`/sources/${id}`); return res?.data || res; },
  getAll(filters = {}) { return this.getSources(filters); },
  getById(id) { return this.getSource(id); },
  create(data) { return this.createSource(data); },
  update(id, data) { return this.updateSource(id, data); },
};

// ─── RESEARCH ─────────────────────────────────────────────────────────────────
export const researchService = {
  async getDiscoveries(filters = {}) { return get('/research', filters); },
  async getDiscovery(id) { const res = await get(`/research/${id}`); return single(res); },
  async verifyDiscovery(id, data) { const res = await post(`/research/${id}/verify`, data || {}); return single(res); },
  async rejectDiscovery(id, data) { const res = await post(`/research/${id}/reject`, data || {}); return single(res); },
  async approveDiscovery(id) { const res = await post(`/research/${id}/approve`); return single(res); },
  async publishDiscovery(id) { const res = await post(`/research/${id}/publish`); return single(res); },
  async importDiscovery(id) { const res = await post(`/research/${id}/import`); return res?.data || res; },
  async updateDiscovery(id, data) { const res = await put(`/research/${id}`, data || {}); return single(res); },
  getAll(filters = {}) { return this.getDiscoveries(filters); },
  getById(id) { return this.getDiscovery(id); },
  update(id, data) { return this.updateDiscovery(id, data); },
};

// ─── COMPLAINTS ───────────────────────────────────────────────────────────────
export const complaintService = {
  async getComplaints(filters = {}) { return get('/complaints', filters); },
  async getComplaint(id) { const res = await get(`/complaints/${id}`); return single(res); },
  async createComplaint(data) { const res = await post('/complaints', data); return single(res); },
  async updateComplaint(id, data) { const res = await put(`/complaints/${id}`, data); return single(res); },
  async respondToComplaint(id, response) { const res = await post(`/complaints/${id}/respond`, { response }); return single(res); },
  async delete(id) { const res = await del(`/complaints/${id}`); return res?.data || res; },
  getAll(filters = {}) { return this.getComplaints(filters); },
  getById(id) { return this.getComplaint(id); },
  update(id, data) { return this.updateComplaint(id, data); },
};

// ─── USERS ────────────────────────────────────────────────────────────────────
export const userService = {
  async getUsers(filters = {}) { return get('/users', filters); },
  async getUser(id) { const res = await get(`/users/${id}`); return single(res); },
  async createUser(data) { const res = await post('/users', data); return single(res); },
  async updateUser(id, data) { const res = await put(`/users/${id}`, data); return single(res); },
  async getUserStats() { const res = await get('/users/stats'); return single(res); },
  async updateProfile(id, data) { const res = await put(`/users/${id}`, data); return { success: true, data: single(res) }; },
  async deleteUser(id) { const res = await del(`/users/${id}`); return res?.data || res; },
  async getCurrentDriver() { const res = await get('/users/current-driver'); return res; },
  getAll(filters = {}) { return this.getUsers(filters); },
  getById(id) { return this.getUser(id); },
  create(data) { return this.createUser(data); },
  update(id, data) { return this.updateUser(id, data); },
  delete(id) { return this.deleteUser(id); },
};

// ─── ANALYTICS ────────────────────────────────────────────────────────────────
export const analyticsService = {
  async getDashboardStats() { const res = await get('/analytics/dashboard'); return single(res); },
  async getFareTrends() { const res = await get('/analytics/fare-trends'); return res?.data || res || []; },
  async getRouteActivity() { const res = await get('/analytics/route-activity'); return res?.data || res || []; },
  async getComplaintStats() { const res = await get('/analytics/complaint-stats'); return single(res); },
  async getResearchStats() { const res = await get('/analytics/research-stats'); return single(res); },
  async getSourceActivity() { const res = await get('/analytics/source-activity'); return res?.data || res || []; },
  async getDistrictActivity() { const res = await get('/analytics/district-activity'); return res?.data || res || []; },
  async getTransportUsage() { const res = await get('/analytics/transport-usage'); return res?.data || res || []; },
  async getRoutePopularity() { const res = await get('/analytics/route-popularity'); return res?.data || res; },
  async getComplaintTrends() { const res = await get('/analytics/complaint-trends'); return res?.data || res; },
  async getRecentActivity() { const res = await get('/analytics/recent-activity'); return res?.data || res || []; },
};

// ─── NOTIFICATIONS ────────────────────────────────────────────────────────────
export const notificationService = {
  async getNotifications(filters = {}) { return get('/notifications', filters); },
  async markAsRead(id) { const res = await put(`/notifications/${id}/read`); return single(res); },
  async markAllAsRead() { const res = await put('/notifications/read-all'); return res?.data || res || { success: true }; },
  async getUnreadCount() {
    try {
      const res = await get('/notifications/unread-count');
      const d = res?.data ?? res;
      return typeof d === 'number' ? d : (d?.count ?? 0);
    } catch { return 0; }
  },
};

// ─── AUDIT LOGS ───────────────────────────────────────────────────────────────
export const auditLogService = {
  async getAuditLogs(filters = {}) { return get('/audit-logs', filters); },
  async getAuditLog(id) { const res = await get(`/audit-logs/${id}`); return single(res); },
  getAll(filters = {}) { return this.getAuditLogs(filters); },
  getById(id) { return this.getAuditLog(id); },
};
export const auditService = auditLogService;

// ─── LOCATIONS ────────────────────────────────────────────────────────────────
export const locationService = {
  async getDistricts() {
    try { const res = await get('/locations/districts'); return res?.data || res || []; }
    catch { return []; }
  },
  async getSectors(districtId) {
    try { const res = await get('/locations/sectors', districtId ? { districtId } : {}); return res?.data || res || []; }
    catch { return []; }
  },
};

// ─── TRIPS ────────────────────────────────────────────────────────────────────
export const tripService = {
  async getTrips(filters = {}) { return get('/trips', filters); },
  async getTrip(id) { const res = await get(`/trips/${id}`); return single(res); },
  async getActiveTrip() { const res = await get('/trips/active'); return res; },
  async startTrip(data) { const res = await post('/trips/start', data); return res; },
  async completeTrip(id, data = {}) { const res = await post(`/trips/${id}/complete`, data); return res; },
  async cancelTrip(id, reason) { const res = await post(`/trips/${id}/cancel`, { reason }); return res; },
  async getTripStats(userId) {
    try { const res = await get('/trips/stats', userId ? { userId } : {}); return single(res); }
    catch { return { totalTrips: 0, completedTrips: 0, cancelledTrips: 0, totalSpent: 0 }; }
  },
  getAll(filters = {}) { return this.getTrips(filters); },
  getById(id) { return this.getTrip(id); },
};

// ─── VEHICLES ─────────────────────────────────────────────────────────────────
export const vehicleService = {
  async getVehicles(filters = {}) { return get('/vehicles', filters); },
  async getVehicle(id) { const res = await get(`/vehicles/${id}`); return single(res); },
  async createVehicle(data) { const res = await post('/vehicles', data); return res; },
  async updateVehicle(id, data) { const res = await put(`/vehicles/${id}`, data); return res; },
};

// ─── DRIVERS ──────────────────────────────────────────────────────────────────
export const driverService = {
  async getDrivers(filters = {}) { return get('/drivers', filters); },
  async getDriver(id) { const res = await get(`/drivers/${id}`); return single(res); },
  async assignVehicle(driverId, vehicleId) { const res = await post('/drivers/assign-vehicle', { driverId, vehicleId }); return res; },
};

// ─── COOPERATIVES ─────────────────────────────────────────────────────────────
export const cooperativeService = {
  async getCooperatives(filters = {}) { return get('/cooperatives', filters); },
  async getCooperative(id) { const res = await get(`/cooperatives/${id}`); return res; },
  async createCooperative(data) { const res = await post('/cooperatives', data); return res; },
  async updateCooperative(id, data) { const res = await put(`/cooperatives/${id}`, data); return res; },
};

// ─── MEMBERS ──────────────────────────────────────────────────────────────────
export const memberService = {
  async getMembers(filters = {}) { return get('/members', filters); },
  async getMember(id) { const res = await get(`/members/${id}`); return single(res); },
  async createMember(data) { const res = await post('/members', data); return res; },
  async updateMember(id, data) { const res = await put(`/members/${id}`, data); return res; },
};

// ─── PROPOSALS ────────────────────────────────────────────────────────────────
export const proposalService = {
  async getProposals(filters = {}) { return get('/proposals', filters); },
  async getProposal(id) { const res = await get(`/proposals/${id}`); return single(res); },
  async createProposal(data) { const res = await post('/proposals', data); return res; },
  async reviewProposal(id, status, notes) { const res = await post(`/proposals/${id}/review`, { status, notes }); return res; },
  async withdrawProposal(id) { const res = await post(`/proposals/${id}/withdraw`); return res; },
};

// ─── REPORTS ──────────────────────────────────────────────────────────────────
export const reportService = {
  async getReport(type = 'trips', dateRange = {}) {
    const res = await get('/reports', { type, ...dateRange });
    return res?.data || res;
  },
};

// ─── SAVED ROUTES ─────────────────────────────────────────────────────────────
export const savedRouteService = {
  async getSavedRoutes(userId) {
    const res = await get('/saved-routes', userId ? { userId } : {});
    return res?.data || res || [];
  },
  async saveRoute(routeId) { const res = await post('/saved-routes', { routeId }); return res?.data || res; },
  async removeSavedRoute(id) { const res = await del(`/saved-routes/${id}`); return res?.data || res; },
};

export const generateId = () => Math.random().toString(36).substr(2, 9);