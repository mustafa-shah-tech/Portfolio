import { contentCounts } from './counts.mjs';
import articleCount from './article-count.mjs';
import { blogSlugs } from './blog.mjs';
const repo='mustafa-shah-tech/Portfolio';
const api='https://api.github.com/repos/'+repo+'/actions/workflows/';
const allowedStatus=new Set(['queued','in_progress','completed','requested','waiting','pending']);
const allowedConclusion=new Set(['success','failure','cancelled','skipped','timed_out','action_required','neutral','stale','startup_failure']);
async function latest(network,workflow,now){
 try {
  const res=await network(api+workflow+'/runs?branch=main&per_page=1',{redirect:'error',headers:{Accept:'application/vnd.github+json','User-Agent':'Portfolio-local-admin','X-GitHub-Api-Version':'2022-11-28'},signal:AbortSignal.timeout(5000)});
  if(!res.ok) return {state:'unavailable'};
  const run=(await res.json()).workflow_runs?.[0];
  if(!run||run.head_branch!=='main'||!Number.isSafeInteger(run.id)||run.id<=0||!allowedStatus.has(run.status)||!Number.isFinite(Date.parse(run.updated_at))) return {state:'unavailable'};
  if(run.status==='completed'&&!allowedConclusion.has(run.conclusion)) return {state:'unavailable'};
  return {state:'available',status:run.status,conclusion:run.status==='completed'?run.conclusion:null,updatedAt:run.updated_at,checkedAt:now,url:'https://github.com/'+repo+'/actions/runs/'+run.id};
 } catch {return {state:'unavailable'};}
}
export const overviewCounts=()=>contentCounts(articleCount===null?null:blogSlugs.length);
export async function overview(network=fetch,now=new Date().toISOString()){
 const [githubPages,productionQA]=await Promise.all([latest(network,'deploy.yml',now),latest(network,'production-qa.yml',now)]);
 return {counts:overviewCounts(),countScope:'Local curated content; articles counted at local startup; excludes automatic repository directory.',deployments:{githubPages,productionQA,cloudflare:{state:'unavailable',reason:'No direct Cloudflare deployment feed configured'}},checkedAt:now};
}
