import { query } from '../config/db.js';
import { ok, created } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';
import { listRows, getRow, createRow, updateRow, deleteRow } from '../repositories/generic.js';

export async function list(req, res, next) {
  try {
    const result = await listRows('notifications', { filters: req.query, page: req.query.page, pageSize: req.query.pageSize, orderBy: 'created_at' });
    // filter by user if not admin
    if (req.user && req.user.role !== 'ADMIN' && req.user.role !== 'SUPER_ADMIN' && req.user.role !== 'AUTHORITY') {
      const filtered = result.data.filter((n) => !n.userId || n.userId === req.user.id);
      result.data = filtered;
      result.total = filtered.length;
    }
    return res.json({ success: true, ...result });
  } catch (e) { next(e); }
}

export async function get(req, res, next) {
  try {
    const row = await getRow('notifications', req.params.id);
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function create(req, res, next) {
  try {
    const row = await createRow('notifications', { ...req.body, userId: req.body.userId || req.user?.id });
    return res.status(201).json({ success: true, data: row });
  } catch (e) { next(e); }
}

export async function markAsRead(req, res, next) {
  try {
    const row = await updateRow('notifications', req.params.id, { isRead: true });
    return ok(res, row);
  } catch (e) { next(e); }
}

export async function markAllAsRead(req, res, next) {
  try {
    if (req.user) {
      await query('UPDATE notifications SET is_read = 1 WHERE user_id = ? OR user_id IS NULL', [req.user.id]);
    } else {
      await query('UPDATE notifications SET is_read = 1');
    }
    return ok(res, { success: true });
  } catch (e) { next(e); }
}

export async function unreadCount(req, res, next) {
  try {
    let rows;
    if (req.user) rows = await query('SELECT COUNT(*) AS c FROM notifications WHERE is_read = 0 AND (user_id = ? OR user_id IS NULL)', [req.user.id]);
    else rows = await query('SELECT COUNT(*) AS c FROM notifications WHERE is_read = 0');
    return ok(res, Number(rows[0].c));
  } catch (e) { next(e); }
}

export async function remove(req, res, next) {
  try {
    await deleteRow('notifications', req.params.id, true);
    return ok(res, { id: req.params.id, deleted: true });
  } catch (e) { next(e); }
}