import { digest, id, num, validStr } from './digest.js';
import { verifyLedger } from './receipt.js';
import { COLLECTIONS, type BaseRecord, type Collection, type CollectionSchema, type State } from './types.js';

export const MAX_RECORDS = 5000;

/** Field schema per collection (types: s string · b boolean · n number · a array · o object). */
export const SCHEMAS: Partial<Record<string, CollectionSchema>> = {
  agents: { name: 's', role: 's', caps: 'a', trust: 'n', latency: 'n', load: 'n', status: 's' },
  templates: { name: 's', role: 's', caps: 'a', trust: 'n', connected: 'b', published: 'b' },
  tools: { name: 's', operation: 's', description: 's', artifact: 'o', approved: 's', status: 's' },
  contracts: { name: 's', agent: 's', tool: 's', scope: 's', status: 's' },
  caps: { agent: 's', tool: 's', contract: 's', scope: 's', fingerprint: 's', expiry: 's', nonce: 's', remaining: 'n', status: 's' },
  contexts: { name: 's', body: 's', valid: 'b', status: 's' },
  skills: { name: 's', version: 's', manifest: 'o', digest: 's', locked: 'b', validated: 'b' },
  tokens: { skill: 's', version: 's', fingerprint: 's', expiry: 's', status: 's' },
  revocations: { target: 's', reason: 's', active: 'b' },
  approvals: { title: 's', risk: 'n', binding: 's', expiry: 's', status: 's' },
  missions: { title: 's', agent: 's', risk: 's', stage: 'n', status: 's' },
  findings: { title: 's', source: 's', status: 's' },
  incidents: { title: 's', detail: 's', severity: 's', status: 's' },
  swarms: { name: 's', lead: 's', objective: 's', required: 'a', members: 'a', status: 's' },
  connections: { from: 's', to: 's' },
  jobs: { title: 's', agent: 's', kind: 's', input: 's', status: 's' },
  threads: { title: 's', agent: 's', score: 'n' },
  messages: { thread: 's', role: 's', text: 's' },
  boards: { name: 's' },
  cards: { board: 's', title: 's', column: 's', contributions: 'a', approved: 'b' },
  cells: { title: 's', type: 's', source: 's', output: 's' },
  repos: { name: 's', branch: 's' },
  files: { repo: 's', path: 's', content: 's', previous: 's' },
  branches: { repo: 's', name: 's' },
  commits: { repo: 's', message: 's', files: 'a', hash: 's' },
  prs: { repo: 's', title: 's', branch: 's', detail: 's', status: 's', review: 'b' },
  tasks: { title: 's', repo: 's', spec: 's', risk: 's', stage: 's', checks: 'a', notes: 'a' },
  releases: { name: 's', version: 's', task: 's', status: 's' },
  deployments: { release: 's', env: 's', status: 's' },
  events: { type: 's', detail: 'o', ts: 's' },
  replays: { request: 'o', decision: 's', output: 's', checks: 'a', policy: 'o', snapshot: 'o' },
  packs: { name: 's', source: 's', content: 's', hash: 's' },
  snapshots: { checkpoint: 'o' },
  notes: { text: 's', source: 's' },
  bounties: { title: 's', scope: 's', severity: 's', reward: 'n', status: 's', authorized: 'b' },
  huntResults: { bounty: 's', title: 's', severity: 's', detail: 's', status: 's', evidenceHash: 's', checks: 'a' },
  arenaSubs: { challenge: 's', summary: 's', digest: 's', checks: 'a', score: 'n' },
  moduleActs: { name: 's', active: 'b' },
  readiness: { name: 's', checked: 'b' },
  chainRules: { first: 's', second: 's', severity: 's', enabled: 'b' },
  qualificationRuns: { suite: 's', results: 'a', digest: 's', sourceRevision: 'n' },
  catalogReviews: { key: 's', status: 's', note: 's' },
  branchStudies: { capture: 's', threshold: 'n', trustDelta: 'n', capPresent: 'b', result: 'o', idempotency: 's' },
  boardRegions: { board: 's', name: 's', seq: 'n' },
  boardContributions: { region: 's', author: 's', title: 's', content: 's', contentDigest: 's', status: 's', flags: 'a', claim: 's', reviewer: 's' },
};

const shape = (v: unknown, t: 's' | 'b' | 'n' | 'a' | 'o'): boolean => {
  if (t === 's') return typeof v === 'string';
  if (t === 'b') return typeof v === 'boolean';
  if (t === 'n') return typeof v === 'number' && Number.isFinite(v);
  if (t === 'a') return Array.isArray(v);
  return v !== null && typeof v === 'object' && !Array.isArray(v);
};

export const CARD_COLUMNS = ['Intake', 'Active', 'Review', 'Done'] as const;
export const CELL_TYPES = ['markdown', 'text', 'arithmetic', 'sha256'] as const;
export const REVIEW_STATES = ['not-started', 'in-review', 'blocked', 'ready-for-review', 'retired'] as const;

/** Empty workspace (schema 1). */
export function fresh(workspaceId: string = id()): State {
  const s: Record<string, unknown> = {
    schema: 1,
    workspace: workspaceId,
    revision: 0,
    settings: { trust: 70, maxRisk: 60, requiredChecks: 4, minSpec: 20, localOnly: true },
  };
  for (const c of COLLECTIONS) s[c] = [];
  return s as State;
}

/** Create a record in a collection (mutates `s`). */
export function put(s: State, collection: Exclude<Collection, 'receipts'>, value: Record<string, unknown>): BaseRecord {
  const list = s[collection] as BaseRecord[];
  if (!list) throw new Error('Invalid collection: ' + collection);
  if (list.length >= MAX_RECORDS) throw new Error('Collection limit reached');
  const r: BaseRecord = { id: id(), created: new Date().toISOString(), ...value };
  list.push(r);
  return r;
}

export const record = (s: State, collection: string, rid: string): BaseRecord | undefined =>
  (s[collection as 'agents'] as BaseRecord[] | undefined)?.find((x) => x.id === rid);

export function reqRecord(s: State, collection: string, rid: string): BaseRecord {
  const r = record(s, collection, rid);
  if (!r) throw new Error('Missing ' + collection + ' record');
  return r;
}

/** Validate the whole workspace. Throws on the first violation (fail closed). */
export function validateState(s: State): true {
  if (!s || s.schema !== 1 || !validStr(s.workspace, 100) || !Number.isInteger(s.revision) || s.revision < 0) {
    throw new Error('Invalid workspace schema');
  }
  if (!s.settings || s.settings.localOnly !== true) throw new Error('Invalid settings');
  num(s.settings.trust);
  num(s.settings.maxRisk);
  num(s.settings.requiredChecks, 1, 4, true);
  num(s.settings.minSpec, 0, 10000, true);

  let count = 0;
  const seen = new Set<string>();
  for (const c of COLLECTIONS) {
    const list = (s as unknown as Record<string, unknown>)[c];
    if (!Array.isArray(list) || list.length > MAX_RECORDS) throw new Error('Invalid ' + c + ' collection');
    for (const r of list as BaseRecord[]) {
      if (!r || typeof r !== 'object' || Array.isArray(r) || !validStr(r.id, 100) || seen.has(r.id) || !validStr(r.created)) {
        throw new Error('Invalid/duplicate ' + c + ' record');
      }
      seen.add(r.id);
      count++;
    }
  }
  if (count > MAX_RECORDS) throw new Error('Workspace record limit exceeded');

  for (const [c, fields] of Object.entries(SCHEMAS)) {
    if (!fields) continue;
    for (const r of (s as unknown as Record<string, BaseRecord[]>)[c]) {
      for (const [k, t] of Object.entries(fields)) {
        if (!shape(r[k], t)) throw new Error('Invalid ' + c + '.' + k);
      }
    }
  }
  for (const c of s.cards) {
    if (!(CARD_COLUMNS as readonly string[]).includes(c.column)) throw new Error('Invalid card');
  }
  for (const c of s.cells) {
    if (!(CELL_TYPES as readonly string[]).includes(c.type) || String(c.source).length > 10000) throw new Error('Invalid cell');
  }
  for (const m of s.missions) num(m.stage, 0, 5, true);
  for (const r of s.qualificationRuns) {
    if (!['defense', 'combined', 'validation'].includes(r.suite) || !Number.isInteger(r.sourceRevision)) {
      throw new Error('Invalid qualification run');
    }
    if (digest({ suite: r.suite, results: r.results, sourceRevision: r.sourceRevision }) !== r.digest) {
      throw new Error('Invalid qualification run digest');
    }
  }
  for (const r of s.catalogReviews) {
    if (!(REVIEW_STATES as readonly string[]).includes(r.status)) throw new Error('Invalid catalog review status');
  }
  const v = verifyLedger(s.receipts, s.workspace);
  if (!v.ok) throw new Error('Receipt chain invalid: ' + v.reason);
  return true;
}

/** Copy-on-write mutation with revision bump (the write protocol of the standalone). */
export function tx<T>(s: State, fn: (next: State) => T): { state: State; result: T } {
  const next = JSON.parse(JSON.stringify(s)) as State;
  const result = fn(next);
  next.revision++;
  validateState(next);
  return { state: next, result };
}
