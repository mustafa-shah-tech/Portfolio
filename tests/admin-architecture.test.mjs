import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
test('Task 71: preserve static public hosting on both platforms', () => {
  const astro = read('astro.config.mjs');
  assert.match(astro, /output:\s*'static'/);
  assert.match(astro, /mustafa-shah-tech\.github\.io/);
  assert.match(astro, /portfolio\.musstafashah\.workers\.dev/);
  assert.equal(JSON.parse(read('wrangler.jsonc')).assets.directory, './dist');
});
test('Task 71: retain existing content sources and publishing checks', () => {
  for (const path of ['src/data/projects.ts','src/data/profile.ts','src/data/skills.ts','src/data/certificates.ts','src/data/contact.ts','src/data/site.ts','src/content.config.ts','src/content/blog','scripts/generate-cv-pdfs.py','src/lib/github-repositories.mjs','.github/workflows/browser-qa.yml','.github/workflows/production-qa.yml']) {
    assert.ok(existsSync(new URL('../'+path, import.meta.url)), path);
  }
  assert.match(read('.github/workflows/deploy.yml'), /npm test/);
});
