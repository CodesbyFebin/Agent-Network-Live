import { id, now } from './util.js';
import { COLLECTIONS, type Rec, type State } from './types.js';

export { COLLECTIONS };

export const MAX_RECORDS = 5000;
export const MAX_IMPORT = 8_000_000;

/** Empty workspace (schema 1) — all 50 collections start as empty arrays. */
export function fresh(workspaceId?: string): State {
  return ({
    schema: 1,
    workspace: workspaceId ?? id(),
    revision: 0,
    settings: { trust: 70, maxRisk: 60, requiredChecks: 4, minSpec: 20, localOnly: true },
    ...Object.fromEntries(COLLECTIONS.map((c) => [c, []])),
  } as unknown) as State;
}

export const row = (fields: Record<string, unknown>): Rec => ({ id: id(), created: now(), ...fields });

/** Create a record in a collection (mutates `s`). Fails closed on an unknown collection or the record limit. */
export function put(s: State, c: string, v: Record<string, unknown>): Rec {
  if (!(COLLECTIONS as readonly string[]).includes(c) || !Array.isArray(s[c]) || (s[c] as Rec[]).length >= MAX_RECORDS) {
    throw Error('Invalid collection or limit reached');
  }
  const r = row(v);
  (s[c] as Rec[]).push(r);
  return r;
}

export const record = (s: State, c: string, i: string): Rec | undefined => (s[c] as Rec[] | undefined)?.find((x) => x.id === i);

export const reqRecord = (s: State, c: string, i: string): Rec => {
  const x = record(s, c, i);
  if (!x) throw Error('Missing ' + c + ' record');
  return x;
};

/** Collections added by the convergence waves — `migrateWorkspace` backfills them. */
export const NEW_COLLECTIONS = ['bounties', 'huntResults', 'arenaSubs', 'moduleActs', 'readiness', 'chainRules', 'qualificationRuns', 'catalogReviews', 'branchStudies', 'boardRegions', 'boardContributions'];

export function migrateWorkspace(s: State): State {
  if (!s || (s as State).schema !== 1) throw Error('Unsupported workspace version');
  for (const c of NEW_COLLECTIONS) if (!(c in s)) s[c] = [];
  return s;
}
