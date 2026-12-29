import { copy, dateOK, digest, hash, now, validHex } from './util.js';
import { safeMath } from './math.js';
import { receipt } from './ledger.js';
import { put, record, reqRecord } from './collections.js';
import type { Decision, ExecutionResult, Query, State } from './types.js';

/** Uniform denial shape used by callers that short-circuit before `policy`. */
export function denied(s: State, q: Query, reason: string): { ok: false; checks: string[]; request: Query } {
  const out = { ok: false as const, checks: [reason], request: copy(q) };
  return out;
}

/**
 * Fail-closed policy evaluation (blueprint §2.4 policy matrix). Returns every
 * failed check; on success `checks` is ['All local policy checks passed'].
 * `preview: true` is used by gateway-preview — identical evaluation, no execution.
 */
export function policy(s: State, q: Query, { preview = false } = {}): Decision {
  const errors: string[] = [];
  let a = record(s, 'agents', q.agent), t = record(s, 'tools', q.tool), c = record(s, 'caps', q.cap);
  let contract = c && record(s, 'contracts', c.contract);
  let op = t?.operation;
  const test = (yes: boolean, msg: string): void => { if (!yes) errors.push(msg); };
  test(!!a && a.status === 'active', 'Unknown or inactive agent');
  test(!!t && t.status === 'active', 'Unknown or inactive tool');
  test(!!c && c.status === 'active', 'Missing or revoked capability');
  test(!!contract && contract.status === 'active' && contract.agent === a?.id && contract.tool === t?.id && contract.scope === op, 'Contract binding mismatch');
  test(!!a && !!t && !!c && c.agent === a.id && c.tool === t.id && c.scope === op && a.caps.includes(op), 'Capability binding or scope mismatch');
  test(!!c && dateOK(c.expiry) && Date.parse(c.expiry) > Date.now() && Number.isInteger(c.remaining) && c.remaining > 0, 'Expired capability or exhausted quota');
  test(!!t && !!c && validHex(t.approved) && digest(t.artifact) === t.approved && c.fingerprint === t.approved, 'Observed tool artifact drift');
  test(!!a && Number.isFinite(a.trust) && a.trust >= s.settings.trust, 'Trust below policy');
  test(!s.revocations.some((r: any) => r.active && [q.agent, q.tool, q.cap].includes(r.target)), 'Revocation active');
  if (q.context || op === 'read') { const x = record(s, 'contexts', q.context || ''); test(!!x && x.status === 'active' && x.valid === true, 'Unknown, invalid or quarantined context'); }
  if (q.skill) { const x = record(s, 'skills', q.skill); test(!!x && x.locked && x.validated && digest(x.manifest) === x.digest, 'Skill not valid and locked'); }
  test(typeof q.input === 'string' && q.input.length <= 10000, 'Input too large or malformed');
  if (q.requireKey || q.bearer) {
    const k = s.keys.find((x: any) => x.hash === hash(q.bearer || ''));
    test(!!k && k.status === 'active' && dateOK(k.expiry) && Date.parse(k.expiry) > Date.now() && k.scopes.includes(op) && Number.isInteger(k.usage) && Number.isInteger(k.limit) && k.usage < k.limit, 'Key missing, expired, wrong scope or quota exhausted');
  }
  if (op === 'note') {
    const ap = record(s, 'approvals', q.approval || '');
    test(!!ap && ap.status === 'approved' && ap.binding === digest({ agent: q.agent, tool: q.tool, cap: q.cap, input: q.input, context: q.context || '', skill: q.skill || '' }) && dateOK(ap.expiry) && Date.parse(ap.expiry) > Date.now(), 'Exact, unused approval required');
  }
  return { ok: errors.length === 0, checks: errors.length ? errors : ['All local policy checks passed'], operation: op };
}

/** Strip secret material before a query is stored in a replay capture. */
export const sanitized = (q: Query): Record<string, unknown> => ({ agent: q.agent, tool: q.tool, cap: q.cap, context: q.context || '', skill: q.skill || '', input: q.input || '', approval: q.approval || '', requireKey: !!q.requireKey, keyUsed: !!q.bearer });

/**
 * Evaluate, then execute the reference operation. Always writes an audit
 * event, a replay capture (snapshot, no key material) and a `gateway`
 * receipt linking all three by digest. Executor failure → status ERROR
 * (still recorded). `remaining`/key usage decrement only on success.
 */
export function execute(s: State, q: Query): ExecutionResult {
  const snapshot = { agents: copy(s.agents), tools: copy(s.tools), contracts: copy(s.contracts), caps: copy(s.caps), contexts: copy(s.contexts), skills: copy(s.skills), revocations: copy(s.revocations), approvals: copy(s.approvals), keys: [] };
  const gate = policy(s, q), safe = sanitized(q);
  let output = '', status: ExecutionResult['status'] = gate.ok ? 'ALLOW' : 'DENY';
  if (gate.ok) {
    try {
      switch (gate.operation) {
        case 'hash': output = hash(q.input); break;
        case 'calculate': output = String(safeMath(q.input)); break;
        case 'read': output = reqRecord(s, 'contexts', q.context || '').body; break;
        case 'note': put(s, 'notes', { text: q.input, source: 'local gateway' }); reqRecord(s, 'approvals', q.approval || '').status = 'consumed'; output = 'Local note appended'; break;
        default: throw Error('No local executor');
      }
      reqRecord(s, 'caps', q.cap).remaining--;
      if (q.bearer) { const k = s.keys.find((x: any) => x.hash === hash(q.bearer)); if (k) k.usage++; }
    } catch (e) { status = 'ERROR'; output = (e as Error).message; }
  }
  const capture: Record<string, unknown> = { request: safe, decision: status, output, checks: gate.checks, policy: copy(s.settings), snapshot };
  const ev = put(s, 'events', { type: 'gateway', detail: { request: safe, decision: status, output, checks: gate.checks }, ts: now() });
  capture.event = ev.id;
  const storedCapture = put(s, 'replays', capture);
  const r = receipt(s, 'gateway', { event: ev.id, eventDigest: digest(ev), captureId: storedCapture.id, captureDigest: digest(storedCapture), request: safe, decision: status, output, checks: gate.checks });
  return { status, output, checks: gate.checks, receipt: r.hash };
}
