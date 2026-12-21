import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { dashboardActivity, dashboardScript } from '../admin-auth/dashboard.mjs';

test('dashboard client script parses as served to the browser',()=>{
  assert.doesNotThrow(()=>new Function(dashboardScript));
});

function database(t) {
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
  return {db,sql};
}

test('dashboard batches bounded production-compatible reads and aggregates owner-only activity', async t => {
  const {db,sql} = database(t);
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
  db.prepare("INSERT INTO project_drafts VALUES (?, 'removed', ?, 1, ?)").run(owner, '{"workspace":{"lifecycle":"removed"}}', timestamp + 1);
  db.prepare("INSERT INTO content_publications (id,subject,kind,state,fingerprint,payload,created,expires) VALUES ('content',?,'publish','submitted','fp','{}',?,?)").run(owner, timestamp - 5, timestamp + 30);
  db.prepare("INSERT INTO content_publications (id,subject,kind,state,fingerprint,payload,created,expires,verified) VALUES ('verified-content',?,'publish','submitted','fp2','{}',?,?,?)").run(owner, timestamp - 5, timestamp + 30, timestamp - 1);
  db.prepare("INSERT INTO audit_events(subject,action,status,created) VALUES (?, 'login', 303, ?)").run(owner, timestamp - 50);
  db.prepare("INSERT INTO audit_events(subject,action,status,created) VALUES ('other', 'logout', 200, ?)").run(timestamp);
  let batches=0;
  const d1Sql=(statement,...args)=>{
    assert.doesNotMatch(statement,/\bUNION\b/i,'do not combine all draft modules into one D1 compound SELECT');
    return sql(statement,...args);
  };
  const batch=async statements=>{batches++;return Promise.all(statements.map(statement=>statement.all()));};
  const state = await dashboardActivity(d1Sql, owner, { batch,hosted:true, audit:true, publishing:false, recovery:false, google:false }, timestamp);
  assert.equal(batches,1);
  assert.deepEqual(state.drafts, { projects:8, articles:1, total:10 });
  assert.deepEqual(state.publications, { pending:2, recent:2 });
  assert.equal(state.recent.length, 6);
  assert.equal(state.recent[0].path, '/admin/projects?entry=draft-0');
  assert.deepEqual(state.security.map(row => row.action), ['login']);
  assert.doesNotMatch(JSON.stringify(state), /private-other-project|Fixture body|removed/);
});

test('dashboard distinguishes zero records from failed D1 reads and preserves independent sections', async t=>{
  const {sql}=database(t);
  const config={hosted:true,audit:true,publishing:false};
  const empty=await dashboardActivity(sql,'portfolio-owner',config,1797850000);
  assert.deepEqual(empty.drafts,{projects:0,articles:0,total:0});
  assert.deepEqual(empty.recent,[]);
  assert.deepEqual(empty.publications,{pending:0,recent:0});
  assert.deepEqual(empty.security,[]);
  const failed=[];
  const state=await dashboardActivity(sql,'portfolio-owner',{
    ...config,batch:async()=>{throw Error('D1 request failed');},onReadFailure:section=>failed.push(section),
  },1797850000);
  assert.equal(state.drafts,null);
  assert.equal(state.recent,null);
  assert.deepEqual(state.publications,empty.publications);
  assert.deepEqual(state.security,[]);
  assert.equal(state.integrations.publishing,false);
  assert.deepEqual(failed,['drafts']);
});
