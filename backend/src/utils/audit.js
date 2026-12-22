import { query } from '../config/db.js';
import { generateId } from './id.js';

export async function logAudit({ userId = null, userName = null, action, resourceType = null, resourceId = null, details = null, ip = null }) {
  try {
    await query(
      `INSERT INTO audit_logs (id, user_id, user_name, action, resource_type, resource_id, details, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [generateId(), userId, userName, action, resourceType, resourceId, details ? JSON.stringify(details) : null, ip]
    );
  } catch (e) {
    console.error('audit log failed', e.message);
  }
}