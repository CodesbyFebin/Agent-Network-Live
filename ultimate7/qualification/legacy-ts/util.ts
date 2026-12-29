import { canonical } from './canonical.js';
import { hex, sha256HexPure } from './crypto.js';

export const now = (): string => new Date().toISOString();
export const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** sha256 over a string (any input is coerced, as in the reference app). */
export const hash = (s: unknown): string => sha256HexPure(String(s));

/** sha256 over the canonical JSON of any value. */
export const digest = (v: unknown): string => hash(canonical(v));

export const validHex = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
export const dateOK = (v: unknown): v is string => typeof v === 'string' && Number.isFinite(Date.parse(v));
export const validStr = (v: unknown, max = 2000): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

/** 24-hex random id. Fails closed when secure randomness is unavailable. */
export function id(): string {
  const g = globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } };
  if (!g.crypto || typeof g.crypto.getRandomValues !== 'function') throw Error('Secure randomness unavailable');
  return hex(g.crypto.getRandomValues(new Uint8Array(12)));
}

/** Bounded numeric coercion used by form handlers and validation. */
export function num(v: unknown, min = 0, max = 100, integer = false): number {
  if (typeof v !== 'number' && typeof v !== 'string') throw Error('Expected number');
  if (typeof v === 'string' && !/^-?\d+(\.\d+)?$/.test(v.trim())) throw Error('Invalid numeric value');
  const n = Number(v);
  if (!Number.isFinite(n)) throw Error('Invalid numeric value');
  if (n < min || n > max) throw Error(`Out of range ${min}..${max}`);
  if (integer && !Number.isInteger(n)) throw Error('Expected integer');
  return n;
}

export const csv = (s: unknown): string[] => String(s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
