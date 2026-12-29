/* =====================================================================
 * AgentNetwork.live — Live v2 Unified · kernel types
 * ---------------------------------------------------------------------
 * The kernel is isomorphic: the same source runs in the browser, Node,
 * Tauri, the Android WebView and the CLI. No DOM, no network, no storage.
 * ===================================================================== */

/** The 50 collections of the workspace (blueprint §5). */
export const COLLECTIONS = [
  'agents', 'templates', 'tools', 'contracts', 'caps', 'contexts', 'skills', 'tokens',
  'revocations', 'approvals', 'missions', 'findings', 'incidents', 'swarms', 'connections',
  'jobs', 'threads', 'messages', 'boards', 'cards', 'cells', 'repos', 'files', 'branches',
  'commits', 'prs', 'tasks', 'releases', 'deployments', 'events', 'receipts', 'keys',
  'replays', 'packs', 'snapshots', 'notes', 'deps', 'alerts', 'experiments', 'bounties',
  'huntResults', 'arenaSubs', 'moduleActs', 'readiness', 'chainRules', 'qualificationRuns',
  'catalogReviews', 'branchStudies', 'boardRegions', 'boardContributions',
] as const;

export type Collection = (typeof COLLECTIONS)[number];

/** Every record carries `id` (24-hex) and `created` (ISO-8601). */
export interface BaseRecord {
  id: string;
  created: string;
  [field: string]: any;
}

/** One hash-chained ledger entry (blueprint §2.4). */
export interface Receipt {
  seq: number;
  prev: string;
  workspace: string;
  ts: string;
  type: string;
  data: unknown;
  hash: string;
  id: string;
  created: string;
}

export interface Settings {
  trust: number;
  maxRisk: number;
  requiredChecks: number;
  minSpec: number;
  localOnly: true;
}

export type State = {
  schema: 1;
  workspace: string;
  revision: number;
  settings: Settings;
  receipts: Receipt[];
} & { [K in Exclude<Collection, 'receipts'>]: BaseRecord[] };

/** A tool-call query evaluated by `policy` and executed by `execute`. */
export interface Query {
  agent: string;
  tool: string;
  cap: string;
  input: string;
  context?: string;
  skill?: string;
  approval?: string;
  bearer?: string;
  requireKey?: boolean;
}

export interface Decision {
  ok: boolean;
  operation: string;
  checks: string[];
}

export interface ExecutionResult {
  status: 'ALLOW' | 'DENY';
  output: string;
  checks: string[];
  receipt?: Receipt;
}

export interface SuiteCheck {
  name: string;
  pass: boolean;
  detail: string;
}

export interface GateCase {
  key: string;
  gate: string;
  name: string;
  expected: 'ALLOW' | 'DENY';
  actual: 'ALLOW' | 'DENY' | 'ERROR';
  pass: boolean;
  detail: string[];
}

export interface Checkpoint {
  workspace: string;
  count: number;
  head: string;
}

export type FieldType = 's' | 'b' | 'n' | 'a' | 'o';

export type CollectionSchema = Record<string, FieldType>;
