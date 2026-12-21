import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync,readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createWorker } from '../admin-auth/worker.mjs';
import { catalog } from '../admin-auth/projects.mjs';
import { blogSlugs } from '../admin-auth/blog.mjs';
const origin='http://127.0.0.1:8787';
const digest=s=>createHash('sha256').update(s).digest('hex');
const modules=['projects','blog','profile','skills','history','certificates','contact','cv','media','seo','analytics','publish','deployments','audit'];
const drafts=['profile','skills','history','certificates','contact','cv','seo'];
const v2Reads=['/api/admin-dashboard','/api/admin-search','/api/project-workspace','/api/article-workspace','/api/media/library','/api/seo-workspace','/api/content-publish/history','/api/live-monitor','/api/reporting','/admin/audit.js','/admin/shell.js'];
const v2Writes=['/api/project-workspace/fixture','/api/article-workspace/fixture','/api/media/'+'a'.repeat(64)+'/manage','/api/seo-workspace/home'];
function setup(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const dir=new URL('../admin-auth/migrations/',import.meta.url);
 for(const f of readdirSync(dir).filter(x=>x.endsWith('.sql')).sort())db.exec(readFileSync(new URL(f,dir),'utf8'));
 const owner='qa-owner',session='a'.repeat(64),other='b'.repeat(64),expired='c'.repeat(64),now=Math.floor(Date.now()/1000);
 for(const [token,subject,expiry] of [[session,owner,now+3600],[other,'other-owner',now+3600],[expired,owner,now-1]])db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),subject,expiry);
 const DB={prepare(q){return{bind(...args){return{first:async()=>db.prepare(q).get(...args),run:async()=>db.prepare(q).run(...args),all:async()=>({results:db.prepare(q).all(...args)})}}}}};
 const env={DB,GOOGLE_CLIENT_ID:'fixture-client',GOOGLE_CLIENT_SECRET:'fixture-secret',ADMIN_GOOGLE_SUB:owner,ADMIN_AUDIT:'enabled'};
 let networkCalls=0;
 const worker=createWorker(async()=>{networkCalls++;return new Response('',{status:503})});
 const req=(path,method='GET',headers={},body)=>worker.fetch(new Request(origin+path,{method,headers,...(body===undefined?{}:{body})}),env);
 const cookie=s=>'admin_session='+s;
 const headers={Cookie:cookie(session),Origin:origin,'X-CSRF-Token':digest('portfolio-admin-csrf:v1:'+session),'Content-Type':'application/json'};
 const contentState=()=>JSON.stringify(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND (name LIKE '%_drafts' OR name IN ('publish_reviews','publish_history')) ORDER BY name").all().map(({name})=>[name,db.prepare('SELECT * FROM '+name).all()]));
 return {db,req,headers,cookie,session,other,expired,env,worker,contentState,networkCalls:()=>networkCalls};
}
test('all private admin modules reject missing, foreign, expired and duplicate sessions',async t=>{
 const {req,cookie,session,other,expired,networkCalls}=setup(t);
 const paths=['/admin','/api/overview','/auth/session','/api/cv/export',...v2Reads,...modules.map(x=>'/admin/'+x),...modules.filter(x=>x!=='publish').map(x=>'/api/'+x)];
 for(const path of paths)for(const headers of [{},{Cookie:cookie(other)},{Cookie:cookie(expired)},{Cookie:cookie(session)+'; '+cookie(session)}]){
  const res=await req(path,'GET',headers);
  assert.equal(res.status,401,path);assert.equal(res.headers.get('cache-control'),'no-store',path);
 }
 assert.equal(networkCalls(),0);
});
test('cross-module mutation requests fail closed without valid origin and session-bound CSRF',async t=>{
 const {req,headers,contentState,networkCalls}=setup(t);
 assert.ok(catalog.length&&blogSlugs.length);
 const paths=[...drafts.map(x=>'/api/'+x+'/draft'),...v2Writes,'/api/projects/'+catalog[0].slug+'/draft','/api/blog/'+blogSlugs[0]+'/draft','/api/media','/api/publish/review','/api/publish/commit','/api/publish/rollback-review','/auth/logout','/auth/rotate'];
 const before=contentState();
 for(const path of paths){
  for(const h of [{...headers,Origin:'https://example.invalid'},{...headers,Origin:'null'},{...headers,'X-CSRF-Token':'invalid'},{...headers,'Sec-Fetch-Site':'cross-site'}]){
   const res=await req(path,'POST',h,'{}');assert.equal(res.status,403,path);
  }
  assert.equal((await req(path,'POST',{'Content-Type':'application/json',Origin:origin},'{}')).status,401,path);
 }
 assert.equal(contentState(),before);assert.equal(networkCalls(),0);
 assert.equal((await req('/auth/session','GET',headers)).status,200);
});
test('authenticated pages retain private caching, anti-framing and content-type protections',async t=>{
 const {req,headers}=setup(t);
 for(const path of ['/admin',...modules.map(x=>'/admin/'+x)]){
  const res=await req(path,'GET',headers);
  assert.equal(res.status,200,path);
  assert.equal(res.headers.get('cache-control'),'no-store');
  assert.equal(res.headers.get('referrer-policy'),'no-referrer');
  assert.equal(res.headers.get('x-content-type-options'),'nosniff');
  assert.match(res.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  assert.match(res.headers.get('content-type'),/^text\/html/);
  assert.doesNotMatch(await res.text(),/fixture-secret/);
 }
});
test('invalid JSON mutations leave all draft and publication records unchanged',async t=>{
 const {req,headers,contentState}=setup(t);
 const before=contentState();
 for(const path of [...drafts.map(x=>'/api/'+x+'/draft'),...v2Writes,'/api/projects/'+catalog[0].slug+'/draft','/api/blog/'+blogSlugs[0]+'/draft']){
  const res=await req(path,'POST',headers,'{');
  assert.equal(res.status,400,path);
 }
 assert.equal(contentState(),before);
});

test('draft preview, save, conflict, session rotation and logout form a complete private lifecycle',async t=>{
 const {req,headers,db,session,contentState,networkCalls}=setup(t);
 const path='/api/projects/'+catalog[0].slug;
 const initial=await (await req(path,'GET',headers)).json();
 const before=contentState();
 const payload=JSON.stringify({patch:{name:'QA private draft'},revision:initial.revision});
 const preview=await req(path+'/preview','POST',headers,payload);
 assert.equal(preview.status,200);assert.equal((await preview.json()).project.name,'QA private draft');
 assert.equal(contentState(),before);
 const concurrent=await Promise.all([req(path+'/draft','POST',headers,payload),req(path+'/draft','POST',headers,payload)]);
 assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
 const saved=await (await req(path,'GET',headers)).json();
 assert.equal(saved.revision,initial.revision+1);assert.equal(saved.project.name,'QA private draft');
 assert.equal(catalog[0].name,initial.project.name);
 const rotate=await req('/auth/rotate','POST',headers);
 assert.equal(rotate.status,200);
 const next={...headers,Cookie:rotate.headers.get('set-cookie').split(';')[0],'X-CSRF-Token':rotate.headers.get('x-csrf-token')};
 assert.notEqual(next.Cookie,headers.Cookie);assert.notEqual(next['X-CSRF-Token'],headers['X-CSRF-Token']);
 assert.equal((await req(path,'GET',headers)).status,401);
 assert.equal((await req(path+'/draft','POST',{...next,'X-CSRF-Token':headers['X-CSRF-Token']},payload)).status,403);
 assert.equal((await req(path,'GET',next)).status,200);
 assert.equal((await req('/auth/logout','POST',next)).status,200);
 assert.equal((await req(path,'GET',next)).status,401);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM project_drafts').get().n,1);
 assert.equal(networkCalls(),0);
});
