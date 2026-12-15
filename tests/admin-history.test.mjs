import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createWorker } from '../admin-auth/worker.mjs';
import { originalHistory,validateHistory,historyPreview,historyScript } from '../admin-auth/history.mjs';
const origin='http://127.0.0.1:8787',session='f'.repeat(64);
const hash=x=>createHash('sha256').update(x).digest('hex');
const headers={Cookie:'admin_session='+session,Origin:origin,'X-CSRF-Token':hash('portfolio-admin-csrf:v1:'+session),'Content-Type':'application/json'};
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const n of ['0001_auth.sql','0006_history_drafts.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+n,import.meta.url),'utf8'));
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(session),'owner',Math.floor(Date.now()/1000)+3600);
 const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(q){return{bind(...args){return{first:async()=>db.prepare(q).get(...args),run:async()=>db.prepare(q).run(...args)}}}}}};
 const worker=createWorker(async()=>{throw Error('Unexpected network')});
 const req=(p,h={},body)=>worker.fetch(new Request(origin+p,{headers:h,method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body)}),env);
 return {req,db,env};
}
test('history preserves approved facts, unknown dates and validates chronology',()=>{
 assert.deepEqual(validateHistory(originalHistory),originalHistory);
 assert.equal(originalHistory.length,5);
 assert.ok(originalHistory.every(e=>e.start===null&&e.end===null));
 for(const mutate of [d=>d.pop(),d=>d[0].title='Unapproved',d=>d[0].status='Unapproved',d=>d[0].id=d[1].id,d=>Object.assign(d[0],{start:'2026-02-30',confirmed:true}),d=>Object.assign(d[0],{start:'2099-01-01',confirmed:true}),d=>Object.assign(d[0],{start:'2020-01-01',end:'2019-01-01',confirmed:true}),d=>Object.assign(d[0],{end:'2020-01-01',confirmed:true}),d=>d[0].note='Unconfirmed detail',d=>Object.assign(d[0],{note:'<script>',confirmed:true})]){
 const d=structuredClone(originalHistory);mutate(d);assert.throws(()=>validateHistory(d,'2026-12-15'));
 }
 const d=structuredClone(originalHistory);Object.assign(d[0],{start:'2020-01-01',end:'2021-01-01',note:'A & B',confirmed:true});
 assert.match(historyPreview(validateHistory(d,'2026-12-15')),/A &amp; B/);
 assert.doesNotThrow(()=>new Function(historyScript));
});
test('history previews require owner and CSRF and never persist',async()=>{
 const {req,db}=setup();const body={history:originalHistory,revision:0};
 assert.equal((await req('/admin/history')).status,401);
 assert.equal((await req('/api/history')).status,401);
 assert.equal((await req('/api/history/preview',{...headers,'X-CSRF-Token':'bad'},body)).status,403);
 assert.equal((await req('/api/history/preview',{...headers,Origin:'https://example.com'},body)).status,403);
 const r=await req('/api/history/preview',headers,body);assert.equal(r.status,200);assert.match((await r.json()).preview,/Not recorded/);
 assert.equal(db.prepare('SELECT count(*) n FROM history_drafts').get().n,0);
 assert.equal((await req('/admin/history',headers)).status,200);
});
test('history drafts isolate proposals and reject stale revisions',async()=>{
 const {req,db,env}=setup();const history=structuredClone(originalHistory);Object.assign(history[0],{note:'Synthetic test detail',confirmed:true});
 const body={history,revision:0};const results=await Promise.all([req('/api/history/draft',headers,body),req('/api/history/draft',headers,body)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 const d=await (await req('/api/history',headers)).json();assert.equal(d.history[0].note,'Synthetic test detail');assert.equal(d.revision,1);
 assert.equal(originalHistory[0].note,'');
 env.ADMIN_GOOGLE_SUB='other';assert.equal((await req('/api/history',headers)).status,401);
 assert.equal(db.prepare('SELECT count(*) n FROM history_drafts').get().n,1);
});
