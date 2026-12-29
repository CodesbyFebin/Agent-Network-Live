import { canonical } from './canonical.js';
import { sha256HexPure } from './sha256.js';

/** sha256 over a string. */
export const hash = (s: string): string => sha256HexPure(String(s));

/** sha256 over canonical JSON of any value. */
export const digest = (v: unknown): string => hash(canonical(v));

export const validHex = (v: unknown): v is string =>
  typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);

export const dateOK = (v: unknown): v is string =>
  typeof v === 'string' && Number.isFinite(Date.parse(v));

export const validStr = (v: unknown, max = 2000): v is string =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= max;

export const now = (): string => new Date().toISOString();

/** 24-hex random id. Uses WebCrypto when present; falls back deterministically. */
export function id(): string {
  const g = globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } };
  if (g.crypto && typeof g.crypto.getRandomValues === 'function') {
    const b = g.crypto.getRandomValues(new Uint8Array(12));
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  }
  let out = '';
  for (let i = 0; i < 24; i++) out += Math.floor(Math.random() * 16).toString(16);
  return out;
}

/** Deep copy (structuredClone when available). */
export const copy = <T>(v: T): T =>
  typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v));

/** Bounded numeric coercion used by form handlers. */
export function num(v: unknown, min = 0, max = 100, integer = false): number {
  if (typeof v !== 'number' && typeof v !== 'string') throw new Error('Expected number');
  if (typeof v === 'string' && !/^-?\d+(\.\d+)?$/.test(v.trim())) throw new Error('Invalid numeric value');
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error('Invalid numeric value');
  if (n < min || n > max) throw new Error(`Out of range ${min}..${max}`);
  if (integer && !Number.isInteger(n)) throw new Error('Expected integer');
  return n;
}
