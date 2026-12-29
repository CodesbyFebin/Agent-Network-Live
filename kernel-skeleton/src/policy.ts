import { copy, dateOK, digest, hash, id, now, validHex } from './digest.js';
import { safeMath } from './math.js';
import { receipt } from './receipt.js';
import { evaluateChainRule } from './security.js';
import { record } from './state.js';
import type { BaseRecord, Decision, ExecutionResult, Query, State } from './types.js';

/** Strip secrets before a query is stored in a replay capture. */
export function sanitized(q: Query): Query {
  return { ...q, bearer: q.bearer ? '***' : '' };
}

/** Fail-closed policy evaluation. Returns every failed check, never throws on a bad query. */
export function policy(s: State, q: Query): Decision {
  const checks: string[] = [];
  const agent = record(s, 'agents', q.agent);
  const tool = record(s, 'tools', q.tool);
  const cap = record(s, 'caps', q.cap);
  const contract = cap ? record(s, 'contracts', String(cap.contract)) : undefined;
  const op = tool ? String(tool.operation) : '';

  if (!agent || agent.status !== 'active') checks.push('Unknown or inactive agent');
  if (!tool || tool.status !== 'active') checks.push('Unknown or inactive tool');
  if (!cap || cap.status !== 'active') checks.push('Missing or revoked capability');
  if (!contract || contract.status !== 'active' || contract.agent !== agent?.id || contract.tool !== tool?.id || contract.scope !== op) {
    checks.push('Contract binding mismatch');
  }
  if (!agent || !tool || !cap || cap.agent !== agent.id || cap.tool !== tool.id || cap.scope !== op || !(agent.caps as string[]).includes(op)) {
    checks.push('Capability binding or scope mismatch');
  }
  if (!cap || !dateOK(cap.expiry) || Date.parse(cap.expiry) <= Date.now() || !Number.isInteger(cap.remaining) || cap.remaining <= 0) {
    checks.push('Expired capability or exhausted quota');
  }
  if (!tool || !cap || !validHex(tool.approved) || digest(tool.artifact) !== tool.approved || cap.fingerprint !== tool.approved) {
    checks.push('Observed tool artifact drift');
  }
  if (!agent || !Number.isFinite(agent.trust) || (agent.trust as number) < s.settings.trust) {
    checks.push('Insufficient principal trust');
  }

  if (q.context) {
    const ctx = record(s, 'contexts', q.context);
    if (!ctx || ctx.status !== 'active' || ctx.valid !== true) checks.push('Quarantined or invalid context');
  }
  if (q.skill) {
    const sk = record(s, 'skills', q.skill);
    if (!sk || sk.locked !== true || sk.validated !== true || digest(sk.manifest) !== sk.digest) {
      checks.push('Unlocked, unvalidated or changed skill');
    }
  }
  if (op === 'note') {
    const ap = q.approval ? record(s, 'approvals', q.approval) : undefined;
    const binding = `${q.agent}:${q.tool}:note`;
    if (!ap || ap.status !== 'accepted' || !dateOK(ap.expiry) || Date.parse(ap.expiry) <= Date.now() || ap.binding !== binding) {
      checks.push('Human approval required for irreversible action');
    }
  }
  if (s.revocations.some((r) => r.active === true && (r.target === q.agent || r.target === q.tool || r.target === q.cap))) {
    checks.push('Target revoked');
  }
  if (q.requireKey) {
    const key = s.keys.find(
      (k) => k.hash === hash(String(q.bearer || '')) && k.status === 'active' && dateOK(k.expiry) && Date.parse(k.expiry) > Date.now(),
    );
    if (!q.bearer || !key) checks.push('Missing or invalid local bearer key');
  }

  const recentOps: string[] = s.replays
    .slice(-2)
    .map((r) => {
      const req = (r.request || {}) as { tool?: string };
      const t = req.tool ? record(s, 'tools', req.tool) : undefined;
      return t ? String(t.operation) : '';
    })
    .filter(Boolean);
  const chain = s.chainRules.find((r) => r.enabled === true && evaluateChainRule(r as never, recentOps).matched);
  if (chain) checks.push('ChainReact: prohibited effect sequence');

  return { ok: checks.length === 0, operation: op, checks };
}

/** Evaluate, then execute the reference operation. Always writes a receipt and a replay capture. */
export function execute(s: State, q: Query): ExecutionResult {
  const decision = policy(s, q);
  const snapshot = {
    agents: copy(s.agents), tools: copy(s.tools), contracts: copy(s.contracts), caps: copy(s.caps),
    contexts: copy(s.contexts), skills: copy(s.skills), revocations: copy(s.revocations),
    approvals: copy(s.approvals), keys: copy(s.keys),
  };

  if (!decision.ok) {
    const rec = receipt(s, 'gateway.denied', { request: sanitized(q), checks: decision.checks });
    s.replays.push({ id: id(), created: now(), request: sanitized(q), decision: 'DENY', output: '', checks: decision.checks, policy: { ok: false }, snapshot });
    return { status: 'DENY', output: '', checks: decision.checks, receipt: rec };
  }

  let output = '';
  switch (decision.operation) {
    case 'hash':
      output = hash(q.input);
      break;
    case 'read': {
      const ctx = q.context ? record(s, 'contexts', q.context) : undefined;
      output = ctx ? String(ctx.body) : '';
      break;
    }
    case 'calculate':
      output = String(safeMath(q.input));
      break;
    case 'note':
      s.notes.push({ id: id(), created: now(), text: q.input.slice(0, 2000), source: 'gateway' });
      output = 'note recorded';
      break;
    default:
      output = '';
  }

  const cap = record(s, 'caps', q.cap) as BaseRecord | undefined;
  if (cap && typeof cap.remaining === 'number') cap.remaining = Math.max(0, cap.remaining - 1);

  const rec = receipt(s, 'gateway.allow', { request: sanitized(q), operation: decision.operation, checks: decision.checks });
  s.replays.push({ id: id(), created: now(), request: sanitized(q), decision: 'ALLOW', output, checks: decision.checks, policy: { ok: true }, snapshot });
  return { status: 'ALLOW', output, checks: decision.checks, receipt: rec };
}
