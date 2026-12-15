import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { deploymentStatus,deploymentsPage } from '../admin-auth/deployments.mjs';
import { createWorker } from '../admin-auth/worker.mjs';
const now='2026-12-15T00:00:00Z',sha='a'.repeat(40);
const root='https://api.github.com/repos/mustafa-shah-tech/Portfolio/actions/';
const files=['deploy.yml','browser-qa.yml','admin-auth-local.yml','production-qa.yml'];
function fixture(url,options){
 assert.ok(url.startsWith(root));assert.equal(options.redirect,'error');assert.equal(options.headers.Authorization,undefined);
 const path=url.slice(root.length);
 const i=files.findIndex(f=>path==='workflows/'+f+'/runs?branch=main&per_page=1');
 if(i>=0)return Response.json({workflow_runs:[{id:100+i,head_branch:'main',head_sha:sha,created_at:now,updated_at:now,status:i===1?'in_progress':'completed',conclusion:i===0?'failure':i===1?null:i===2?'success':'skipped'}]});
 const match=/^runs\/(10[0-3])\/jobs\?per_page=100&filter=latest$/.exec(path);
 assert.ok(match,'Unexpected request '+path);
 const id=Number(match[1]),failed=id===100,pending=id===101;
 return Response.json({total_count:1,jobs:[{id:id+100,run_id:id,name:failed?'<script>bad</script>':'Build',status:pending?'in_progress':'completed',conclusion:failed?'failure':pending?null:id===103?'skipped':'success',started_at:now,completed_at:pending?null:now,steps:[{name:'Check & verify',status:pending?'in_progress':'completed',conclusion:failed?'failure':pending?null:'success'}]}]});
}
test('four fixed workflow feeds expose genuine run, commit, job and failed-step fields',async()=>{
 const calls=[];const d=await deploymentStatus(async(u,o)=>{calls.push(u);return fixture(u,o)},now);
 assert.equal(calls.length,8);assert.deepEqual(d.workflows.map(w=>w.workflow),files);
 assert.deepEqual(d.workflows.map(w=>w.conclusion),['failure',null,'success','skipped']);
 assert.equal(d.workflows[0].commit,sha);assert.equal(d.workflows[0].createdAt,now);
 assert.equal(d.workflows[0].jobs[0].url,'https://github.com/mustafa-shah-tech/Portfolio/actions/runs/100/job/200');
 assert.deepEqual(d.workflows[0].jobs[0].failedSteps,[{name:'Check & verify',conclusion:'failure'}]);
 assert.equal(d.workflows[1].jobs[0].completedAt,null);
 assert.equal(d.cloudflare.state,'unavailable');
 const html=deploymentsPage(d);
 assert.match(html,/&lt;script&gt;bad&lt;\/script&gt;/);assert.ok(!html.includes('<script>'));
 assert.match(html,/Check &amp; verify/);assert.match(html,/commit\/a{40}/);
});
test('unavailable or malformed upstream responses never imply success',async()=>{
 for(const network of [async()=>{throw Error('offline')},async()=>new Response('',{status:403}),async()=>Response.json({workflow_runs:[{id:1,head_branch:'other'}]})]){
  assert.ok((await deploymentStatus(network,now)).workflows.every(w=>w.state==='unavailable'));
 }
 const d=await deploymentStatus(async(u,o)=>u.includes('/jobs?')?Response.json({total_count:2,jobs:[]}):fixture(u,o),now);
 assert.ok(d.workflows.every(w=>w.state==='available'&&w.jobsState==='unavailable'));
 assert.match(deploymentsPage(d),/Job details unavailable/);
});
test('deployment routes are owner-only, read-only, no-store and reject cross-site requests',async()=>{
 let calls=0;
 const worker=createWorker(async(u,o)=>{calls++;return fixture(u,o)});
 const session='a'.repeat(64),key=createHash('sha256').update(session).digest('hex');
 const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(){return{bind(d){return{first:async()=>d===key?{subject:'owner',expires:9999999999}:null}}}}}};
 const req=(path,headers={},method='GET')=>worker.fetch(new Request('http://127.0.0.1:8787'+path,{headers,method}),env);
 const h={Cookie:'admin_session='+session};
 for(const p of ['/api/deployments','/admin/deployments']){
  assert.equal((await req(p)).status,401);
  assert.equal((await req(p,{...h,'Sec-Fetch-Site':'cross-site'})).status,403);
  assert.equal((await req(p,h,'POST')).status,405);
 }
 assert.equal(calls,0);
 const res=await req('/api/deployments',h);assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');assert.equal((await res.json()).workflows.length,4);
 const page=await req('/admin/deployments',h);assert.equal(page.status,200);assert.match(await page.text(),/Deployment and QA records/);
 env.ADMIN_GOOGLE_SUB='other';assert.equal((await req('/api/deployments',h)).status,401);assert.equal(calls,16);
});
