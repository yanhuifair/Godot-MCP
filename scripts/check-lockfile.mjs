#!/usr/bin/env node
// Copyright (c) 2026 FairYan
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Lockfile gate.
// ============================================================
// Checks that a clean machine can actually install what package-lock.json
// describes, and that the lockfile still describes what the registry says.
//
// Why this exists: since v1.6.0 the lockfile pinned `once@1.6.0`, a version that
// was never published (latest is 1.4.0), and rewrote the `once` range of
// `express` and `end-of-stream` from ^1.4.0 to ^1.6.0 to keep the graph
// self-consistent. `npm ci` therefore died on a 404 in CI on every push — for
// weeks, invisibly, because a developer machine never notices: node_modules
// already holds the real 1.4.0, so only a clean checkout fails. "Works locally"
// is not evidence that CI can install. This script makes that a 15-second
// command instead of a month of red builds.
//
// Checks:
//   1. offline  — `version` matches the tarball filename in `resolved`
//   2. network  — every `resolved` tarball answers 200 (catches unpublished,
//                 unpublished-then-removed and hand-edited URLs)
//   3. network  — every entry's `dependencies` still agrees with the published
//                 metadata for that exact version, and the version itself exists.
//                 Only ranges present in both maps are compared: npm prunes
//                 platform-specific optionalDependencies when it writes the
//                 lockfile, so an absent key is normal and a changed one is not.
//
// Usage:
//   npm run check:lockfile
//   node scripts/check-lockfile.mjs --offline     # check 1 only, no network
//
// Exits 1 with the offending entries listed. Fix with:
//   rm -rf package-lock.json && npm install --package-lock-only

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCK_PATH = path.resolve(__dirname, '..', 'package-lock.json');
const REGISTRY = process.env.npm_registry_url || 'https://registry.npmjs.org';
const CONCURRENCY = 24;

const offlineOnly = process.argv.includes('--offline');
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  process.stdout.write('Usage: node scripts/check-lockfile.mjs [--offline]\n');
  process.exit(0);
}

/** lockfileVersion 3 entries carry no `name` field: derive it from the map key.
 *  Nested installs (a/node_modules/b/node_modules/c) resolve to the last segment. */
function pkgNameFromKey(key) {
  const tail = key.split('node_modules/').pop() ?? '';
  return tail.startsWith('@') ? tail.split('/').slice(0, 2).join('/') : tail;
}

const lock = JSON.parse(fs.readFileSync(LOCK_PATH, 'utf8'));
const entries = Object.entries(lock.packages ?? {}).filter(
  ([name, meta]) => name && meta.resolved && /^https?:\/\//.test(meta.resolved),
);

/** Run `fn` over items with a fixed worker pool; collect whatever fn returns. */
async function pool(items, fn, limit = CONCURRENCY) {
  const out = [];
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return out;
}

/** GET with one retry: a flaky 5xx must not look like a supply-chain finding. */
async function fetchWithRetry(url, init = {}, attempts = 2) {
  let lastErr;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.status >= 500 && attempt < attempts - 1) continue;
      return res;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

const problems = [];

// --- Check 1: the recorded version must be the version in the tarball URL. ---
// Catches a version/URL pair that was edited independently of each other.
for (const [name, meta] of entries) {
  const file = decodeURIComponent(meta.resolved.split('/').pop() ?? '');
  const withoutTgz = file.replace(/\.tgz$/, '');
  // Scope is part of the URL path, not the filename: "@scope/pkg/-/pkg-1.2.3.tgz".
  const bare = pkgNameFromKey(name).replace(/^@[^/]+\//, '');
  const urlVersion = withoutTgz.startsWith(`${bare}-`)
    ? withoutTgz.slice(bare.length + 1)
    : withoutTgz;
  if (urlVersion && urlVersion !== meta.version) {
    problems.push(`${name}: version ${meta.version} but tarball is ${file}`);
  }
}

if (!offlineOnly) {
  // --- Check 2: every tarball must still exist in the registry. ---
  const missing = await pool(entries, async ([name, meta]) => {
    try {
      const res = await fetchWithRetry(meta.resolved, { method: 'HEAD' });
      return res.status === 200 ? null : `${name}@${meta.version}: ${res.status} ${meta.resolved}`;
    } catch (err) {
      return `${name}@${meta.version}: unreachable (${err.message}) ${meta.resolved}`;
    }
  });
  problems.push(...missing.filter(Boolean));

  // --- Check 3: recorded dependency ranges must match published metadata. ---
  // One metadata fetch per package name, reused across every copy in the tree.
  const names = [...new Set(entries.map(([key]) => pkgNameFromKey(key)))];
  const metadata = new Map();
  await pool(names, async (pkgName) => {
    try {
      const res = await fetchWithRetry(
        `${REGISTRY}/${pkgName.replace('/', '%2F')}`,
        { headers: { accept: 'application/vnd.npm.install-v1+json' } },
      );
      if (res.status === 200) metadata.set(pkgName, await res.json());
    } catch {
      /* Unreachable registry entries are reported by check 2 / treated as unknown. */
    }
  }, 48);

  const mismatches = await pool(entries, ([key, meta]) => {
    const pkgName = pkgNameFromKey(key);
    const doc = metadata.get(pkgName);
    if (!doc) return null;
    const published = doc.versions?.[meta.version];
    if (!published) {
      return `${pkgName}@${meta.version} is not a published version (registry has ${
        Object.keys(doc.versions ?? {}).slice(-3).join(', ')
      })`;
    }
    const ours = meta.dependencies ?? {};
    const theirs = published.dependencies ?? {};
    const drift = Object.keys(ours).filter((k) => k in theirs && ours[k] !== theirs[k]);
    if (!drift.length) return null;
    return `${pkgName}@${meta.version} dependency drift: ${drift
      .map((k) => `${k}: lock=${ours[k] ?? '-'} registry=${theirs[k] ?? '-'}`)
      .join(', ')}`;
  });
  problems.push(...mismatches.filter(Boolean));
}

const checked = offlineOnly ? 1 : 3;
process.stdout.write(
  `Lockfile: ${entries.length} tarballs, ${checked} check${checked === 1 ? '' : 's'} — ` +
    `${problems.length ? `${problems.length} problem(s)` : 'clean'}\n`,
);
for (const problem of problems) process.stdout.write(`  ✗ ${problem}\n`);
if (problems.length) {
  process.stdout.write(
    '\nA clean checkout cannot install this, or the lockfile no longer matches the ' +
      'registry. Regenerate deliberately:\n' +
      '  rm -rf package-lock.json && npm install --package-lock-only\n',
  );
  process.exit(1);
}
