import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createWorker } from '../admin-auth/worker.mjs';
import { originalSeo,validateSeo,seoPreview,seoScript,seoGraph } from '../admin-auth/seo.mjs';
const origin='http://127.0.0.1:8787',session='f'.repeat(64);
const hash=x=>createHash('sha256').update(x).digest('hex');
const headers={Cookie:'admin_session='+session,Origin:origin,'X-CSRF-Token':hash('portfolio-admin-csrf:v1:'+session),'Content-Type':'application/json'};
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const n of ['0001_auth.sql','0011_seo_drafts.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+n,import.meta.url),'utf8'));
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(session),'owner',Math.floor(Date.now()/1000)+3600);
 const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(q){return{bind(...args){return{first:async()=>db.prepare(q).get(...args),run:async()=>db.prepare(q).run(...args)}}}}}};
 const worker=createWorker(async()=>{throw Error('Unexpected network')});
 const req=(p,h={},body)=>worker.fetch(new Request(origin+p,{headers:h,method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body)}),env);
 return {req,db,env};
}
test('SEO protects canonical identity and derives safe JSON-LD',()=>{
 assert.deepEqual(validateSeo(originalSeo),originalSeo);
 for(const p of [{canonical:'https://evil.example/'},{title:'<script>'},{description:''},{sameAs:[]},{title:'x'.repeat(121)}])assert.throws(()=>validateSeo({...originalSeo,...p}));
 const graph=seoGraph(originalSeo);assert.equal(graph.url,originalSeo.canonical);assert.equal(graph['@context'],'https://schema.org');assert.equal(graph.author['@id'],originalSeo.canonical+'#person');
 assert.match(seoPreview({...originalSeo,title:'A & B'}),/A &amp; B/);assert.doesNotThrow(()=>new Function(seoScript));
});
test('SEO drafts require owner and CSRF and previews do not persist',async()=>{
 const {req,db,env}=setup();const body={seo:{...originalSeo,title:'Draft title'},revision:0};
 assert.equal((await req('/api/seo')).status,401);
 assert.equal((await req('/api/seo/preview',{...headers,'X-CSRF-Token':'bad'},body)).status,403);
 assert.equal((await req('/api/seo/preview',headers,body)).status,200);
 assert.equal(db.prepare('SELECT count(*) n FROM seo_drafts').get().n,0);
 const results=await Promise.all([req('/api/seo/draft',headers,body),req('/api/seo/draft',headers,body)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 assert.equal((await (await req('/api/seo',headers)).json()).seo.title,'Draft title');
 env.ADMIN_GOOGLE_SUB='other';assert.equal((await req('/api/seo',headers)).status,401);
});
