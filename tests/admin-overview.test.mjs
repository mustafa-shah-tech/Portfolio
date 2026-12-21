import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createWorker } from '../admin-auth/worker.mjs';
import { contentCounts } from '../admin-auth/counts.mjs';
import { overview } from '../admin-auth/overview.mjs';
import { blogSlugs } from '../admin-auth/blog.mjs';
import { projects } from '../src/data/projects.ts';
import { certificates } from '../src/data/certificates.ts';
const now='2026-12-15T00:00:00Z';
const run={id:123,head_branch:'main',status:'completed',conclusion:'success',updated_at:now};
const network=async()=>Response.json({workflow_runs:[run]});
test('counts derive from actual curated sources and preserve unavailable versus zero',()=>{
 const c=contentCounts(0);
 assert.equal(c.projects,projects.length);
 assert.equal(c.certificates,certificates.length);
 assert.equal(c.articles,0);
 assert.equal(contentCounts(null).articles,null);
 assert.equal(c.featuredProjects,projects.filter(p=>p.featured).length);
});
test('deployment records use actual validated workflow result and explicit unavailable state',async()=>{
 const d=await overview(network,now);
 assert.equal(d.deployments.githubPages.conclusion,'success');
 assert.equal(d.deployments.productionQA.url,'https://github.com/mustafa-shah-tech/Portfolio/actions/runs/123');
 assert.equal(d.deployments.cloudflare.state,'unavailable');
 for(const fetcher of [async()=>{throw Error('offline')},async()=>new Response('',{status:403}),async()=>Response.json({workflow_runs:[{...run,head_branch:'other'}]})]){
  const v=await overview(fetcher,now);
  assert.equal(v.deployments.githubPages.state,'unavailable');
  assert.equal(v.deployments.productionQA.state,'unavailable');
 }
});
test('rate-limited workflow details fall back to official branch badges with no invented run fields',async()=>{
 const data=await overview(async url=>{
  const target=new URL(url);
  if(target.hostname==='api.github.com')return new Response('',{status:403});
  assert.equal(target.hostname,'github.com');
  assert.equal(target.searchParams.get('branch'),'main');
  return new Response('<svg><title>Production QA - '+(target.pathname.includes('production-qa')?'passing':'no status')+'</title></svg>',{
   headers:{'Content-Type':'image/svg+xml'},
  });
 },now);
 assert.equal(data.deployments.githubPages.state,'empty');
 assert.equal(data.deployments.productionQA.status,'passing');
 assert.equal(data.deployments.productionQA.source,'badge');
 assert.equal(data.deployments.productionQA.updatedAt,undefined);
 assert.equal(data.deployments.productionQA.url,'https://github.com/mustafa-shah-tech/Portfolio/actions/workflows/production-qa.yml');
});
test('overview endpoints deny unauthenticated and foreign requests before external access',async()=>{
 let calls=0;
 const worker=createWorker(async()=>{calls++;return network()});
 const session='a'.repeat(64);
 const key=createHash('sha256').update(session).digest('hex');
 const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(){return {bind(d){return {first:async()=>d===key?{subject:'owner',expires:9999999999}:null}}}}}};
 const req=(path,headers={},method='GET')=>worker.fetch(new Request('http://127.0.0.1:8787'+path,{headers,method}),env);
 assert.equal((await req('/api/overview')).status,401);
 assert.equal((await req('/admin')).status,401);
 assert.equal((await req('/api/overview',{Cookie:'admin_session='+session,'Sec-Fetch-Site':'cross-site'})).status,403);
 assert.equal((await req('/api/overview',{},'POST')).status,405);
 assert.equal(calls,0);
 const res=await req('/api/overview',{Cookie:'admin_session='+session});
 assert.equal(res.status,200);
 assert.equal(res.headers.get('cache-control'),'no-store');
 const {counts}=await res.json();
 assert.equal(counts.projects,projects.length);
 assert.equal(counts.articles,blogSlugs.length);
 assert.ok(counts.articles>0);
 assert.equal(calls,2);
 const html=await req('/admin',{Cookie:'admin_session='+session});
 assert.equal(html.status,200);
 assert.match(await html.text(),/Portfolio dashboard/);
 assert.equal(calls,2,'dashboard document must not wait for an upstream integration');
 env.ADMIN_GOOGLE_SUB='other';
 assert.equal((await req('/api/overview',{Cookie:'admin_session='+session})).status,401);
});
