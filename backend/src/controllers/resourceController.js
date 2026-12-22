import { listRows, getRow, createRow, updateRow, deleteRow } from '../repositories/generic.js';
import { AppError } from '../utils/response.js';
import { ok, created } from '../utils/response.js';
import { logAudit } from '../utils/audit.js';

export function makeResourceController(table, opts = {}) {
  const {
    searchColumns = [],
    orderBy = 'created_at',
    orderDir = 'DESC',
    auditResource = table,
    allowedCreate = null,
    allowedUpdate = null,
  } = opts;

  return {
    async list(req, res, next) {
      try {
        const filters = { ...req.query };
        const result = await listRows(table, {
          filters,
          page: filters.page,
          pageSize: filters.pageSize,
          searchColumns,
          orderBy,
          orderDir,
        });
        return res.json({ success: true, ...result });
      } catch (e) { next(e); }
    },
    async get(req, res, next) {
      try {
        const row = await getRow(table, req.params.id);
        if (!row) throw new AppError(404, 'Not found');
        return ok(res, row);
      } catch (e) { next(e); }
    },
    async create(req, res, next) {
      try {
        const data = allowedCreate ? pick(req.body, allowedCreate) : req.body;
        // attach creator
        if (req.user && !data.createdBy && !data.created_by) {
          data.createdBy = req.user.id;
        }
        const row = await createRow(table, data);
        await logAudit({ userId: req.user?.id, userName: req.user?.name, action: 'CREATE', resourceType: auditResource, resourceId: row?.id, ip: req.ip });
        return created(res, row);
      } catch (e) { next(e); }
    },
    async update(req, res, next) {
      try {
        const existing = await getRow(table, req.params.id);
        if (!existing) throw new AppError(404, 'Not found');
        const data = allowedUpdate ? pick(req.body, allowedUpdate) : req.body;
        const row = await updateRow(table, req.params.id, data);
        await logAudit({ userId: req.user?.id, userName: req.user?.name, action: 'UPDATE', resourceType: auditResource, resourceId: req.params.id, ip: req.ip });
        return ok(res, row);
      } catch (e) { next(e); }
    },
    async remove(req, res, next) {
      try {
        const existing = await getRow(table, req.params.id);
        if (!existing) throw new AppError(404, 'Not found');
        const result = await deleteRow(table, req.params.id);
        await logAudit({ userId: req.user?.id, userName: req.user?.name, action: 'DELETE', resourceType: auditResource, resourceId: req.params.id, ip: req.ip });
        return ok(res, result);
      } catch (e) { next(e); }
    },
  };
}

function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
  return out;
}