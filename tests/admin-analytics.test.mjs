import test from 'node:test';
import assert from 'node:assert/strict';
import { analytics,analyticsPage } from '../admin-auth/analytics.mjs';
import { createWorker } from '../admin-auth/worker.mjs';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const payload={full_name:'mustafa-shah-tech/Portfolio',stargazers_count:0,forks_count:2,subscribers_count:1};
test('analytics accepts real source fields including zero; never substitutes traffic estimates',async()=>{
 const result=await analytics(async(url,opts)=>{assert.equal(url,'https://api.github.com/repos/mustafa-shah-tech/Portfolio');assert.equal(opts.redirect,'error');return Response.json(payload);},'2026-12-15T00:00:00Z');
 assert.equal(result.repository.stars,0);assert.equal(result.repository.forks,2);assert.equal(result.websiteTraffic.state,'unavailable');assert.equal(result.searchPerformance.state,'unavailable');
 assert.match(analyticsPage(result),/not website traffic/);
 for(const fetch of [async()=>Response.json({...payload,stargazers_count:-1}),async()=>Response.json({...payload,full_name:'other/repo'}),async()=>new Response('',{status:403}),async()=>{throw Error('network');}]){
  assert.equal((await analytics(fetch)).repository.state,'unavailable');
 }
});
test('analytics is authenticated, read-only and avoids external calls before authorization',async()=>{
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../admin-auth/migrations/0001_auth.sql',import.meta.url),'utf8'));
 const session='b'.repeat(64);db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(session).digest('hex'),'owner',Math.floor(Date.now()/1000)+3600);
 const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(q){return{bind(...args){return{first:async()=>db.prepare(q).get(...args)}}}}}};
 let calls=0;const worker=createWorker(async()=>{calls++;return Response.json(payload);});
 const req=(method='GET',headers={})=>worker.fetch(new Request('http://127.0.0.1:8787/api/analytics',{method,headers}),env);
 assert.equal((await req()).status,401);assert.equal(calls,0);
 const headers={Cookie:'admin_session='+session};assert.equal((await req('POST',headers)).status,405);assert.equal(calls,0);
 assert.equal((await req('GET',{...headers,'Sec-Fetch-Site':'cross-site'})).status,403);assert.equal(calls,0);
 const r=await req('GET',headers);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal((await r.json()).repository.forks,2);assert.equal(calls,1);
});
