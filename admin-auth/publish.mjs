import { validateCv, originalCv } from './cv.mjs';
const endpoint='https://api.github.com/repos/mustafa-shah-tech/Portfolio/contents/src/data/profile.ts';
const sha=/^[a-f0-9]{40}$/;
const encode=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const decode=s=>new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
export async function readSource(network,credential){
 const r=await network(endpoint+'?ref=main',{redirect:'error',headers:{Authorization:'Bearer '+credential,Accept:'application/vnd.github+json','User-Agent':'Portfolio-local-admin'},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Repository read failed');
 const f=await r.json();
 if(f.path!=='src/data/profile.ts'||f.type!=='file'||f.encoding!=='base64'||!sha.test(f.sha)||typeof f.content!=='string'||f.content.length>30000)throw Error('Unexpected repository file');
 return {sha:f.sha,source:decode(f.content)};
}
export function replaceNarrative(source,before,after){
 before=validateCv(before);after=validateCv(after);
 for(const k of ['summary','developmentNote']){
  const old=before[k],lines=source.split('\n');
  const matches=lines.map((line,i)=>({line,i})).filter(({line})=>line==='  '+k+": '"+old.replaceAll('\\','\\\\').replaceAll("'","\\'")+"',"||line==='  '+k+': '+JSON.stringify(old)+',');
  if(matches.length!==1)throw Error('Local and remote source differ');
  if(old!==after[k])lines[matches[0].i]='  '+k+': '+JSON.stringify(after[k]).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')+',';
  source=lines.join('\n');
 }
 return source;
}
export async function reviewPublish(network,credential,draft){
 const current=await readSource(network,credential),after=replaceNarrative(current.source,originalCv,draft);
 if(after===current.source)throw Error('No changes');
 return {sha:current.sha,before:current.source,after};
}
export async function commitPublish(network,credential,review){
 const current=await readSource(network,credential);
 if(current.sha!==review.sha||current.source!==review.before)throw Error('Remote changed');
 const r=await network(endpoint,{method:'PUT',redirect:'error',headers:{Authorization:'Bearer '+credential,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'Portfolio-local-admin'},body:JSON.stringify({message:'Publish reviewed CV narrative',content:encode(review.after),sha:review.sha,branch:'main'}),signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('Commit not confirmed');
 const d=await r.json();
 if(!sha.test(d.commit?.sha)||!sha.test(d.content?.sha))throw Error('Unexpected commit response');
 return {commit:d.commit.sha,fileSha:d.content.sha};
}
