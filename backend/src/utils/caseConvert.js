export function toSnake(str) {
  return str.replace(/([A-Z])/g, '_$1').toLowerCase();
}

export function toCamel(str) {
  return str.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

export function keysToSnake(obj) {
  if (Array.isArray(obj)) return obj.map(keysToSnake);
  if (obj && typeof obj === 'object' && !(obj instanceof Date)) {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      out[toSnake(k)] = keysToSnake(v);
    }
    return out;
  }
  return obj;
}

export function keysToCamel(obj) {
  if (Array.isArray(obj)) return obj.map(keysToCamel);
  if (obj && typeof obj === 'object' && !(obj instanceof Date)) {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      out[toCamel(k)] = keysToCamel(v);
    }
    return out;
  }
  return obj;
}

// Convert DB row (snake_case) to API object (camelCase), parsing JSON columns
export function rowToApi(row) {
  if (!row) return row;
  const out = keysToCamel(row);
  // Parse JSON string columns that are arrays/objects
  for (const key of Object.keys(out)) {
    const val = out[key];
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if ((trimmed.startsWith('[') || trimmed.startsWith('{')) ) {
        try { out[key] = JSON.parse(trimmed); } catch { /* keep string */ }
      }
    }
  }
  return out;
}