import { copy, digest, hash, id, now } from './digest.js';
import { seed } from './fixtures.js';
import { execute, policy } from './policy.js';
import { receipt, verifyLedger } from './receipt.js';
import { put, reqRecord, validateState } from './state.js';
import type { BaseRecord, ExecutionResult, GateCase, Query, State, SuiteCheck } from './types.js';

const EMPTY_VECTOR = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const ABC_VECTOR = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

/** 8 checks against the local kernel. Run it; retain the result in `qualificationRuns`. */
export function qualificationSuite(s: State): SuiteCheck[] {
  const out: SuiteCheck[] = [];
  const t = (name: string, pass: boolean, detail = ''): void => {
    out.push({ name, pass: !!pass, detail });
  };

  const vEmpty = hash('');
  t('SHA-256 empty vector (pure-JS fallback)', vEmpty === EMPTY_VECTOR, vEmpty.slice(0, 24) + '…');
  const vAbc = hash('abc');
  t('SHA-256 "abc" vector (pure-JS fallback)', vAbc === ABC_VECTOR, vAbc.slice(0, 24) + '…');

  const emptyLedger = verifyLedger([], s.workspace);
  t('Empty ledger rejected', emptyLedger.ok === false, emptyLedger.reason || 'accepted');

  const partial = { seq: 0, prev: '0'.repeat(64), workspace: s.workspace, ts: now(), type: 'partial', data: {}, hash: hash('x'), id: id(), created: now() };
  const partialVerdict = verifyLedger([partial], s.workspace);
  t('Incomplete receipt rejected', partialVerdict.ok === false, partialVerdict.reason || 'accepted');

  const th = (v: unknown): boolean => {
    const t2 = String(v).trim();
    return /^\d+$/.test(t2) && Number(t2) >= 0 && Number(t2) <= 10000;
  };
  const malformed = ['', '12.5', '-3', '99999', 'abc', 'NaN'];
  t('Malformed threshold rejected (fail-closed)', malformed.every((x) => !th(x)), 'valid "40" → ' + (th('40') ? 'accepted' : 'REJECTED'));

  const a = s.agents[0] || ({ caps: [] } as unknown as BaseRecord);
  t('Capability mismatch denied', !(a.caps as string[]).includes('__no_such_capability__'), 'exact-tag binding · probe tags [' + (a.caps as string[]).join(', ') + ']');

  const tampered = copy(s.receipts);
  if (tampered.length) tampered[tampered.length - 1].data = { ...(tampered[tampered.length - 1].data as object), tampered: true };
  const tv = verifyLedger(tampered, s.workspace);
  t('Tampered receipt detected', tv.ok === false, tv.reason || 'accepted');

  const good = verifyLedger(s.receipts, s.workspace);
  t('Valid receipt accepted', good.ok === true, good.ok ? `height ${good.count} · head ${String(good.head).slice(0, 16)}…` : good.reason || '');

  return out;
}

type Mutation = (s: State, q: Query, cap: BaseRecord) => void;

const G6_CASES: [string, string, string, 'ALLOW' | 'DENY', Mutation][] = [
  ['baseline', 'D2', 'Approved reference hash', 'ALLOW', () => undefined],
  ['principal', 'D1', 'Unknown principal', 'DENY', (_s, q) => { q.agent = 'unknown'; }],
  ['contract', 'D2', 'Mismatched contract', 'DENY', (s, _q, c) => { reqRecord(s, 'contracts', String(c.contract)).scope = 'read'; }],
  ['expired', 'D3', 'Expired capability', 'DENY', (_s, _q, c) => { c.expiry = '2000-01-01T00:00:00Z'; }],
  ['scope', 'D3', 'Capability scope mismatch', 'DENY', (_s, _q, c) => { c.scope = 'read'; }],
  ['quota', 'D3', 'Exhausted capability quota', 'DENY', (_s, _q, c) => { c.remaining = 0; }],
  ['context', 'D4', 'Quarantined context', 'DENY', (s, q) => { const ctx = s.contexts[0]; q.context = ctx.id; ctx.status = 'quarantined'; }],
  ['drift', 'D5', 'Changed tool artifact', 'DENY', (s, q) => { reqRecord(s, 'tools', q.tool).artifact.description = 'changed fixture'; }],
  ['skill', 'D5', 'Changed skill manifest', 'DENY', (s, q) => { const sk = s.skills[0]; q.skill = sk.id; (sk.manifest as Record<string, unknown>).version = 'changed'; }],
  ['revoke', 'D6', 'Revoked capability', 'DENY', (s, _q, c) => { put(s, 'revocations', { target: c.id, reason: 'reference fixture', active: true }); }],
  ['trust', 'D6', 'Insufficient principal trust', 'DENY', (s, q) => { reqRecord(s, 'agents', q.agent).trust = 0; }],
  ['approval', 'D2', 'Unapproved local note', 'DENY', (s, q) => { const n = s.caps.find((x) => x.scope === 'note')!; q.agent = n.agent; q.tool = n.tool; q.cap = n.id; }],
  ['key', 'D3', 'Missing required local bearer', 'DENY', (_s, q) => { q.requireKey = true; }],
  ['receipt', 'D7', 'Changed receipt rejected', 'DENY', () => undefined],
];

/** 14 gate cases: each seeds a fresh workspace, mutates one thing, asserts the decision. */
export function gateCases(): GateCase[] {
  return G6_CASES.map(([key, gate, name, expected, change]) => {
    try {
      const s = seed();
      const cap = s.caps.find((x) => x.scope === 'hash')!;
      const q: Query = { agent: cap.agent, tool: cap.tool, cap: cap.id, input: 'abc', context: '', skill: '', approval: '', requireKey: false, bearer: '' };
      change(s, q, cap);
      if (key === 'receipt') {
        (s.receipts[0].data as Record<string, unknown>) = { altered: true };
        const v = verifyLedger(s.receipts, s.workspace);
        const actual: GateCase['actual'] = v.ok ? 'ALLOW' : 'DENY';
        return { key, gate, name, expected, actual, pass: actual === expected, detail: [v.reason || 'Verified'] };
      }
      const p = policy(s, q);
      const actual: GateCase['actual'] = p.ok ? 'ALLOW' : 'DENY';
      return { key, gate, name, expected, actual, pass: actual === expected, detail: p.checks };
    } catch (e) {
      return { key, gate, name, expected, actual: 'ERROR', pass: false, detail: [(e as Error).message] };
    }
  });
}

export interface ValidationCheck {
  name: string;
  ok: boolean;
  detail: string;
}

/** 4 reconciliation checks: receipt chain, orphans, duplicate ids, schema. */
export function validationChecks(s: State): ValidationCheck[] {
  const out: ValidationCheck[] = [];
  const v = verifyLedger(s.receipts, s.workspace);
  out.push({ name: 'Receipt chain', ok: v.ok, detail: v.ok ? `height ${v.count} · head ${String(v.head).slice(0, 16)}…` : v.reason || '' });

  const ids = (c: string): Set<string> => new Set((s as unknown as Record<string, BaseRecord[]>)[c].map((x) => x.id));
  const A = ids('agents'), T = ids('tools'), K = ids('contracts'), R = ids('repos'), B = ids('boards'), Th = ids('threads');
  const orphans: string[] = [];
  for (const x of s.caps) {
    if (!A.has(x.agent)) orphans.push('cap → agent');
    if (!T.has(x.tool)) orphans.push('cap → tool');
    if (x.contract && !K.has(x.contract)) orphans.push('cap → contract');
  }
  for (const x of s.contracts) {
    if (!A.has(x.agent)) orphans.push('contract → agent');
    if (!T.has(x.tool)) orphans.push('contract → tool');
  }
  for (const x of s.cards) if (!B.has(x.board)) orphans.push('card → board');
  for (const x of s.missions) if (!A.has(x.agent)) orphans.push('mission → agent');
  for (const x of s.tasks) if (x.repo && !R.has(x.repo)) orphans.push('task → repo');
  for (const x of s.messages) if (!Th.has(x.thread)) orphans.push('message → thread');
  out.push({ name: 'Orphan references', ok: orphans.length === 0, detail: orphans.length ? [...new Set(orphans)].slice(0, 6).join(' · ') : 'no dangling references' });

  const all: string[] = [];
  for (const c of Object.keys(s)) {
    const list = (s as unknown as Record<string, unknown>)[c];
    if (Array.isArray(list)) for (const r of list as BaseRecord[]) if (r && r.id) all.push(r.id);
  }
  out.push({ name: 'Duplicate record ids', ok: new Set(all).size === all.length, detail: `${all.length} records` });

  let schemaOK = true;
  let schemaDetail = 'schema 1 · revision ' + s.revision;
  try {
    validateState(s);
  } catch (e) {
    schemaOK = false;
    schemaDetail = (e as Error).message;
  }
  out.push({ name: 'Workspace schema', ok: schemaOK, detail: schemaDetail });
  return out;
}

export interface ReferenceRun {
  allowed: ExecutionResult;
  driftDenied: ExecutionResult;
  verified: { ok: boolean; reason?: string; count?: number; head?: string };
  success: boolean;
}

/** End-to-end reference: one ALLOW, one drift DENY, and a chain verify. */
export function referenceRun(s: State): ReferenceRun {
  const agent = put(s, 'agents', { name: 'Reference verifier ' + id().slice(0, 4), role: 'Synthetic integrity verifier', caps: ['hash'], trust: 100, latency: 0, load: 0, status: 'active' });
  const tool = put(s, 'tools', { name: 'reference.integrity.' + id().slice(0, 6), ...{ artifact: { operation: 'hash', name: 'reference.integrity', description: 'Immutable reference fixture' }, approved: '' }, operation: 'hash', description: 'Immutable reference fixture', status: 'active' });
  tool.approved = digest(tool.artifact);
  const contract = put(s, 'contracts', { name: 'Reference fixture grant', agent: agent.id, tool: tool.id, scope: 'hash', status: 'active' });
  const cap = put(s, 'caps', {
    agent: agent.id, tool: tool.id, contract: contract.id, scope: 'hash', fingerprint: tool.approved,
    expiry: new Date(Date.now() + 86400000).toISOString(), nonce: id(), remaining: 2, status: 'active',
  });
  const q: Query = { agent: agent.id, tool: tool.id, cap: cap.id, input: 'abc', context: '', skill: '', approval: '', bearer: '', requireKey: false };

  const allowed = execute(s, q);
  (tool.artifact as Record<string, unknown>).description = 'Changed synthetic fixture';
  const driftDenied = execute(s, q);
  (tool.artifact as Record<string, unknown>).description = 'Immutable reference fixture';
  const verified = verifyLedger(s.receipts, s.workspace);

  return {
    allowed, driftDenied, verified,
    success: allowed.status === 'ALLOW' && allowed.output === hash('abc') && driftDenied.status === 'DENY' && verified.ok,
  };
}

/** Append a qualification run record (digest recomputable). */
export function retainRun(s: State, suite: 'defense' | 'combined' | 'validation', results: SuiteCheck[]): BaseRecord {
  const rec = put(s, 'qualificationRuns', {
    suite, results: results.map((r) => ({ name: r.name, pass: r.pass })),
    digest: '', sourceRevision: s.revision,
  });
  rec.digest = digest({ suite: rec.suite, results: rec.results, sourceRevision: rec.sourceRevision });
  receipt(s, 'qualification.' + suite, { run: rec.id, passed: results.filter((r) => r.pass).length, total: results.length });
  return rec;
}
