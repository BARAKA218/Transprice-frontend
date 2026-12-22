import { verifyToken } from '../utils/auth.js';
import { query } from '../config/db.js';
import { AppError } from '../utils/response.js';

export async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : (req.cookies?.token || null);
    if (!token) throw new AppError(401, 'Authentication required');
    const decoded = verifyToken(token);
    const rows = await query('SELECT * FROM users WHERE id = ? AND deleted_at IS NULL', [decoded.sub]);
    if (!rows.length) throw new AppError(401, 'User not found');
    const user = rows[0];
    if (!user.is_active) throw new AppError(403, 'Account is suspended');
    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
    next();
  } catch (e) {
    if (e.name === 'JsonWebTokenError' || e.name === 'TokenExpiredError') {
      return next(new AppError(401, 'Invalid or expired token'));
    }
    next(e);
  }
}

export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new AppError(401, 'Authentication required'));
    if (roles.length && !roles.includes(req.user.role)) {
      return next(new AppError(403, 'Insufficient permissions'));
    }
    next();
  };
}

export function optionalAuthenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : (req.cookies?.token || null);
  if (!token) return next();
  try {
    const decoded = verifyToken(token);
    query('SELECT * FROM users WHERE id = ? AND deleted_at IS NULL', [decoded.sub])
      .then((rows) => {
        const user = rows[0];
        if (user?.is_active) {
          req.user = { id: user.id, email: user.email, name: user.name, role: user.role };
        }
        next();
      })
      .catch(() => next());
  } catch {
    next();
  }
}