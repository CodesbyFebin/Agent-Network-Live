import { digest, dateOK, id, now, validHex, validStr } from './util.js';
import type { Checkpoint, Receipt, State, VerifyResult } from './types.js';
import { put } from './collections.js';

export const GENESIS_PREV = '0'.repeat(64);

/**
 * Append one receipt to the chain (mutates `s.receipts`, returns the record).
 * hash = digest({seq, prev, workspace, ts, type, data}) — blueprint §2.4.
 */
export function receipt(s: State, type: string, data: unknown): Receipt {
  const prev = s.receipts.at(-1);
  const body = { seq: s.receipts.length, prev: prev?.hash || GENESIS_PREV, workspace: s.workspace, ts: now(), type, data };
  const r: Receipt = { ...body, hash: digest(body), id: id(), created: body.ts };
  s.receipts.push(r);
  return r;
}

/**
 * Verify a receipt chain. Rejects: empty ledger, wrong seq, wrong workspace,
 * broken prev link, bad ts/created/type/id/hash, digest mismatch, and a
 * mismatching external checkpoint pin. Never throws — returns {ok, reason}.
 */
export function verifyLedger(list: Receipt[], workspace: string, pin?: Checkpoint): VerifyResult {
  if (!Array.isArray(list) || !list.length) return { ok: false, reason: 'Empty ledger' };
  let prev = GENESIS_PREV;
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (!r || r.seq !== i || r.workspace !== workspace || r.prev !== prev || !dateOK(r.ts) || !validStr(r.type, 100) || !validHex(r.hash) || r.created !== r.ts || !validStr(r.id, 100)) {
      return { ok: false, reason: 'Invalid sequence, identity or linkage at ' + i };
    }
    const { hash: h, id: _id, created: _created, ...body } = r;
    if (digest(body) !== h) return { ok: false, reason: 'Digest mismatch at ' + i };
    prev = h;
  }
  if (pin && (pin.workspace !== workspace || pin.count !== list.length || pin.head !== prev)) {
    return { ok: false, reason: 'External checkpoint mismatch' };
  }
  return { ok: true, count: list.length, head: prev, reason: pin ? 'Matches supplied checkpoint' : 'Hash consistency only — no external checkpoint' };
}

/** Append an audit event **and** a receipt for it — the audit trail helper. */
export function audit(s: State, type: string, detail: unknown): Receipt {
  put(s, 'events', { type, detail, ts: now() });
  return receipt(s, type, detail);
}

/** Current chain head as a checkpoint pin. */
export function checkpointOf(s: State): Checkpoint {
  return { workspace: s.workspace, count: s.receipts.length, head: s.receipts.length ? s.receipts[s.receipts.length - 1].hash : GENESIS_PREV };
}
