import { escapeHtml } from './projects.mjs';
const endpoint='https://api.github.com/repos/mustafa-shah-tech/Portfolio';
export async function analytics(network=fetch,now=new Date().toISOString()){
 const unavailable={state:'unavailable',source:endpoint};
 let repository=unavailable;
 try{
  const response=await network(endpoint,{redirect:'error',headers:{Accept:'application/vnd.github+json','User-Agent':'Portfolio-local-admin'},signal:AbortSignal.timeout(5000)});
  if(response.ok){
   const data=await response.json();
   if(data.full_name==='mustafa-shah-tech/Portfolio'&&['stargazers_count','forks_count','subscribers_count'].every(k=>Number.isSafeInteger(data[k])&&data[k]>=0)){
    repository={state:'available',source:endpoint,stars:data.stargazers_count,forks:data.forks_count,watchers:data.subscribers_count,retrievedAt:now};
   }
  }
 }catch{}
 return {repository,websiteTraffic:{state:'unavailable',reason:'No connected traffic report'},searchPerformance:{state:'unavailable',reason:'No connected webmaster report'},privacy:{collection:'No new visitor tracking or cookies',consent:'Not collected by this dashboard; review before enabling any visitor analytics'},checkedAt:now};
}
export function analyticsPage(d){
 const r=d.repository;
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Analytics</title><style>body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;max-width:900px;margin:auto;padding:1rem}a{color:#91baff}</style><main><a href="/admin">Overview</a><h1>Analytics</h1><h2>Public GitHub repository metrics</h2>'+(r.state==='available'?'<dl><dt>Stars</dt><dd>'+r.stars+'</dd><dt>Forks</dt><dd>'+r.forks+'</dd><dt>Subscribers</dt><dd>'+r.watchers+'</dd></dl>':'<p>Unavailable</p>')+'<p>Repository engagement is not website traffic. Source: '+escapeHtml(r.source)+'</p><h2>Website traffic</h2><p>Unavailable — no connected report.</p><h2>Search performance</h2><p>Unavailable — no connected report.</p><h2>Privacy and consent</h2><p>No new visitor tracking, analytics cookies or personal visitor records. Any future tracking requires a separate privacy and consent review.</p><p>Checked: '+escapeHtml(d.checkedAt)+'</p></main></html>';
}
