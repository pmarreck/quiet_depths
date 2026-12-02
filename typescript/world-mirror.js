// Apply the worker's snapshots without losing the native objects held by the
// renderer, recorder and user interface.

/** @typedef {Record<string, unknown>} Fields */

/** @param {unknown} value @returns {value is Fields} */
const isRecord = value => !!value && typeof value === 'object' && !Array.isArray(value);

const tag = '\u0000';
/** @param {unknown} value */
function key(value) {
  return JSON.stringify(value, (_key, next) => {
    if (typeof next === 'string' && next.startsWith(tag)) return tag + next;
    if (typeof next === 'number' && (Object.is(next, -0) || !Number.isFinite(next)))
      return tag + (Object.is(next, -0) ? '-0' : String(next));
    return next;
  });
}

/** @param {Fields} old @param {Fields} next @param {readonly string[]} keep */
function mergeRecord(old, next, keep = []) {
  for (const k of Object.keys(old)) if (!(k in next) && !keep.includes(k)) delete old[k];
  for (const [k, v] of Object.entries(next)) old[k] = merge(old[k], v);
  return old;
}

/** @param {unknown} old @param {unknown} next @returns {unknown} */
function merge(old, next) {
  if (Array.isArray(next)) return Array.isArray(old) ? mergeList(old, next) : next;
  if (isRecord(next)) return isRecord(old) ? mergeRecord(old, next) : next;
  return next;
}

/** @param {unknown[]} old @param {unknown[]} next @returns {unknown[]} */
function mergeList(old, next) {
  const byId = new Map();
  const byKey = new Map();
  for (const o of old) {
    if (isRecord(o) && o.id !== undefined && !byId.has(o.id)) {
      byId.set(o.id, o);
      continue;
    }
    const k = key(o), same = byKey.get(k);
    if (same) same.push(o);
    else byKey.set(k, [o]);
  }
  const merged = next.map(n => {
    if (isRecord(n) && n.id !== undefined) {
      const o = byId.get(n.id);
      if (!o) return n;
      byId.delete(n.id);
      return mergeRecord(o, n);
    }
    const same = byKey.get(key(n));
    return same?.length ? same.shift() : n;
  });
  old.length = 0;
  old.push(...merged);
  return old;
}

/**
 * Refresh the world and retain fields the page alone owns.
 * @param {object} mirror
 * @param {object} next
 * @param {readonly string[]} keep
 */
export function refreshMirror(mirror, next, keep = []) {
  mergeRecord(/** @type {Fields} */ (mirror), /** @type {Fields} */ (next), keep);
}

/**
 * Merge named changes and remove only explicit unsets.
 * @param {object} mirror
 * @param {object} set
 * @param {readonly string[]} unset
 */
export function refreshChanged(mirror, set, unset) {
  const m = /** @type {Fields} */ (mirror);
  for (const [k, v] of Object.entries(set)) m[k] = merge(m[k], v);
  for (const k of unset) delete m[k];
}
