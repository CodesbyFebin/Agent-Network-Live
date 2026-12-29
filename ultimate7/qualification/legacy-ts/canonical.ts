/** Canonical JSON — deterministic serialisation for hashing (blueprint §2.4).
 * Object keys sorted; only JSON-representable values; anything else throws
 * (fail closed). `canonical(s)` at the end of validateState doubles as a
 * whole-state serialisability check. */
export function canonical(value: unknown): string {
  if (value === null) return 'null';
  const t = typeof value;
  if (t === 'string' || t === 'boolean') return JSON.stringify(value);
  if (t === 'number' && Number.isFinite(value as number)) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const obj = value as Record<string, unknown>;
    return '{' + Object.keys(obj).sort().map((k) => JSON.stringify(k) + ':' + canonical(obj[k])).join(',') + '}';
  }
  throw Error('Unsupported canonical type');
}
