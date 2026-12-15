#!/usr/bin/env node
// Smoke check for monorepo layout and repository hygiene.
import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const fail = (msg) => failures.push(msg);

const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, maxBuffer: 1 << 28 })
  .toString('utf8')
  .split('\0')
  .filter(Boolean)
  // ignore files staged for deletion / missing on disk
  .filter((f) => existsSync(resolve(root, f)));

// Required folders
for (const dir of ['apps/api', 'apps/web', 'apps/mobile', 'apps/infra']) {
  const p = resolve(root, dir);
  if (!existsSync(p) || !statSync(p).isDirectory()) fail(`missing required folder: ${dir}`);
}

// Single LICENSE
const licenses = tracked.filter((f) => /(^|\/)LICENSE(\.[^/]*)?$/i.test(f));
if (licenses.length !== 1 || licenses[0] !== 'LICENSE') {
  fail(`expected exactly one root LICENSE, found: ${licenses.join(', ') || 'none'}`);
}

// No inner .github
for (const f of tracked) {
  if (/^apps\/[^/]+\/(.*\/)?\.github\//.test(f)) fail(`inner .github tracked: ${f}`);
}

// Forbidden tracked paths
const forbiddenDirs = ['node_modules', 'build', '.dart_tool', '.idea', 'cdk.out'];
const allowedEnv = new Set(['.env.example', '.env.test']);
for (const f of tracked) {
  const parts = f.split('/');
  const hit = parts.slice(0, -1).find((p) => forbiddenDirs.includes(p));
  if (hit) fail(`forbidden directory '${hit}' tracked: ${f}`);
  const name = parts[parts.length - 1];
  if (/^\.env(\..+)?$/.test(name) && !allowedEnv.has(name)) fail(`env/secret file tracked: ${f}`);
  if (/\.(pem|key|p12|jks|keystore)$/i.test(name) || /^(key\.properties|google-services\.json|GoogleService-Info\.plist)$/.test(name)) {
    fail(`secret-like file tracked: ${f}`);
  }
}

if (failures.length) {
  console.error(`check:repo FAILED (${failures.length})`);
  for (const m of failures) console.error(` - ${m}`);
  process.exit(1);
}
console.log('check:repo OK');
