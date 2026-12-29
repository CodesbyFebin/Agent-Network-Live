import { digest, id, now } from './digest.js';
import { receipt } from './receipt.js';
import { fresh, put } from './state.js';
import type { BaseRecord, State } from './types.js';

export const VERSION = '5.4-aev-local.1';

/** Build a tool record: artifact manifest + approved digest. */
export function makeTool(name: string, description: string, operation: 'hash' | 'read' | 'calculate' | 'note'): Record<string, unknown> {
  const artifact = { operation, name, description };
  return { name, operation, description, artifact, approved: digest(artifact), status: 'active' };
}

const AGENTS: [string, string, string[], number][] = [
  ['SENTINEL', 'Security auditor', ['audit', 'read', 'hash'], 94],
  ['FORGE', 'Engineering builder', ['build', 'test', 'hash'], 89],
  ['ORACLE', 'Workflow router', ['route', 'calculate', 'read'], 92],
  ['SEALER', 'Context & receipt steward', ['read', 'note'], 96],
  ['VERIFIER', 'Evidence verifier', ['hash', 'verify'], 91],
  ['ARCHITECT', 'Discovery & plan analyst', ['read', 'audit'], 75],
];

/** The reference workspace: 6 agents, 4 tools, 4 contracts + caps, one of each record. */
export function seed(workspaceId?: string): State {
  const s = fresh(workspaceId);

  for (const [name, role, caps, trust] of AGENTS) {
    put(s, 'agents', { name, role, caps, trust, latency: 60 + (trust % 20), load: 10, status: 'active' });
    put(s, 'templates', { name: name + ' template', role, caps, trust, connected: false, published: false });
  }

  const tools = [
    makeTool('reference.hash', 'Compute SHA-256 of supplied text', 'hash'),
    makeTool('reference.read', 'Read an approved local context record', 'read'),
    makeTool('reference.calculate', 'Evaluate bounded arithmetic expression', 'calculate'),
    makeTool('reference.note', 'Append a local notebook note (approval required)', 'note'),
  ];
  for (const t of tools) put(s, 'tools', t);

  const ctx = put(s, 'contexts', {
    name: 'Reference brief',
    body: 'A synthetic reference workspace. All actions are local to this file. No production secrets.',
    status: 'active',
    valid: true,
  });

  const skill = put(s, 'skills', {
    name: 'Reference integrity check',
    version: '1.0.0',
    manifest: { name: 'Reference integrity check', version: '1.0.0', operation: 'hash' },
    locked: true,
    validated: true,
    digest: '',
  });
  skill.digest = digest(skill.manifest);

  for (const t of s.tools as BaseRecord[]) {
    const agent = s.agents.find((a) => (a.caps as string[]).includes(t.operation))!;
    const contract = put(s, 'contracts', { name: 'Reference ' + t.operation, agent: agent.id, tool: t.id, scope: t.operation, status: 'active' });
    put(s, 'caps', {
      agent: agent.id, tool: t.id, contract: contract.id, scope: t.operation,
      fingerprint: t.approved, expiry: '2099-01-01T00:00:00Z', status: 'active', nonce: id(), remaining: 10000,
    });
  }

  const board = put(s, 'boards', { name: 'Reference engineering board' });
  for (const [title, column] of [['Review policy boundaries', 'Intake'], ['Verify tool artifact', 'Active'], ['Inspect receipt', 'Review'], ['Initialize reference', 'Done']]) {
    put(s, 'cards', { board: board.id, title, column, contributions: [], approved: column === 'Done' });
  }

  put(s, 'cells', { title: 'Reference calculations', type: 'arithmetic', source: '(128 + 64) * 3 / 8', output: '' });
  put(s, 'cells', { title: 'Workspace notes', type: 'markdown', source: '# Reference build\nLocal execution only.', output: '' });

  const repo = put(s, 'repos', { name: 'reference-workspace', branch: 'main' });
  put(s, 'branches', { repo: repo.id, name: 'main' });
  put(s, 'files', { repo: repo.id, path: 'README.md', content: '# AgentNetwork reference\nA local inspectable reference.', previous: '' });

  put(s, 'missions', { title: 'Qualify reference supply chain', agent: s.agents[0].id, risk: 'LOW', stage: 0, status: 'active' });
  put(s, 'tasks', {
    title: 'Validate reference integrity', repo: repo.id,
    spec: 'Compute SHA-256 and independently verify the recorded reference digest.',
    risk: 'LOW', stage: 'INTAKE', score: null, checks: [], notes: [],
  });
  put(s, 'packs', { name: 'Reference brief', source: 'built-in fixture', content: ctx.body as string, hash: digest(ctx.body) });

  receipt(s, 'genesis', { description: 'Standalone local reference workspace initialized', version: VERSION });
  return s;
}

export const iso = (): string => now();
