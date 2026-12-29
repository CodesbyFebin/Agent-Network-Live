/* =====================================================================
 * AgentNetwork.live — Live v2 Unified · kernel types
 * ---------------------------------------------------------------------
 * The kernel is isomorphic: the same source runs in the browser, Node,
 * Tauri, the Android WebView and the CLI. No DOM, no network, no storage.
 * Semantics are ported 1:1 from the standalone behavioural reference
 * (`agentnetwork-live-v2.html`); the blueprint (§2.4–§2.6, §5) documents
 * what this file types.
 * ===================================================================== */

/** The 50 workspace collections (blueprint §5). */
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
export interface Rec {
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
  data: any;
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

/**
 * The workspace envelope (schema 1). Collection arrays are accessed by
 * name, so the index signature is part of the contract.
 */
export interface State {
  schema: 1;
  workspace: string;
  revision: number;
  settings: Settings;
  receipts: Receipt[];
  [collection: string]: any;
}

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
  checks: string[];
  operation: string;
}

export interface ExecutionResult {
  status: 'ALLOW' | 'DENY' | 'ERROR';
  output: string;
  checks: string[];
  receipt?: string;
}

export interface VerifyResult {
  ok: boolean;
  count?: number;
  head?: string;
  reason?: string;
}

export interface Checkpoint {
  workspace: string;
  count: number;
  head: string;
}

export interface SuiteCheck {
  name: string;
  pass: boolean;
  detail?: string;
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

/** AgentSec security-net state (blueprint §2.3, key `agentnetwork.live.live2.security`). */
export interface SecState {
  v: 1;
  gates: Record<string, boolean>;
  catalog: Record<string, string>;
  bounties: unknown[];
  hunts: Array<{ id: string; agent: string; target: string; asi: string; at: string }>;
  cells: Array<{ id: string; type: string; source: string; output: string }>;
  scans: unknown[];
  qual: unknown | null;
  validation: unknown | null;
  compute: unknown[];
}
