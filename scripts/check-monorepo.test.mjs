import { test } from 'node:test';
import assert from 'node:assert/strict';
import { posix } from 'node:path';
import fc from 'fast-check';
import { checkLinks } from './check-monorepo.mjs';

// Feature: testing-docs-notification-ecs, Property 4: Relative link checker
// **Validates: Requirements 3.7**
test('Feature: testing-docs-notification-ecs, Property 4: Relative link checker', () => {
  const name = fc.constantFrom('a', 'b', 'c', 'd', 'e', 'f');
  const link = fc.record({
    dir: fc.constantFrom('', 'docs/', 'docs/../', './'),
    name,
    anchor: fc.constantFrom('', '#sec'),
  });
  fc.assert(
    fc.property(
      fc.constantFrom('README.md', 'docs/guide.md'),
      fc.array(link, { minLength: 0, maxLength: 8 }),
      fc.uniqueArray(name, { maxLength: 6 }),
      (file, links, existingNames) => {
        const existing = new Set(existingNames.map((n) => `${n}.md`).concat(existingNames.map((n) => `docs/${n}.md`)));
        const prefix = file === 'README.md' ? '' : '../';
        const targets = links.map((l) => {
          const t = file === 'README.md' ? `${l.dir}${l.name}.md` : `${prefix}${l.dir}${l.name}.md`;
          return t + l.anchor;
        });
        const content = targets.map((t) => `[x](${t})`).join('\n');
        const expected = targets.filter((t) => {
          const resolved = posix.normalize(posix.join(posix.dirname(file), t.split('#')[0]));
          return !existing.has(resolved);
        });
        const result = checkLinks({ [file]: content }, (p) => existing.has(p));
        assert.equal(result.length, expected.length);
        assert.equal(result.length === 0, expected.length === 0);
      },
    ),
    { numRuns: 100 },
  );
});

test('external, anchor-only links and fenced code are ignored', () => {
  const content = '[a](https://x.y/z) [b](#top) [c](mailto:a@b.c)\n```\n[d](missing.md)\n```';
  assert.deepEqual(checkLinks({ 'README.md': content }, () => false), []);
});
