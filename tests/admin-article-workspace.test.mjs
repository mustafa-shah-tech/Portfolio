import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createWorker } from '../admin-auth/worker.mjs';
import { blogSlugs, originalBlog } from '../admin-auth/blog.mjs';

test('article migration snapshots existing drafts and the private editor retains every saved revision', async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const apply=name=>db.exec(readFileSync(new URL('../admin-auth/migrations/'+name,import.meta.url),'utf8'));
  apply('0001_auth.sql');
  apply('0003_blog_drafts.sql');
  const legacy=blogSlugs[0];
  const source=originalBlog(legacy);
  db.prepare('INSERT INTO blog_drafts VALUES(?,?,?,?,?)').run('owner',legacy,source,3,100);
  apply('0020_article_revisions.sql');
  const backup=db.prepare('SELECT markdown,revision FROM article_revisions WHERE slug=?').get(legacy);
  assert.equal(backup.markdown,source);
  assert.equal(backup.revision,3);

  const token='d'.repeat(64);
  const digest=value=>createHash('sha256').update(value).digest('hex');
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),'owner',9999999999);
  const DB={ prepare(sql){return{bind(...args){return {
    first:async()=>db.prepare(sql).get(...args),
    all:async()=>({results:db.prepare(sql).all(...args)}),
  };}};} };
  const env={ DB,ADMIN_GOOGLE_SUB:'owner',GOOGLE_CLIENT_ID:'fixture',GOOGLE_CLIENT_SECRET:'fixture' };
  const worker=createWorker();
  const origin='http://127.0.0.1:8787', path='/api/article-workspace/fixture-new';
  const owner={ Cookie:'admin_session='+token,Origin:origin,'Content-Type':'application/json','X-CSRF-Token':digest('portfolio-admin-csrf:v1:'+token) };
  function call(url,body,headers=owner){
    return worker.fetch(new Request(origin+url,{headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined}),env);
  }
  const article={ title:'Fixture article',description:'Private preview',date:'2026-12-21',category:'Development',tags:['fixture'],body:'## Example\n\n<b>Fixture markup</b>\n\n[Safe link](https://example.com/)' };
  const save={action:'save',revision:0,article,details:{author:'Fixture author',updatedDate:'2026-12-21'}};
  assert.equal((await call(path,null,{})).status,401);
  assert.equal((await call(path,save,{...owner,'X-CSRF-Token':'invalid'})).status,403);
  const preview=await (await call(path,{...save,action:'preview'})).json();
  assert.match(preview.preview,/<h3>Example<\/h3>/);
  assert.match(preview.preview,/&lt;b&gt;/);
  assert.match(preview.preview,/href="https:\/\/example.com\/"/);
  assert.equal((await call(path)).status,404);
  assert.equal((await (await call(path,save)).json()).revision,1);
  assert.equal((await call(path,save)).status,409);
  assert.equal((await (await call(path,{...save,revision:1,article:{...article,title:'Second title'}})).json()).revision,2);
  const revisions=await (await call(path+'/revisions')).json();
  assert.deepEqual(revisions.revisions.map(row=>row.revision),[2,1]);
  assert.equal((await (await call(path+'/revisions/1')).json()).article.title,'Fixture article');
  assert.equal((await (await call(path,{action:'restore-revision',revision:2,restoreRevision:1})).json()).article.title,'Fixture article');
  assert.equal((await call(path,{action:'archive',revision:3})).status,200);
  assert.equal((await call(path,{...save,revision:4})).status,409);
  assert.equal((await call(path,{action:'restore',revision:4})).status,200);
  assert.deepEqual((await (await call(path+'/revisions')).json()).revisions.map(row=>row.revision),[5,4,3,2,1]);
  assert.equal(originalBlog(legacy),source);
});
