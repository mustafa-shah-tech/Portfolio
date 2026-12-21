import { escapeHtml as esc } from './projects.mjs';
import { workflowBadge } from './overview.mjs';
const repo='mustafa-shah-tech/Portfolio';
const api='https://api.github.com/repos/'+repo+'/actions/';
const link='https://github.com/'+repo;
const workflows=[['deploy.yml','Build and deployment'],['browser-qa.yml','Browser QA'],['admin-auth-local.yml','Local admin authentication QA'],['production-qa.yml','Production QA']];
const statuses=new Set(['queued','in_progress','completed','requested','waiting','pending']);
const conclusions=new Set(['success','failure','cancelled','skipped','timed_out','action_required','neutral','stale','startup_failure']);
const id=x=>Number.isSafeInteger(x)&&x>0;
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const state=x=>statuses.has(x.status)&&(x.status==='completed'?conclusions.has(x.conclusion):x.conclusion==null);
const name=x=>typeof x==='string'&&x.length>0&&x.length<=300;
async function get(network,path){
 const r=await network(api+path,{redirect:'error',headers:{Accept:'application/vnd.github+json','User-Agent':'Portfolio-local-admin','X-GitHub-Api-Version':'2022-11-28'},signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error('Unavailable');
 return r.json();
}
async function latest(network,[workflow,label]){
 const unavailable={workflow,label,state:'unavailable'};
 try{
  const data=await get(network,'workflows/'+workflow+'/runs?branch=main&per_page=1');
  const r=data.workflow_runs?.[0];
  if(!r||!id(r.id)||r.head_branch!=='main'||!state(r)||!date(r.updated_at)||!date(r.created_at)||!(/^[a-f0-9]{40}$/).test(r.head_sha))return unavailable;
  const startedAt=date(r.run_started_at)?r.run_started_at:null;
  const completedAt=r.status==='completed'?r.updated_at:null;
  const duration=startedAt&&completedAt?(Date.parse(completedAt)-Date.parse(startedAt))/1000:null;
  const record={workflow,label,state:'available',id:r.id,branch:r.head_branch,trigger:name(r.event)?r.event:null,
   status:r.status,conclusion:r.conclusion??null,commit:r.head_sha,createdAt:r.created_at,updatedAt:r.updated_at,
   startedAt,completedAt,durationSeconds:duration!==null&&duration>=0?duration:null,url:link+'/actions/runs/'+r.id,jobsState:'unavailable',jobs:[]};
  try{
   const d=await get(network,'runs/'+r.id+'/jobs?per_page=100&filter=latest');
   if(!Array.isArray(d.jobs)||!Number.isSafeInteger(d.total_count)||d.total_count!==d.jobs.length||d.jobs.length>100) return record;
   const jobs=[];
   for(const j of d.jobs){
    if(!id(j.id)||j.run_id!==r.id||!name(j.name)||!state(j))return record;
    const steps=j.steps??[];
    if(!Array.isArray(steps)||steps.length>200||steps.some(s=>!name(s.name)||!state(s)))return record;
    jobs.push({name:j.name,status:j.status,conclusion:j.conclusion??null,url:record.url+'/job/'+j.id,startedAt:date(j.started_at)?j.started_at:null,completedAt:date(j.completed_at)?j.completed_at:null,failedSteps:steps.filter(s=>['failure','timed_out','cancelled','action_required','startup_failure'].includes(s.conclusion)).map(s=>({name:s.name,conclusion:s.conclusion}))});
   }
   record.jobs=jobs;record.jobsState='available';
  }catch{}
  return record;
 }catch{return unavailable;}
}
export async function deploymentStatus(network=fetch,now=new Date().toISOString()){
 const records=await Promise.all(workflows.map(async workflow=>{
  const record=await latest(network,workflow);
  return record.state==='available'?record:{...record,...await workflowBadge(network,record.workflow,now)};
 }));
 return {checkedAt:now,workflows:records,cloudflare:{state:'unavailable',reason:'No direct Cloudflare deployment feed configured. Production QA is a separate live verification record.'}};
}
function publicationSection(publication){
 if(!publication)return '';
 const attempt=publication.pullRequestUrl?`<a href="${esc(publication.pullRequestUrl)}">Pull request</a> · ${esc(publication.pullRequest)}`:
  `<a href="${esc(publication.branchUrl)}">Publication branch</a> · ${esc(publication.state)}`;
 const workflow=publication.workflow?`<p><a href="${esc(publication.workflow.url)}">Commit workflow</a> · ${esc(publication.workflow.conclusion||publication.workflow.status)}</p>`:'<p>Commit workflow pending or unavailable.</p>';
 const publicSite=publication.public?`<p><a href="https://mustafa-shah-tech.github.io/Portfolio/cv/">GitHub Pages CV</a> · ${esc(publication.public.github)}</p><p><a href="https://portfolio.musstafashah.workers.dev/cv/">Cloudflare CV</a> · ${esc(publication.public.cloudflare)}</p>`:'';
 const failures=publication.workflow?.failedJobs?.length?'<ul>'+publication.workflow.failedJobs.map(job=>`<li>${esc(job.name)} · ${esc(job.conclusion)}</li>`).join('')+'</ul>':'';
 const previous=publication.previous?`<p><a href="${esc(publication.previous.pullRequestUrl)}">Previous verified publication</a> · ${esc(publication.previous.commit)}</p>`:'';
 return `<section><h2>Latest CV publication</h2><p>${attempt}</p>
 <p>Requested ${new Date(publication.created*1000).toISOString()}</p>
 ${publication.commit?`<p>Commit: ${esc(publication.commit)}</p>`:''}${workflow}${failures}${publicSite}${previous}
 ${publication.verified?`<p>Verified ${new Date(publication.verified*1000).toISOString()}</p>`:''}
 ${publication.rollbackAvailable?'<p><a href="/admin/publish">Review a rollback</a></p>':''}
 ${publication.upstreamUnavailable?'<p>Publication status could not be refreshed.</p>':''}</section>`;
}
export function deploymentsPage(d){
 const badge=w=>'<section><h2>'+esc(w.label)+'</h2><p>'+esc(w.status??'No status reported')+' · GitHub status badge</p><p><a href="'+esc(w.url)+'">Workflow records</a></p></section>';
 const sections=d.workflows.map(w=>w.source==='badge'?badge(w):'<section><h2>'+esc(w.label)+'</h2>'+(w.state!=='available'?'<p>Unavailable</p>':'<p>'+esc(w.conclusion??w.status)+'</p><p>Commit: <a href="'+link+'/commit/'+esc(w.commit)+'">'+esc(w.commit)+'</a></p><p>Created: '+esc(w.createdAt)+' · Updated: '+esc(w.updatedAt)+'</p><p>Run '+esc(w.id)+' · '+esc(w.branch)+' · '+esc(w.trigger??'Trigger unavailable')+'</p><p>Started '+esc(w.startedAt??'Unavailable')+' · Finished '+esc(w.completedAt??'Unavailable')+' · '+esc(w.durationSeconds===null?'Duration unavailable':w.durationSeconds+' s')+'</p><p><a href="'+esc(w.url)+'">Workflow record</a></p>'+(w.jobsState!=='available'?'<p>Job details unavailable</p>':w.jobs.length===0?'<p>No jobs reported yet</p>':'<ul>'+w.jobs.map(j=>'<li><a href="'+esc(j.url)+'">'+esc(j.name)+'</a>: '+esc(j.conclusion??j.status)+'<p>Started: '+esc(j.startedAt??'Unavailable')+' · Completed: '+esc(j.completedAt??'Unavailable')+'</p>'+(j.failedSteps.length?'<ul>'+j.failedSteps.map(s=>'<li>'+esc(s.name)+': '+esc(s.conclusion)+'</li>').join('')+'</ul>':'')+'</li>').join('')+'</ul>'))+'</section>').join('');
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Deployment records</title><style>body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;max-width:1000px;margin:auto;padding:1rem;overflow-wrap:anywhere}a{color:#91baff}section{border:1px solid #52647d;padding:1rem;margin:1rem 0;border-radius:10px}</style><main><a href="/admin">Overview</a><h1>Deployment and QA records</h1>'+publicationSection(d.publication)+'<p>Latest main-branch workflow attempts, not a guarantee of current live health. Runs may refer to different commits. Reload to refresh.</p>'+sections+'<p>Workflow records retrieved '+esc(d.checkedAt)+'</p><section><h2>Public website health</h2><div id="monitor-sites"></div><h2>Direct Cloudflare deployments</h2><div id="monitor-workers"></div><button id="monitor-refresh" type="button">Refresh live status</button><p id="monitor-status" role="status">Loading live status…</p></section></main><script src="/admin/live-monitor.js" defer></script></html>';
}
