/**
 * Canonical JSON — deterministic serialisation for hashing.
 * Object keys are sorted; only JSON-representable primitives, arrays and
 * plain objects are accepted. Anything else throws (fail closed).
 */
export function canonical(value: unknown): string {
  if (value === null) return 'null';

  const t = typeof value;
  if (t === 'string' || t === 'boolean') return JSON.stringify(value);
  if (t === 'number') {
    if (!Number.isFinite(value as number)) throw new Error('Unsupported canonical type');
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const obj = value as Record<string, unknown>;
    return (
      '{' +
      Object.keys(obj)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + canonical(obj[k]))
        .join(',') +
      '}'
    );
  }
  throw new Error('Unsupported canonical type');
}
