import test from 'node:test';
import assert from 'node:assert/strict';
import { analytics } from '../admin-auth/analytics.mjs';
import { createReports } from '../admin-auth/reporting.mjs';
import { searchConsole } from '../admin-auth/search-console.mjs';
import { createWorker } from '../admin-auth/worker.mjs';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const payload={full_name:'mustafa-shah-tech/Portfolio',stargazers_count:0,forks_count:2,subscribers_count:1};
test('Search Console uses only a fixed read-only property and preserves observed zero and missing days',async()=>{
 const property='https://mustafa-shah-tech.github.io/Portfolio/';
 const env={SEARCH_CONSOLE_PROPERTY:property,SEARCH_CONSOLE_CLIENT_ID:'fixture-client',
  SEARCH_CONSOLE_CLIENT_SECRET:'fixture-secret',SEARCH_CONSOLE_REFRESH_TOKEN:'fixture-refresh'};
 const now=new Date('2026-12-22T03:00:00Z');
 let calls=0,fixture={rows:[{keys:['2026-12-20'],clicks:0,impressions:9,ctr:0,position:7.5}]};
 const network=async(url,request)=>{
  calls++;
  assert.equal(request.redirect,'error');
  if(url==='https://oauth2.googleapis.com/token'){
   assert.equal(request.body.get('grant_type'),'refresh_token');
   assert.equal(request.body.get('refresh_token'),'fixture-refresh');
   return Response.json({access_token:'fixture-access',token_type:'Bearer'});
  }
  assert.equal(url,'https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(property)+'/searchAnalytics/query');
  assert.equal(request.headers.Authorization,'Bearer fixture-access');
  assert.deepEqual(JSON.parse(request.body),{startDate:'2026-12-07',endDate:'2026-12-20',dimensions:['date'],type:'web',dataState:'final',rowLimit:14});
  return Response.json(fixture);
 };
 assert.deepEqual(await searchConsole(network,{...env,SEARCH_CONSOLE_PROPERTY:'https://example.com/'},7,now),{state:'unconfigured'});
 assert.equal(calls,0);
 const result=await searchConsole(network,env,7,now);
 assert.equal(calls,2);
 assert.equal(result.state,'available');
 assert.deepEqual(result.current,[{date:'2026-12-20',clicks:0,impressions:9,ctr:0,position:7.5}]);
 assert.deepEqual(result.previous,[]);
 assert.doesNotMatch(JSON.stringify(result),/fixture-(secret|refresh|access)/);
 fixture={};
 assert.equal((await searchConsole(network,env,7,now)).state,'empty');
 fixture={rows:[{keys:['2026-12-21'],clicks:0,impressions:9,ctr:0,position:7.5}]};
 assert.equal((await searchConsole(network,env,7,now)).state,'unavailable');
});
test('analytics accepts real source fields including zero; never substitutes traffic estimates',async()=>{
 const result=await analytics(async(url,opts)=>{assert.equal(url,'https://api.github.com/repos/mustafa-shah-tech/Portfolio');assert.equal(opts.redirect,'error');return Response.json(payload);},'2026-12-15T00:00:00Z');
 assert.equal(result.repository.stars,0);assert.equal(result.repository.forks,2);assert.equal(result.websiteTraffic.state,'unavailable');assert.equal(result.searchPerformance.state,'unavailable');
 for(const fetch of [async()=>Response.json({...payload,stargazers_count:-1}),async()=>Response.json({...payload,full_name:'other/repo'}),async()=>new Response('',{status:403}),async()=>{throw Error('network');}]){
  assert.equal((await analytics(fetch)).repository.state,'unavailable');
 }
});

test('reporting preserves source metric definitions, UTC periods and unconfigured states',async()=>{
 const calls=[];
 const env={CLOUDFLARE_ANALYTICS_ACCOUNT:'a'.repeat(32),CLOUDFLARE_ANALYTICS_SITE:'b'.repeat(32),CLOUDFLARE_ANALYTICS_TOKEN:'fixture-analytics'};
 const fetch=async(url,options)=>{
  calls.push({url,options});
  if(url.endsWith('/languages'))return Response.json({JavaScript:200,TypeScript:100});
  if(url.endsWith('/Portfolio'))return Response.json(payload);
  const {variables}=JSON.parse(options.body);
  assert.equal(variables.from,'2026-12-08T00:00:00.000Z');
  assert.equal(variables.to,'2026-12-22T00:00:00.000Z');
  return Response.json({data:{viewer:{accounts:[{rumPageloadEventsAdaptiveGroups:[
   {dimensions:{date:'2026-12-14'},count:4,sum:{visits:1}},
   {dimensions:{date:'2026-12-21'},count:12,sum:{visits:3}},
  ]}]}}});
 };
 const now=new Date('2026-12-22T10:00:00Z');
 const report=createReports(fetch);
 assert.equal((await report({},7,now)).website.state,'unconfigured');
 assert.equal(calls.length,2);
 const result=await report(env,7,now);
 assert.deepEqual(result.website.current,[{date:'2026-12-21',pageViews:12,visits:3}]);
 assert.deepEqual(result.website.previous,[{date:'2026-12-14',pageViews:4,visits:1}]);
 assert.equal(result.languages.items[0].bytes,200);
 assert.ok(!JSON.stringify(result).includes(env.CLOUDFLARE_ANALYTICS_TOKEN));
 assert.equal(await report(env,7,now),result);
 assert.equal(calls.length,5);
 assert.equal(await report(env,800,now),null);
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
