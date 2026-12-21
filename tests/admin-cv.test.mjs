import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createWorker } from '../admin-auth/worker.mjs';
import { originalCv,validateCv,cvPreview,cvScript } from '../admin-auth/cv.mjs';
import { originalContact } from '../admin-auth/contact.mjs';
const origin='http://127.0.0.1:8787',session='f'.repeat(64);
const hash=x=>createHash('sha256').update(x).digest('hex');
const headers={Cookie:'admin_session='+session,Origin:origin,'X-CSRF-Token':hash('portfolio-admin-csrf:v1:'+session),'Content-Type':'application/json'};
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const n of ['0001_auth.sql','0008_contact_drafts.sql','0009_cv_drafts.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+n,import.meta.url),'utf8'));
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(session),'owner',Math.floor(Date.now()/1000)+3600);
 const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(q){return{bind(...args){return{first:async()=>db.prepare(q).get(...args),run:async()=>db.prepare(q).run(...args)}}}}}};
 const worker=createWorker(async()=>{throw Error('Unexpected network')});
 const req=(p,h={},body)=>worker.fetch(new Request(origin+p,{headers:h,method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body)}),env);
 return {req,db,env};
}
test('CV narrative rejects changes to approved identity and unsafe text',()=>{
 assert.deepEqual(validateCv(originalCv),originalCv);
 for(const bad of [{...originalCv,name:'Other'},{...originalCv,summary:'<script>'},{...originalCv,summary:'x'.repeat(601)}])assert.throws(()=>validateCv(bad));
 assert.doesNotThrow(()=>new Function(cvScript));
 assert.match(cvPreview({...originalCv,summary:'A & B'}),/A &amp; B/);
});

test('printable CV uses the saved narrative and honors private contact visibility',async()=>{
 const {req,db}=setup();
 const channels=originalContact.map(item=>item.id==='email'?{...item,value:'hidden-fixture@example.com',visible:false}:item);
 db.prepare('INSERT INTO contact_drafts VALUES (?,?,1,100)').run('owner',JSON.stringify(channels));
 db.prepare('INSERT INTO cv_drafts VALUES (?,?,1,100)').run('owner',JSON.stringify({...originalCv,summary:'Printable fixture draft'}));
 assert.equal((await req('/api/cv/print')).status,401);
 assert.equal((await req('/api/cv/print',{...headers,'Sec-Fetch-Site':'cross-site'})).status,403);
 const response=await req('/api/cv/print',headers);
 assert.equal(response.status,200);
 assert.equal(response.headers.get('cache-control'),'no-store');
 const html=await response.text();
 for(const heading of ['Printable fixture draft','Technical skills','Projects','Experience','Education'])assert.ok(html.includes(heading));
 assert.ok(!html.includes('hidden-fixture@example.com'));
 assert.equal((await req('/admin/cv-print.js',headers)).status,200);
});
test('CV drafts require owner and CSRF; export is authenticated and preview is isolated',async()=>{
 const {req,db,env}=setup();const body={cv:{...originalCv,summary:'Synthetic draft'},revision:0};
 assert.equal((await req('/api/cv/export')).status,401);
 assert.equal((await req('/api/cv/export',headers)).status,404);
 assert.equal((await req('/api/cv/preview',{...headers,'X-CSRF-Token':'bad'},body)).status,403);
 assert.equal((await req('/api/cv/preview',headers,body)).status,200);
 assert.equal(db.prepare('SELECT count(*) n FROM cv_drafts').get().n,0);
 const results=await Promise.all([req('/api/cv/draft',headers,body),req('/api/cv/draft',headers,body)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 const r=await req('/api/cv/export',headers);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.deepEqual(await r.json(),body.cv);
 env.ADMIN_GOOGLE_SUB='other';assert.equal((await req('/api/cv/export',headers)).status,401);
});
