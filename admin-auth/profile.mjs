import { siteMetadata } from '../src/data/site.ts';
import { professionalIdentity,resume } from '../src/data/profile.ts';
import { escapeHtml } from './projects.mjs';
export const identity=Object.freeze({name:siteMetadata.name,jobTitle:siteMetadata.jobTitle,location:professionalIdentity.location,github:professionalIdentity.github,linkedin:professionalIdentity.linkedin});
export const originalProfile=Object.freeze({intro:"I’m an independent developer from Khyber Pakhtunkhwa, Pakistan, also known as Shah G. I build web applications, Windows utilities and automation tools. My work includes Khaata, Android Inspector Pro and DevToolbox.",approach:"I approach development by defining the problem, designing the user workflow and choosing an architecture that fits the application. I work with JavaScript, TypeScript, Node.js and Python, using browser-based interfaces, backend services and desktop frameworks where appropriate.",priorities:"I prioritize clear interfaces, reliable data handling and maintainable code. Khaata demonstrates mobile-first bookkeeping, while Android Inspector Pro turns device diagnostics into a desktop interface. My case studies explain the technical decisions behind these products.",careerDirection:"I’m pursuing software and web development opportunities where I can contribute to practical applications, collaborate with developers and deepen my full-stack engineering skills while continuing to build independent products.",summary:resume.summary,developmentNote:resume.developmentNote});
export function validateProfile(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid profile');
 const keys=Object.keys(originalProfile);
 if(Object.keys(value).length!==keys.length||Object.keys(value).some(k=>!keys.includes(k)))throw Error('Only approved biography fields may be edited');
 const result={};
 for(const key of keys){
  const v=value[key];
  if(typeof v!=='string'||!v.trim()||v.length>4000||/[\u0000-\u001f\u007f]/.test(v)||/[<>]/.test(v))throw Error('Invalid biography field: '+key);
  result[key]=v.trim();
 }
 return result;
}
export function profilePreview(profile){
 const headings={intro:'About',approach:'How I work',priorities:'Priorities',careerDirection:'Career direction',summary:'CV summary',developmentNote:'Development experience'};
 return '<article><h1>'+escapeHtml(identity.name)+'</h1><p>'+escapeHtml(identity.jobTitle)+'</p><p>'+escapeHtml(identity.location)+'</p>'+Object.entries(profile).map(([k,v])=>'<h2>'+escapeHtml(headings[k])+'</h2><p>'+escapeHtml(v)+'</p>').join('')+'</article>';
}
export function profilePage(){
 const fields=Object.keys(originalProfile).map(k=>'<label for="'+k+'">'+k+'</label><textarea id="'+k+'" maxlength="4000" rows="5" required></textarea>').join('');
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Profile drafts</title><style>body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;max-width:900px;margin:auto;padding:1rem}label,textarea,button{display:block;margin:.7rem 0}textarea{width:95%}iframe{width:100%;min-height:400px;background:white}a{color:#91baff}</style><main><a href="/admin">Overview</a><h1>Profile drafts</h1><p>Identity is read-only. Edit approved biography fields only. Review factual accuracy before any future publishing.</p><p id="identity"></p>'+fields+'<button id="preview">Validate and preview</button><button id="save">Save local draft</button><p role="status" id="status"></p><iframe id="result" title="Biography preview" sandbox=""></iframe></main><script src="/admin/profile.js"></script></html>';
}
export const profileScript=`const q=id=>document.getElementById(id);let revision=0,csrf='',keys=[];
function disable(v){q('preview').disabled=q('save').disabled=v;}
async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});if(!r.ok)throw Error('Request failed: '+r.status);return r.json();}
async function action(save){disable(true);try{const profile=Object.fromEntries(keys.map(k=>[k,q(k).value]));const d=await api('/api/profile/'+(save?'draft':'preview'),{profile,revision});q('result').srcdoc=d.preview;if(save)revision=d.revision;q('status').textContent=save?'Saved locally, not published':'Valid preview, not saved';}catch(e){q('status').textContent=e.message;}finally{disable(false);}}
q('preview').onclick=()=>action(false);q('save').onclick=()=>action(true);
(async()=>{disable(true);const s=await fetch('/auth/session');if(!s.ok)throw Error('Sign in required');csrf=s.headers.get('X-CSRF-Token');const d=await api('/api/profile');revision=d.revision;keys=Object.keys(d.profile);for(const k of keys)q(k).value=d.profile[k];q('identity').textContent=d.identity.name+' — '+d.identity.jobTitle+' — '+d.identity.location;disable(false);})().catch(e=>q('status').textContent=e.message);
`;
