export function ok(res, data = null, meta = {}) {
  return res.json({ success: true, data, ...meta });
}

export function created(res, data = null) {
  return res.status(201).json({ success: true, data });
}

export function fail(res, status, message, details = null) {
  return res.status(status).json({ success: false, error: message, details });
}

export class AppError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}