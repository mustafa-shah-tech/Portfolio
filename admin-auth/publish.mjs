import { validateCv, originalCv } from './cv.mjs';
import { contentPublishingPanel } from './content-publishing-page.mjs';
const endpoint='https://api.github.com/repos/mustafa-shah-tech/Portfolio/contents/src/data/profile.ts';
const sha=/^[a-f0-9]{40}$/;
const encode=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const decode=s=>new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
export async function readSource(network,credential,ref='main'){
 if(ref!=='main'&&!sha.test(ref))throw Error('Invalid source reference');
 const r=await network(endpoint+'?ref='+ref,{redirect:'error',headers:{Authorization:'Bearer '+credential,Accept:'application/vnd.github+json','User-Agent':'Portfolio-local-admin'},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Repository read failed');
 const f=await r.json();
 if(f.path!=='src/data/profile.ts'||f.type!=='file'||f.encoding!=='base64'||!sha.test(f.sha)||typeof f.content!=='string'||f.content.length>30000)throw Error('Unexpected repository file');
 return {sha:f.sha,source:decode(f.content)};
}
export function replaceNarrative(source,before,after){
 before=validateCv(before);after=validateCv(after);
 for(const k of ['summary','developmentNote']){
  const old=before[k],lines=source.split(/(\r?\n)/);
  const matches=lines.map((line,i)=>({line,i})).filter(({line})=>line==='  '+k+": '"+old.replaceAll('\\','\\\\').replaceAll("'","\\'")+"',"||line==='  '+k+': '+JSON.stringify(old)+',');
  if(matches.length!==1)throw Error('Local and remote source differ');
  if(old!==after[k])lines[matches[0].i]='  '+k+': '+JSON.stringify(after[k]).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')+',';
  source=lines.join('');
 }
 return source;
}
export async function reviewPublish(network,credential,draft){
 const current=await readSource(network,credential),after=replaceNarrative(current.source,originalCv,draft);
 if(after===current.source)throw Error('No changes');
 return {sha:current.sha,before:current.source,after};
}
export async function commitPublish(network,credential,review,{branch='main',baseRef='main'}={}){
 if(branch!=='main'&&!/^portfolio-admin\/cv-[a-f0-9]{32}$/.test(branch))throw Error('Invalid publication branch');
 const current=await readSource(network,credential,baseRef);
 if(current.sha!==review.sha||current.source!==review.before)throw Error('Remote changed');
 const r=await network(endpoint,{method:'PUT',redirect:'error',headers:{Authorization:'Bearer '+credential,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'Portfolio-local-admin'},body:JSON.stringify({message:'Publish reviewed CV narrative',content:encode(review.after),sha:review.sha,branch}),signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('Commit not confirmed');
 const d=await r.json();
 if(!sha.test(d.commit?.sha)||!sha.test(d.content?.sha))throw Error('Unexpected commit response');
 return {commit:d.commit.sha,fileSha:d.content.sha};
}

export function publishPage(enabled,hosted=false){
 const approval=hosted?'Open a GitHub pull request for these exact changes.':'Commit these exact changes to main.';
 const button=hosted?'Create reviewed pull request':'Commit reviewed changes';
 return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Reviewed publishing</title>
<style>
body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;max-width:900px;margin:auto;padding:1rem}
pre{white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid #52647d;padding:1rem}
a{color:#91baff}button{margin:.5rem;padding:.6rem}label{display:block}
</style>
<main>
 <a href="/admin">Overview</a>
 <h1>Reviewed publishing</h1>
 ${hosted?contentPublishingPanel(enabled):''}
 <h2>CV narrative</h2>
 <p id="enabled" data-enabled="${enabled?'yes':'no'}">${enabled?'':'Publishing is disabled until a repository-scoped credential is configured.'}</p>
 <p>Review the saved CV narrative fields in <code>src/data/profile.ts</code> and the generated PDF previews before approving.</p>
 <button id="review" disabled>Review saved CV draft</button>
 <button id="rollback" disabled>Review rollback</button>
 <h2>Changed lines</h2>
 <pre id="changes"></pre>
 <details><summary>Full before and after source</summary><h3>Before</h3><pre id="before"></pre><h3>After</h3><pre id="after"></pre></details>
 <label><input id="approve" type="checkbox" disabled> ${approval}</label>
 <button id="commit" disabled>${button}</button>
 <p id="status" role="status"></p>
 <a href="/admin/deployments">Deployment records</a>
</main>
<script src="/admin/publish.js"></script>
</html>`;
}

export const publishScript="const q=id=>document.getElementById(id);let csrf='',review=null,busy=false,expires=0,timer;\nfunction refresh(){q('review').disabled=q('rollback').disabled=busy||!csrf;q('approve').disabled=busy||!review;q('commit').disabled=busy||!review||!q('approve').checked||Date.now()>=expires;}\nfunction reset(){review=null;clearTimeout(timer);q('approve').checked=false;q('changes').textContent='';q('before').textContent='';q('after').textContent='';refresh();}\nasync function api(action,body){const r=await fetch('/api/publish/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});if(!r.ok)throw Error('Request failed ('+r.status+'): '+(await r.text()).slice(0,200));return r.json();}\nasync function load(action){reset();busy=true;refresh();try{review=await api(action,{});const a=review.before.split('\\n'),b=review.after.split('\\n');q('changes').textContent=a.flatMap((line,i)=>line===b[i]?[]:['Line '+(i+1),'- '+line,'+ '+b[i]]).join('\\n');q('before').textContent=review.before;q('after').textContent=review.after;q('status').textContent=(action==='rollback-review'?'Rollback':'Publish')+' review ready. Approval expires shortly.';expires=Date.now()+290000;timer=setTimeout(()=>{reset();q('status').textContent='Review expired; request a fresh review.';},290000);}catch(e){reset();q('status').textContent=e.message;}finally{busy=false;refresh();}}\nq('review').onclick=()=>load('review');q('rollback').onclick=()=>load('rollback-review');q('approve').onchange=refresh;\nq('commit').onclick=async()=>{if(busy||!review||!q('approve').checked||Date.now()>=expires)return;busy=true;refresh();try{const d=await api('commit',{id:review.id,approved:true});q('status').textContent=d.message||'Commit confirmed: '+d.commit+'. Verify deployment and PDF output.';if(d.pullRequestUrl){const a=document.createElement('a');a.href=d.pullRequestUrl;a.textContent='Open GitHub pull request';q('status').append(' ',a);}}catch(e){q('status').textContent=e.message+' Inspect repository before retrying.';}finally{reset();busy=false;refresh();}};\n(async()=>{if(q('enabled').dataset.enabled!=='yes')return;const s=await fetch('/auth/session');if(!s.ok)throw Error('Sign in required');csrf=s.headers.get('X-CSRF-Token')||'';refresh();})().catch(e=>q('status').textContent=e.message);";
