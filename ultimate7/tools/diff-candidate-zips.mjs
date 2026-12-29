#!/usr/bin/env node
// tools/diff-candidate-zips.mjs — compare two release-candidate master zips.
//
//   node tools/diff-candidate-zips.mjs <old.zip> <new.zip> [--json]
//
// Prints added / removed / changed / unchanged files (by sha256), the entry
// count and size of each archive, and the top-level directories that changed.
// Exit code 0 either way — this is a report, not a gate.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const [oldZip, newZip] = args.filter((a) => !a.startsWith('--'));

if (!oldZip || !newZip) {
  console.error('usage: node tools/diff-candidate-zips.mjs <old.zip> <new.zip> [--json]');
  process.exit(2);
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function walk(root, dir = root, out = {}) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(root, p, out);
    else out[relative(root, p).split('\\').join('/')] = { size: st.size, sha256: sha256(readFileSync(p)) };
  }
  return out;
}

function snapshot(zip) {
  const dir = mkdtempSync(join(tmpdir(), 'anl-zipdiff-'));
  try {
    execFileSync('unzip', ['-q', resolve(zip), '-d', dir], { stdio: 'pipe' });
    const files = walk(dir);
    const bytes = Object.values(files).reduce((n, f) => n + f.size, 0);
    return { files, bytes };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const A = snapshot(oldZip);
const B = snapshot(newZip);

const added = Object.keys(B.files).filter((k) => !(k in A.files)).sort();
const removed = Object.keys(A.files).filter((k) => !(k in B.files)).sort();
const changed = Object.keys(B.files)
  .filter((k) => k in A.files && A.files[k].sha256 !== B.files[k].sha256)
  .sort();
const unchanged = Object.keys(B.files).filter((k) => k in A.files && A.files[k].sha256 === B.files[k].sha256).length;

const top = (paths) => {
  const m = {};
  for (const p of paths) {
    const k = p.includes('/') ? p.split('/').slice(0, 2).join('/') : p;
    m[k] = (m[k] || 0) + 1;
  }
  return m;
};

const report = {
  old: { path: resolve(oldZip), entries: Object.keys(A.files).length, bytes: A.bytes },
  new: { path: resolve(newZip), entries: Object.keys(B.files).length, bytes: B.bytes },
  counts: { added: added.length, removed: removed.length, changed: changed.length, unchanged },
  added: added.map((p) => ({ path: p, size: B.files[p].size })),
  removed: removed.map((p) => ({ path: p, size: A.files[p].size })),
  changed: changed.map((p) => ({ path: p, from: A.files[p].sha256, to: B.files[p].sha256, size: B.files[p].size })),
  topDirs: { added: top(added), changed: top(changed), removed: top(removed) },
};

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

console.log(`old  ${report.old.path} — ${report.old.entries} entries, ${report.old.bytes} bytes`);
console.log(`new  ${report.new.path} — ${report.new.entries} entries, ${report.new.bytes} bytes`);
console.log(`added ${added.length} · removed ${removed.length} · changed ${changed.length} · unchanged ${unchanged}`);
for (const p of added) console.log(`  + ${p} (${B.files[p].size})`);
for (const p of changed) console.log(`  ~ ${p} (${B.files[p].size})`);
for (const p of removed) console.log(`  - ${p} (${A.files[p].size})`);
