import { contentCounts } from './counts.mjs';
import articleCount from './article-count.mjs';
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
export async function overview(network=fetch,now=new Date().toISOString()){
 const [githubPages,productionQA]=await Promise.all([latest(network,'deploy.yml',now),latest(network,'production-qa.yml',now)]);
 return {counts:contentCounts(articleCount),countScope:'Local curated content; articles counted at local startup; excludes automatic repository directory.',deployments:{githubPages,productionQA,cloudflare:{state:'unavailable',reason:'No direct Cloudflare deployment feed configured'}},checkedAt:now};
}
export function overviewPage(data,auditEnabled=false,accountEnabled=false){
 const signOut=accountEnabled?'<button type="button" id="admin-signout" disabled>Sign out</button><p id="admin-signout-status" role="status"></p>':'<p>Authenticated read-only dashboard</p>';
 const script=accountEnabled?'<script src="/admin/overview.js" defer></script>':'';
 const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const labels={projects:'Projects',featuredProjects:'Featured projects',articles:'Articles',certificates:'Certificates',skills:'Skills',education:'Education'};
 const cards=Object.entries(data.counts).map(([k,v])=>'<section><h2>'+labels[k]+'</h2><p>'+esc(v??'Unavailable')+'</p></section>').join('');
 const deployments=Object.entries(data.deployments).map(([k,v])=>'<section><h2>'+({githubPages:'GitHub Pages workflow',productionQA:'Production QA workflow',cloudflare:'Cloudflare deployment'}[k])+'</h2><p>'+esc(v.state==='available'?v.conclusion??v.status:'Unavailable')+'</p>'+(v.state==='available'?'<p><time>'+esc(v.updatedAt)+'</time></p><a href="'+esc(v.url)+'">Workflow record</a>':'')+'</section>').join('');
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Admin overview</title><style>body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;margin:0;padding:clamp(1rem,4vw,3rem)}main{max-width:1100px;margin:auto}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:1rem}section{border:1px solid #34455d;background:#152235;padding:1rem;border-radius:12px}h2{font-size:1rem}section p{overflow-wrap:anywhere}a{color:#91baff}button{font:inherit;min-height:44px;padding:.5rem .75rem}</style><main><h1>Portfolio admin overview</h1>'+signOut+'<p><a href="/admin/projects">Manage project drafts</a> · <a href="/admin/blog">Manage blog drafts</a> · <a href="/admin/profile">Manage profile drafts</a> · <a href="/admin/skills">Manage skills drafts</a> · <a href="/admin/history">Manage education and experience</a> · <a href="/admin/certificates">Manage certificates</a> · <a href="/admin/contact">Manage contact and socials</a> · <a href="/admin/cv">Manage CV drafts</a> · <a href="/admin/media">Manage media</a> · <a href="/admin/seo">Manage SEO</a> · <a href="/admin/analytics">Analytics</a> · <a href="/admin/publish">Reviewed publishing</a> · <a href="/admin/deployments">Deployment records</a>'+(auditEnabled?' · <a href="/admin/audit">Security audit</a>':'')+(accountEnabled?' · <a href="/admin/account">Account settings</a>':'')+'</p><p>'+esc(data.countScope)+'</p><div class="grid">'+cards+'</div><h2>Deployment and QA records</h2><p>Latest workflow attempts, not proof of live deployment health. Cloudflare deployment status is unavailable independently.</p><div class="grid">'+deployments+'</div><p>Checked: '+esc(data.checkedAt)+'</p></main>'+script+'</html>';
}

export const overviewScript=`
const button=document.querySelector('#admin-signout');
const status=document.querySelector('#admin-signout-status');
button.disabled=false;
button.addEventListener('click',async()=>{
  button.disabled=true;
  try{
    const session=await fetch('/auth/session');
    if(session.status===401){location.replace('/auth/login?session=expired');return;}
    const csrf=session.headers.get('X-CSRF-Token');
    if(!session.ok||!csrf)throw Error('Session status is unavailable.');
    const response=await fetch('/auth/logout',{method:'POST',headers:{'X-CSRF-Token':csrf}});
    if(!response.ok)throw Error('Could not sign out. Try again.');
    location.replace('/auth/login');
  }catch(error){status.textContent=error.message;button.disabled=false;}
});`;
