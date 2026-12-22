import { query } from '../config/db.js';
import { ok } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';

export async function districts(req, res, next) {
  try {
    const rows = await query('SELECT * FROM districts ORDER BY name ASC');
    return ok(res, rows.map(rowToApi));
  } catch (e) { next(e); }
}

export async function sectors(req, res, next) {
  try {
    const districtId = req.query.districtId || req.params.districtId;
    let rows;
    if (districtId) rows = await query('SELECT * FROM sectors WHERE district_id = ? ORDER BY name ASC', [districtId]);
    else rows = await query('SELECT * FROM sectors ORDER BY name ASC');
    return ok(res, rows.map(rowToApi));
  } catch (e) { next(e); }
}