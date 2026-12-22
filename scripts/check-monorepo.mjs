#!/usr/bin/env node
// Smoke check for monorepo layout and repository hygiene.
import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Pure link checker. `files` maps repo-relative posix paths to markdown content;
 * `exists(path)` tells whether a repo-relative path exists. Returns one message per broken relative link.
 */
export function checkLinks(files, exists) {
  const broken = [];
  for (const [file, content] of Object.entries(files)) {
    const text = content.replace(/```[\s\S]*?```/g, '');
    const re = /!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
    let m;
    while ((m = re.exec(text))) {
      const target = m[1];
      if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(target)) continue;
      const rel = target.split('#')[0].split('?')[0];
      if (!rel) continue;
      let decoded = rel;
      try { decoded = decodeURIComponent(rel); } catch { /* keep raw */ }
      const resolved = posix.normalize(posix.join(posix.dirname(file), decoded));
      if (!exists(resolved)) broken.push(`broken link in ${file}: ${target}`);
    }
  }
  return broken;
}

/** Returns source files in `srcFiles` (e.g. apps/api/src/hooks/x.ts) lacking apps/api/test/<dir>/<name>.test.ts. */
export function findUntested(srcFiles, testFiles) {
  const tests = new Set(testFiles);
  return srcFiles.filter((f) => {
    const m = /^apps\/api\/src\/(hooks|middleware)\/([^/]+)\.ts$/.exec(f);
    return m && !tests.has(`apps/api/test/${m[1]}/${m[2]}.test.ts`);
  });
}
function main() {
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
  
  // Broken relative links in README.md and docs/*.md
  const docFiles = tracked.filter((f) => f === 'README.md' || /^docs\/[^/]+\.md$/.test(f));
  const docContents = Object.fromEntries(docFiles.map((f) => [f, readFileSync(resolve(root, f), 'utf8')]));
  for (const m of checkLinks(docContents, (p) => existsSync(resolve(root, p)))) fail(m);
  
  // Hooks and middleware must have a matching test file
  const listTs = (d) => (existsSync(resolve(root, d)) ? readdirSync(resolve(root, d)).map((n) => `/${n}`) : []);
  const srcFiles = ['hooks', 'middleware'].flatMap((d) => listTs(`apps/api/src/${d}`));
  const testFiles = ['hooks', 'middleware'].flatMap((d) => listTs(`apps/api/test/${d}`));
  for (const f of findUntested(srcFiles, testFiles)) fail(`no test in apps/api/test for: ${f}`);
  
  if (failures.length) {
    console.error(`check:repo FAILED (${failures.length})`);
    for (const m of failures) console.error(` - ${m}`);
    process.exit(1);
  }
  console.log('check:repo OK');
  
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
