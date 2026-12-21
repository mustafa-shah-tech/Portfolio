import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { dashboardActivity } from '../admin-auth/dashboard.mjs';

test('dashboard aggregates owner-only drafts and verified publication records', async t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const migrations = new URL('../admin-auth/migrations/', import.meta.url);
  for (const file of readdirSync(migrations).filter(name => name.endsWith('.sql')).sort()) {
    db.exec(readFileSync(new URL(file, migrations), 'utf8'));
  }
  const sql = (statement, ...args) => ({
    all: async () => ({ results: db.prepare(statement).all(...args) }),
    first: async () => ({ ...db.prepare(statement).get(...args) }),
  });
  const owner = 'portfolio-owner';
  const timestamp = 1797850000;
  const projects = db.prepare("INSERT INTO project_drafts VALUES (?, ?, '{}', 1, ?)");
  for (let i = 0; i < 8; i++) projects.run(owner, 'draft-' + i, timestamp - i);
  projects.run('other', 'private-other-project', timestamp + 1);
  db.prepare('INSERT INTO blog_drafts(subject,slug,markdown,revision,updated) VALUES (?, ?, ?, 1, ?)').run(owner, 'article', 'Fixture body', timestamp - 30);
  db.prepare("INSERT INTO seo_drafts VALUES (?, '{}', 1, ?)").run(owner, timestamp - 40);
  const publication = db.prepare('INSERT INTO hosted_publications(id,subject,revision,kind,state,payload,created,verified) VALUES (?,?,?,?,?,?,?,?)');
  publication.run('verify-1', owner, 1, 'publish', 'submitted', '{}', timestamp - 50, timestamp - 5);
  publication.run('pending-1', owner, 2, 'publish', 'pending', '{}', timestamp - 50, null);
  publication.run('failed-1', owner, 3, 'publish', 'failed', '{}', timestamp - 50, null);
  publication.run('pending-2', 'other', 2, 'publish', 'pending', '{}', timestamp - 50, null);
  db.prepare("INSERT INTO audit_events(subject,action,status,created) VALUES (?, 'login', 303, ?)").run(owner, timestamp - 50);
  db.prepare("INSERT INTO audit_events(subject,action,status,created) VALUES ('other', 'logout', 200, ?)").run(timestamp);
  const state = await dashboardActivity(sql, owner, { hosted:true, audit:true, publishing:false, recovery:false, google:false }, timestamp);
  assert.deepEqual(state.drafts, { projects:8, articles:1, total:10 });
  assert.deepEqual(state.publications, { pending:1, recent:1 });
  assert.equal(state.recent.length, 6);
  assert.equal(state.recent[0].path, '/admin/projects?entry=draft-0');
  assert.deepEqual(state.security.map(row => row.action), ['login']);
  assert.doesNotMatch(JSON.stringify(state), /private-other-project|Fixture body/);
});
