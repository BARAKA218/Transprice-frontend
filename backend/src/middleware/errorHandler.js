import { fail } from '../utils/response.js';

export function errorHandler(err, req, res, next) {
  console.error(err);
  const status = err.status || 500;
  const message = status >= 500 ? 'Internal server error' : err.message;
  return fail(res, status, message, process.env.NODE_ENV === 'development' ? err.stack : null);
}

export function notFound(req, res) {
  return fail(res, 404, `Route not found: ${req.method} ${req.path}`);
}