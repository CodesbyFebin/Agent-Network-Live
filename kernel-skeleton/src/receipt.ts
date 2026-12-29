import { digest, dateOK, id, now, validHex, validStr } from './digest.js';
import type { Checkpoint, Receipt, State } from './types.js';

export const GENESIS_PREV = '0'.repeat(64);

/**
 * Append one receipt to the chain (mutates `s.receipts`, returns the record).
 * hash = digest({seq, prev, workspace, ts, type, data})
 */
export function receipt(s: State, type: string, data: unknown): Receipt {
  const prev = s.receipts.length ? s.receipts[s.receipts.length - 1].hash : GENESIS_PREV;
  const body = {
    seq: s.receipts.length,
    prev,
    workspace: s.workspace,
    ts: now(),
    type,
    data,
  };
  const r: Receipt = { ...body, hash: digest(body), id: id(), created: body.ts };
  s.receipts.push(r);
  return r;
}

export interface VerifyResult {
  ok: boolean;
  count?: number;
  head?: string;
  reason?: string;
}

/**
 * Verify a receipt chain.
 * Rejects: empty, wrong seq, wrong workspace, broken prev link, bad ts/created,
 * bad type/id/hash, digest mismatch, and a mismatching external checkpoint pin.
 */
export function verifyLedger(list: Receipt[], workspace: string, pin?: Checkpoint): VerifyResult {
  if (!Array.isArray(list) || !list.length) return { ok: false, reason: 'Empty ledger' };
  let prev = GENESIS_PREV;

  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (
      !r ||
      r.seq !== i ||
      r.workspace !== workspace ||
      r.prev !== prev ||
      !dateOK(r.ts) ||
      !validStr(r.type, 100) ||
      !validHex(r.hash) ||
      r.created !== r.ts ||
      !validStr(r.id, 100)
    ) {
      return { ok: false, reason: 'Invalid sequence, identity or linkage at ' + i };
    }
    const { hash: h, id: _id, created: _created, ...body } = r;
    if (digest(body) !== h) return { ok: false, reason: 'Digest mismatch at ' + i };
    prev = h;
  }

  if (pin && (pin.workspace !== workspace || pin.count !== list.length || pin.head !== prev)) {
    return { ok: false, reason: 'External checkpoint mismatch' };
  }
  return { ok: true, count: list.length, head: prev };
}

/** Current chain head as a checkpoint (for `receipts verify --pin`). */
export function checkpointOf(s: State): Checkpoint {
  return {
    workspace: s.workspace,
    count: s.receipts.length,
    head: s.receipts.length ? s.receipts[s.receipts.length - 1].hash : GENESIS_PREV,
  };
}
