import { contentCounts } from './counts.mjs';
import { publicBlogSlugs } from './blog.mjs';
const repo='mustafa-shah-tech/Portfolio';
const github='https://github.com/'+repo+'/actions/';
const api='https://api.github.com/repos/'+repo+'/actions/workflows/';
const allowedStatus=new Set(['queued','in_progress','completed','requested','waiting','pending']);
const allowedConclusion=new Set(['success','failure','cancelled','skipped','timed_out','action_required','neutral','stale','startup_failure']);
export async function workflowBadge(network,workflow,now){
 try{
  const url=github+'workflows/'+workflow;
  const res=await network(url+'/badge.svg?branch=main',{redirect:'error',signal:AbortSignal.timeout(3000)});
  if(res.ok&&res.headers.get('content-type')?.startsWith('image/svg+xml')){
   const status=(await res.text()).match(/<title>[^<>]* - (passing|failing|cancelled|skipped|in progress|queued|pending|no status)<\/title>/i)?.[1]?.toLowerCase();
   if(status==='no status')return {state:'empty',source:'badge',url,checkedAt:now};
   if(status)return {state:'available',source:'badge',status,checkedAt:now,url};
  }else await res.body?.cancel();
 }catch{}
 return {state:'unavailable'};
}
async function latest(network,workflow,now){
 const request={redirect:'error',signal:AbortSignal.timeout(5000)};
 try {
  const res=await network(api+workflow+'/runs?branch=main&per_page=1',{...request,headers:{Accept:'application/vnd.github+json','User-Agent':'Portfolio-local-admin','X-GitHub-Api-Version':'2022-11-28'}});
  if(res.ok){
   const run=(await res.json()).workflow_runs?.[0];
   if(run?.head_branch==='main'&&Number.isSafeInteger(run.id)&&run.id>0&&allowedStatus.has(run.status)&&Number.isFinite(Date.parse(run.updated_at))&&
    (run.status!=='completed'||allowedConclusion.has(run.conclusion))){
    return {state:'available',source:'run',status:run.status,conclusion:run.status==='completed'?run.conclusion:null,updatedAt:run.updated_at,checkedAt:now,url:github+'runs/'+run.id};
   }
  }else await res.body?.cancel();
 }catch{}
 return workflowBadge(network,workflow,now);
}

export function createOverview(network) {
 let snapshot,inFlight;
 return (refresh=false) => {
  const now=Date.now();
  if(inFlight)return inFlight;
  if(!refresh&&snapshot&&now<snapshot.expires)return snapshot.data;
  inFlight=overview(network,new Date(now).toISOString()).then(data=>{
   snapshot={expires:now+60000,data};
   return data;
  }).finally(()=>{inFlight=null;});
  return inFlight;
 };
}
export const overviewCounts=()=>contentCounts(publicBlogSlugs.length);
export async function overview(network=fetch,now=new Date().toISOString()){
 const [githubPages,productionQA]=await Promise.all([latest(network,'deploy.yml',now),latest(network,'production-qa.yml',now)]);
 return {counts:overviewCounts(),countScope:'Curated content bundled with this Worker; excludes the automatic repository directory.',deployments:{githubPages,productionQA,cloudflare:{state:'unavailable',reason:'No direct Cloudflare deployment feed configured'}},checkedAt:now};
}
