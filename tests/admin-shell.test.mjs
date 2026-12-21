import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createWorker } from '../admin-auth/worker.mjs';

test('shell, preferences and search are private and search uses owner-scoped titles only', async t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  for (const migration of ['0001_auth.sql', '0002_project_drafts.sql', '0003_blog_drafts.sql', '0020_article_revisions.sql']) {
    db.exec(readFileSync(new URL('../admin-auth/migrations/' + migration, import.meta.url), 'utf8'));
  }
  const session = 'f'.repeat(64);
  const owner = 'fixture-owner';
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(createHash('sha256').update(session).digest('hex'), owner, 9999999999);
  const draft = db.prepare('INSERT INTO project_drafts VALUES (?, ?, ?, 1, 100)');
  draft.run(owner, 'khaata', JSON.stringify({ name: 'Private title', description: 'Body excluded' }));
  draft.run('other-owner', 'portfolio', JSON.stringify({ name: 'Other private title' }));
  const DB = { prepare(sql) { return { bind(...args) { return {
    first: async () => db.prepare(sql).get(...args),
    all: async () => ({ results: db.prepare(sql).all(...args) }),
  }; } }; } };
  const env = { DB, ADMIN_GOOGLE_SUB: owner, GOOGLE_CLIENT_ID: 'fixture', GOOGLE_CLIENT_SECRET: 'fixture' };
  const worker = createWorker();
  const request = (path, headers = {}, method = 'GET') =>
    worker.fetch(new Request('http://127.0.0.1:8787' + path, { headers, method }), env);
  const cookie = { Cookie: 'admin_session=' + session };
  for (const path of ['/admin/appearance', '/admin/shell.js', '/api/admin-search']) {
    assert.equal((await request(path)).status, 401);
    assert.equal((await request(path, { ...cookie, 'Sec-Fetch-Site': 'cross-site' })).status, 403);
    assert.equal((await request(path, cookie, 'POST')).status, 405);
  }
  const appearance = await request('/admin/appearance', cookie);
  assert.equal(appearance.status, 200);
  const policy = appearance.headers.get('Content-Security-Policy').split('; ');
  for (const directive of ["default-src 'none'", "frame-ancestors 'none'", "form-action 'none'", "script-src 'self'", "connect-src 'self'"]) {
    assert.ok(policy.includes(directive));
  }
  const html = await appearance.text();
  assert.match(html, /data-admin-theme="dark"/);
  assert.match(html, /href="\/admin\/appearance"[^>]+aria-current="page"/);
  assert.match(html, /<dialog id="shell-drawer"/);
  const search = await request('/api/admin-search', cookie);
  assert.equal(search.headers.get('Cache-Control'), 'no-store');
  const results = await search.text();
  assert.match(results, /Private title/);
  assert.doesNotMatch(results, /Other private title|Body excluded|Account settings|Security audit/);
  assert.ok(JSON.parse(results).entries.every(item => /^\/admin(?:\/|$)/.test(item.path)));
});
