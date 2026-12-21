import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createWorker } from '../admin-auth/worker.mjs';
import { auditAction, recordAudit, auditRows, allowMutation } from '../admin-auth/audit.mjs';
import { auditPage } from '../admin-auth/audit-page.mjs';
const origin='http://127.0.0.1:8787';
const hash=s=>createHash('sha256').update(s).digest('hex');
function setup(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 for(const f of ['0001_auth.sql','0014_audit.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+f,import.meta.url),'utf8'));
 const binding={prepare(q){return{bind(...args){return{run:async()=>db.prepare(q).run(...args),first:async()=>db.prepare(q).get(...args),all:async()=>({results:db.prepare(q).all(...args)})}}}}};
 const env={ADMIN_AUDIT:'enabled',ADMIN_GOOGLE_SUB:'owner',GOOGLE_CLIENT_ID:'fixture',GOOGLE_CLIENT_SECRET:'fixture-secret',DB:binding};
 const session='a'.repeat(64),other='b'.repeat(64);
 const expires=Math.floor(Date.now()/1000)+3600;
 for(const [s,owner] of [[session,'owner'],[other,'other']])db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(s),owner,expires);
 const worker=createWorker(async()=>{throw Error('Network not permitted')});
 const req=(path,init={})=>worker.fetch(new Request(origin+path,init),env);
 const headers={Cookie:'admin_session='+session,Origin:origin,'X-CSRF-Token':hash('portfolio-admin-csrf:v1:'+session)};
 return {db,binding,env,req,headers,other};
}
test('audit routes require owner and reject cross-site reads',async t=>{
 const {req,headers,other,binding}=setup(t);
 await recordAudit(binding,'owner','logout',200,100);
 await recordAudit(binding,'other','rotate',200,200);
 assert.equal((await req('/api/audit')).status,401);
 assert.equal((await req('/api/audit',{headers:{Cookie:'admin_session='+other}})).status,401);
 assert.equal((await req('/api/audit',{headers:{...headers,'Sec-Fetch-Site':'cross-site'}})).status,403);
 const res=await req('/api/audit',{headers});
 assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');
 assert.deepEqual((await res.json()).events,[{action:'logout',status:200,created:100}]);
 const page=await req('/admin/audit',{headers});assert.equal(page.status,200);assert.match(await page.text(),/Security audit/);
});
test('audit records only fixed categories and excludes request secrets',async t=>{
 const {req,headers,db,binding}=setup(t);
 const res=await req('/auth/rotate?token=secret-query',{method:'POST',headers:{...headers,'X-CSRF-Token':'secret-csrf'},body:'secret-body'});
 assert.equal(res.status,403);
 const rows=db.prepare('SELECT * FROM audit_events').all();
 assert.equal(rows.length,1);assert.equal(rows[0].action,'rotate');assert.equal(rows[0].status,403);
 assert.doesNotMatch(JSON.stringify(rows),/secret|aaaaaaa/);
 assert.equal(auditAction('POST','/api/projects/private-slug/draft'),'mutation:projects');
 await assert.rejects(recordAudit(binding,'owner','secret-token',200,1),/Invalid audit event/);
 assert.match(auditPage([{action:'<script>',status:200,created:100}]),/&lt;script&gt;/);
});
test('quota is owner-scoped, bounded and resets next minute',async t=>{
 const {binding}=setup(t);
 for(let i=0;i<60;i++)assert.equal(await allowMutation(binding,'owner',120),true);
 assert.equal(await allowMutation(binding,'owner',120),false);
 assert.equal(await allowMutation(binding,'other',120),true);
 assert.equal(await allowMutation(binding,'owner',180),true);
});
test('authenticated mutation is rejected before handler when quota exhausted',async t=>{
 const {req,headers,db}=setup(t);
 db.prepare('INSERT INTO audit_limits VALUES(?,?,60)').run('owner',Math.floor(Date.now()/60000));
 const res=await req('/auth/rotate',{method:'POST',headers});
 assert.equal(res.status,429);assert.ok(res.headers.get('retry-after'));
 assert.equal((await req('/auth/session',{headers})).status,200);
});
test('retention preserves other owners and limits latest records',async t=>{
 const {binding,db}=setup(t);
 await recordAudit(binding,'other','login',303,1);
 for(let i=0;i<505;i++)await recordAudit(binding,'owner','rotate',200,i);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM audit_events WHERE subject='owner'").get().n,500);
 assert.equal((await auditRows(binding,'other')).length,1);
 const rows=await auditRows(binding,'owner');assert.equal(rows.length,100);assert.equal(rows[0].created,504);
});
