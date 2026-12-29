// Export the golden vectors for the Rust kernel parity tests (blueprint phase R1).
//
//   npx tsc -p tsconfig.json && node scripts/export-vectors.mjs
//
// Writes into ultimate7/tests/:
//   gate-case-vectors.json   14 gate cases (key, gate, name, expected, actual, pass, checks)
//   policy-matrix.json       14 fail-closed checks -> Facts -> the Rust evaluate() reason
//   qualification-vectors.json   8 qualification checks (name + pass; detail is time-dependent)
//
// The gate cases come straight from the TypeScript kernel (`gateCases()`), so the
// Rust side can be compared against the reference behaviour without re-running TS.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { gateCases, qualificationSuite } from '../dist/src/suites.js';
import { seed } from '../dist/src/fixtures.js';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '../../ultimate7/tests');

// --- 14 gate cases -------------------------------------------------------
const gates = gateCases();
if (gates.length !== 14) throw new Error(`expected 14 gate cases, got ${gates.length}`);
const gateVectors = {
  source: 'kernel-skeleton/src/suites.ts — gateCases() on the seed workspace',
  count: gates.length,
  cases: gates.map((c) => ({
    key: c.key,
    gate: c.gate,
    name: c.name,
    expected: c.expected,
    actual: c.actual,
    pass: c.pass,
    checks: c.detail,
  })),
};
writeFileSync(resolve(outDir, 'gate-case-vectors.json'), JSON.stringify(gateVectors, null, 2) + '\n');

// --- 14 policy checks -> Facts -> the Rust evaluate() reason -------------
// The TS policy has 14 named checks; the Rust kernel collapses them into five
// Facts flags. Each row names the check, the flag it sets, and the reason the
// Rust evaluate() must return.
const MATRIX = [
  ['Unknown or inactive agent', 'principalActive', 'principal denied'],
  ['Unknown or inactive tool', 'manifestValid', 'artifact drift or unapproved pin'],
  ['Missing or revoked capability', 'grantValid', 'missing, expired, exhausted or stale grant'],
  ['Contract binding mismatch', 'grantValid', 'missing, expired, exhausted or stale grant'],
  ['Capability binding or scope mismatch', 'grantValid', 'missing, expired, exhausted or stale grant'],
  ['Expired capability or exhausted quota', 'grantValid', 'missing, expired, exhausted or stale grant'],
  ['Observed tool artifact drift', 'manifestValid', 'artifact drift or unapproved pin'],
  ['Insufficient principal trust', 'principalActive', 'principal denied'],
  ['Quarantined or invalid context', 'principalActive', 'principal denied'],
  ['Unlocked, unvalidated or changed skill', 'manifestValid', 'artifact drift or unapproved pin'],
  ['Human approval required for irreversible action', 'grantValid', 'missing, expired, exhausted or stale grant'],
  ['Target revoked', 'grantValid', 'missing, expired, exhausted or stale grant'],
  ['Missing or invalid local bearer key', 'principalActive', 'principal denied'],
  ['ChainReact: prohibited effect sequence', 'sequenceDenied', 'live sequence denied'],
];

// every check string must exist in the TS policy source, in this order
const policySrc = readFileSync(resolve(here, '../src/policy.ts'), 'utf8');
let cursor = 0;
for (const [check] of MATRIX) {
  const at = policySrc.indexOf(`checks.push('${check}')`, cursor);
  if (at < 0) throw new Error(`check not found in policy.ts in order: ${check}`);
  cursor = at;
}

const blank = {
  principalActive: true,
  operator: true,
  manifestValid: true,
  grantValid: true,
  sequenceDenied: false,
};
const matrix = {
  source: 'kernel-skeleton/src/policy.ts — the 14 fail-closed checks mapped to Facts',
  baseline: { facts: blank, expect: { allow: true, reason: 'pinned built-in / valid grant / sequence allowed' } },
  rows: MATRIX.map(([check, flag, reason]) => {
    const facts = { ...blank };
    if (flag === 'sequenceDenied') facts.sequenceDenied = true;
    else facts[flag] = false;
    return { check, flag, facts, expect: { allow: false, reason } };
  }),
};
writeFileSync(resolve(outDir, 'policy-matrix.json'), JSON.stringify(matrix, null, 2) + '\n');

// --- 8 qualification checks (name + pass only) --------------------------
const qual = qualificationSuite(seed()).map((c) => ({ name: c.name, pass: c.pass }));
writeFileSync(
  resolve(outDir, 'qualification-vectors.json'),
  JSON.stringify({ source: 'kernel-skeleton/src/suites.ts — qualificationSuite(seed())', count: qual.length, checks: qual }, null, 2) + '\n',
);

console.log(`gate cases: ${gates.length} (${gates.filter((g) => g.pass).length} pass)`);
console.log(`policy matrix: ${matrix.rows.length} rows + baseline`);
console.log(`qualification: ${qual.length} checks (${qual.filter((c) => c.pass).length} pass)`);
