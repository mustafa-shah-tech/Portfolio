import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createWorker} from '../admin-auth/worker.mjs';
import {originalCv} from '../admin-auth/cv.mjs';

const repo='mustafa-shah-tech/Portfolio',origin='https://portfolio-admin.musstafashah.workers.dev';
const content='/repos/'+repo+'/contents/src/data/profile.ts';
const bytes=readFileSync(new URL('../src/data/profile.ts',import.meta.url),'utf8');
const owner='portfolio-owner',session='a'.repeat(64);
const digest=value=>createHash('sha256').update(value).digest('hex');

function fixture(t) {
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 for(const filename of ['0001_auth.sql','0009_cv_drafts.sql','0012_publish_reviews.sql','0018_hosted_publications.sql']){
  db.exec(readFileSync(new URL('../admin-auth/migrations/'+filename,import.meta.url),'utf8'));
 }
 const draft={...originalCv,summary:'A reviewed portfolio CV narrative for the hosted test.'};
 const now=Math.floor(Date.now()/1000);
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(session),owner,now+3600);
 db.prepare('INSERT INTO cv_drafts VALUES(?,?,?,?)').run(owner,JSON.stringify(draft),1,now);
 const DB={prepare(query){return{bind(...values){return{first:async()=>db.prepare(query).get(...values),run:async()=>db.prepare(query).run(...values),all:async()=>({results:db.prepare(query).all(...values)})};}};}};
 const env={DB,ADMIN_MODE:'password',ADMIN_GOOGLE_SUB:owner,ADMIN_PUBLISHING:'enabled',GITHUB_PUBLISH_TOKEN:'fixture-credential'};
 const calls=[],branches=new Map(),pulls=[];
 let main='1'.repeat(40),mainSource=bytes,mainFile='2'.repeat(40),workflowState='pending',siteVerified=false;
 const githubPayload=(source,sha)=>({path:'src/data/profile.ts',type:'file',encoding:'base64',content:Buffer.from(source).toString('base64'),sha});
 const worker=createWorker(async(input,opts={})=>{
  const url=new URL(input),path=url.pathname,method=opts.method||'GET';
  calls.push([method,url.origin,path]);
  if(url.hostname!=='api.github.com'){
   assert.equal(opts.headers,undefined);
   const html=siteVerified?`<p>${draft.summary}</p><p>${draft.developmentNote}</p>`:'<p>Previous release</p>';
   return new Response(html);
  }
  assert.ok(path.startsWith('/repos/'+repo+'/'));
  if(path.endsWith('/git/ref/heads/main'))return Response.json({ref:'refs/heads/main',object:{type:'commit',sha:main}});
  if(path===content&&method==='GET')return Response.json(githubPayload(mainSource,mainFile));
  if(path.endsWith('/git/refs')&&method==='POST'){
   const {ref,sha}=JSON.parse(opts.body);
   assert.match(ref,/^refs\/heads\/portfolio-admin\/cv-[a-f0-9]{32}$/);
   assert.equal(sha,main);
   branches.set(ref.slice(11),{base:sha});
   return Response.json({ref,object:{sha}},{status:201});
  }
  if(path===content&&method==='PUT'){
   const data=JSON.parse(opts.body),branch=branches.get(data.branch);
   assert.ok(branch);
   assert.equal(data.sha,mainFile);
   const head=(3+pulls.length).toString().repeat(40);
   Object.assign(branch,{source:Buffer.from(data.content,'base64').toString('utf8'),head});
   return Response.json({commit:{sha:head},content:{sha:'7'.repeat(40)}});
  }
  if(path.endsWith('/pulls')&&method==='POST'){
   const {head,base}=JSON.parse(opts.body);
   assert.equal(base,'main');
   const pull={number:pulls.length+1,state:'open',merged:false,head:{ref:head,sha:branches.get(head).head,repo:{full_name:repo}},base:{ref:base,repo:{full_name:repo}}};
   pulls.push(pull);
   return Response.json(pull,{status:201});
  }
  if(/\/pulls\/\d+$/.test(path))return Response.json(pulls[Number(path.split('/').at(-1))-1]);
  if(path.endsWith('/actions/workflows/deploy.yml/runs')&&url.searchParams.has('head_sha')){
   const pull=pulls[0];
   return Response.json({workflow_runs:[{id:42,head_sha:pull.merged?main:pull.head.sha,head_branch:pull.merged?'main':pull.head.ref,status:workflowState==='pending'?'queued':'completed',conclusion:workflowState==='pending'?null:workflowState}]});
  }
  if(path.endsWith('/actions/runs/42/jobs'))return Response.json({jobs:[{name:'Build portfolio',conclusion:'failure'}]});
  return Response.json({workflow_runs:[]});
 });
 const auth={Cookie:'__Host-admin_session='+session,Origin:origin,'Content-Type':'application/json','X-CSRF-Token':digest('portfolio-admin-csrf:v1:'+session)};
 const request=(path,data,headers=auth)=>worker.fetch(new Request(origin+path,{method:data===undefined?'GET':'POST',headers,...(data===undefined?{}:{body:JSON.stringify(data)})}),env);
 function merge(){
  const pull=pulls[0];
  const branch=branches.get(pull.head.ref);
  main='8'.repeat(40);mainFile='7'.repeat(40);mainSource=branch.source;
  Object.assign(pull,{state:'closed',merged:true,merge_commit_sha:main});
 }
 return {db,draft,env,calls,pulls,request,merge,drift(){main='9'.repeat(40);},workflow(state){workflowState=state;},verifySites(){siteVerified=true;}};
}

test('hosted publisher requires explicit approval and opens only a reviewed CV pull request',async t=>{
 const {db,draft,env,request,calls,pulls,merge,workflow,verifySites}=fixture(t);
 assert.equal((await request('/api/publish/review',{},{})).status,401);
 assert.equal((await request('/api/publish/review',{}, {Origin:origin,Cookie:'__Host-admin_session='+session,'X-CSRF-Token':'wrong'})).status,403);
 env.ADMIN_PUBLISHING='disabled';
 assert.equal((await request('/api/publish/review',{})).status,503);
 env.ADMIN_PUBLISHING='enabled';
 const approved=await (await request('/api/publish/review',{})).json();
 assert.equal(approved.before,bytes);
 assert.ok(approved.after.includes(draft.summary));
 assert.equal((await request('/api/publish/commit',{id:approved.id,approved:false})).status,400);
 assert.equal(calls.filter(([method])=>method!=='GET').length,0);
 const res=await request('/api/publish/commit',{id:approved.id,approved:true});
 assert.equal(res.status,201);
 assert.equal((await res.json()).pullRequestUrl,`https://github.com/${repo}/pull/1`);
 assert.equal((await request('/api/publish/commit',{id:approved.id,approved:true})).status,409);
 const another=await (await request('/api/publish/review',{})).json();
 assert.equal((await request('/api/publish/commit',{id:another.id,approved:true})).status,409);
 assert.equal(pulls.length,1);
 assert.equal(db.prepare('SELECT payload FROM cv_drafts').get().payload,JSON.stringify(draft));
 let status=(await (await request('/api/deployments')).json()).publication;
 assert.equal(status.pullRequest,'open');
 assert.equal(status.verified,null);
 merge();workflow('failure');
 status=(await (await request('/api/deployments')).json()).publication;
 assert.equal(status.workflow.conclusion,'failure');
 assert.deepEqual(status.workflow.failedJobs,[{name:'Build portfolio',conclusion:'failure'}]);
 assert.equal(status.verified,null);
 workflow('success');
 status=(await (await request('/api/deployments')).json()).publication;
 assert.deepEqual(status.public,{github:'pending',cloudflare:'pending'});
 assert.equal(status.verified,null);
 verifySites();
 status=(await (await request('/api/deployments')).json()).publication;
 assert.deepEqual(status.public,{github:'verified',cloudflare:'verified'});
 assert.ok(status.verified);
 const rollback=await (await request('/api/publish/rollback-review',{})).json();
 assert.equal(rollback.before,approved.after);
 assert.equal(rollback.after,bytes);
});

test('stale commits and changed draft revisions leave the saved draft and repository intact',async t=>{
 const {db,draft,request,calls,drift}=fixture(t);
 let review=await (await request('/api/publish/review',{})).json();
 db.exec('UPDATE cv_drafts SET revision=2');
 assert.equal((await request('/api/publish/commit',{id:review.id,approved:true})).status,409);
 review=await (await request('/api/publish/review',{})).json();
 drift();
 assert.equal((await request('/api/publish/commit',{id:review.id,approved:true})).status,409);
 assert.equal(calls.filter(([method])=>method!=='GET').length,0);
 assert.equal(db.prepare('SELECT payload FROM cv_drafts').get().payload,JSON.stringify(draft));
 assert.equal(db.prepare('SELECT state FROM hosted_publications').get().state,'failed');
});
