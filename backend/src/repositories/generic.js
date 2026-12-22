import { query, getConnection } from '../config/db.js';
import { keysToSnake, rowToApi } from '../utils/caseConvert.js';
import { generateId } from '../utils/id.js';

const SOFT_DELETE = new Set(['users', 'routes', 'fares']);

function tableHas(table, col) {
  // We assume standard columns exist per schema; adjust as needed.
  return true;
}

export async function listRows(table, {
  filters = {},
  page = 1,
  pageSize = 20,
  searchColumns = [],
  orderBy = 'created_at',
  orderDir = 'DESC',
  extraWhere = '',
  extraParams = [],
} = {}) {
  const snakeFilters = keysToSnake(filters);
  const where = [];
  const params = [...extraParams];

  // Remove pagination/filter meta
  const reserved = new Set(['page', 'pageSize', 'sortBy', 'sortOrder', 'search', 'q']);
  for (const [key, value] of Object.entries(snakeFilters)) {
    if (reserved.has(key)) continue;
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value) && value.length === 0) continue;
    if (key === 'transport_type') {
      where.push('transport_type = ?');
      params.push(value);
    } else if (typeof value === 'string' && !key.endsWith('_id')) {
      // default exact-ish contains for string
      where.push(`${key} LIKE ?`);
      params.push(`%${value}%`);
    } else {
      where.push(`${key} = ?`);
      params.push(value);
    }
  }

  const searchTerm = filters.search || filters.q;
  if (searchTerm && searchColumns.length) {
    const ors = searchColumns.map((c) => `${c} LIKE ?`).join(' OR ');
    where.push(`(${ors})`);
    searchColumns.forEach(() => params.push(`%${searchTerm}%`));
  }

  if (SOFT_DELETE.has(table)) {
    where.push('deleted_at IS NULL');
  }

  if (extraWhere) where.push(extraWhere);

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const countRows = await query(`SELECT COUNT(*) AS c FROM ${table} ${whereSql}`, params);
  const total = Number(countRows[0]?.c || 0);

  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.max(1, Math.min(Number(pageSize) || 20, 1000));
  const offset = (safePage - 1) * safeSize;
  const totalPages = Math.max(1, Math.ceil(total / safeSize));

  const dir = String(orderDir).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
  const orderCol = orderBy || 'created_at';
  const rows = await query(
    `SELECT * FROM ${table} ${whereSql} ORDER BY ${orderCol} ${dir} LIMIT ? OFFSET ?`,
    [...params, safeSize, offset]
  );

  return {
    data: rows.map(rowToApi),
    total,
    page: safePage,
    pageSize: safeSize,
    totalPages,
  };
}

export async function getRow(table, id) {
  const rows = await query(`SELECT * FROM ${table} WHERE id = ? ${SOFT_DELETE.has(table) ? 'AND deleted_at IS NULL' : ''}`, [id]);
  return rows.length ? rowToApi(rows[0]) : null;
}

export async function createRow(table, data) {
  const snake = keysToSnake(data);
  // remove undefined
  for (const k of Object.keys(snake)) if (snake[k] === undefined) delete snake[k];
  if (!snake.id) snake.id = generateId();
  if (!snake.created_at) snake.created_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
  if (tableHas(table, 'updated_at') && !snake.updated_at) snake.updated_at = new Date().toISOString().slice(0, 19).replace('T', ' ');

  // stringify objects/arrays
  for (const k of Object.keys(snake)) {
    if (snake[k] && typeof snake[k] === 'object' && !(snake[k] instanceof Date)) {
      snake[k] = JSON.stringify(snake[k]);
    }
  }

  const cols = Object.keys(snake);
  const placeholders = cols.map(() => '?').join(', ');
  const values = cols.map((c) => snake[c]);
  await query(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`, values);
  return getRow(table, snake.id);
}

export async function updateRow(table, id, data) {
  const snake = keysToSnake(data);
  for (const k of Object.keys(snake)) if (snake[k] === undefined) delete snake[k];
  delete snake.id;
  delete snake.created_at;
  if (Object.keys(snake).length === 0) return getRow(table, id);
  snake.updated_at = new Date().toISOString().slice(0, 19).replace('T', ' ');

  for (const k of Object.keys(snake)) {
    if (snake[k] && typeof snake[k] === 'object' && !(snake[k] instanceof Date)) {
      snake[k] = JSON.stringify(snake[k]);
    }
  }

  const cols = Object.keys(snake);
  const setSql = cols.map((c) => `${c} = ?`).join(', ');
  const values = cols.map((c) => snake[c]);
  await query(`UPDATE ${table} SET ${setSql} WHERE id = ?`, [...values, id]);
  return getRow(table, id);
}

export async function deleteRow(table, id, hard = false) {
  if (!hard && SOFT_DELETE.has(table)) {
    await query(`UPDATE ${table} SET deleted_at = NOW() WHERE id = ?`, [id]);
    return { id, deleted: true };
  }
  await query(`DELETE FROM ${table} WHERE id = ?`, [id]);
  return { id, deleted: true };
}