import { projects } from '../src/data/projects.ts';
const fields=['name','category','description','stack','features','featured','mark','status','context','architecture','decision','limitations','contribution','roadmap','liveUrl','releaseUrl','license','operatingSystem','softwareRequirements'];
const optional=new Set(['roadmap','liveUrl','releaseUrl','license','operatingSystem','softwareRequirements']);
const arrays=new Set(['stack','features']);
const urls=new Set(['liveUrl','releaseUrl']);
export const catalog=projects;
export const findProject=slug=>projects.find(p=>p.slug===slug);
const text=(v,max=8000)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
export function validateDraft(base,patch){
 if(!base||!patch||typeof patch!=='object'||Array.isArray(patch)) throw Error('Invalid project draft');
 const output={...base};
 for(const [key,value] of Object.entries(patch)){
  if(!fields.includes(key)) throw Error('Unsupported or immutable field: '+key);
  if(value===null&&optional.has(key)){delete output[key];continue;}
  if(key==='featured'){if(typeof value!=='boolean')throw Error('Invalid featured flag');}
  else if(arrays.has(key)){if(!Array.isArray(value)||value.length<1||value.length>30||!value.every(v=>text(v,300)))throw Error('Invalid '+key);}
  else if(!text(value,key==='name'||key==='category'||key==='mark'?150:8000))throw Error('Invalid '+key);
  if(urls.has(key)){let u;try{u=new URL(value);}catch{throw Error('Invalid URL');}if(u.protocol!=='https:'||u.username||u.password)throw Error('Only HTTPS URLs without credentials allowed');}
  output[key]=value;
 }
 return output;
}
export async function readBody(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''))throw Error('JSON required');
 const reader=req.body?.getReader();if(!reader)throw Error('Body required');
 const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,body='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();throw Error('Body too large');}body+=decoder.decode(value,{stream:true});}body+=decoder.decode();return JSON.parse(body);}finally{reader.releaseLock();}
}
export const escapeHtml=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export function projectPage(){
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Project drafts</title><style>body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;padding:1rem;max-width:900px;margin:auto}label,textarea,select,button{display:block;margin:.7rem 0}textarea{width:95%;height:22rem}button,select,textarea{font:inherit}pre{white-space:pre-wrap;overflow-wrap:anywhere}a{color:#91baff}</style><main><a href="/admin">Overview</a><h1>Project drafts</h1><p>Local drafts only. Existing public records are never overwritten. Select a project and edit its JSON fields.</p><label for="project">Project</label><select id="project"></select><label for="patch">Editable fields (JSON)</label><textarea id="patch" spellcheck="false"></textarea><button id="preview">Validate and preview</button><button id="save">Save local draft</button><p role="status" id="status"></p><pre id="result"></pre></main><script src="/admin/projects.js"></script></html>';
}
export const editorScript=`const q=id=>document.getElementById(id);let revision=0,csrf='',loaded='';
async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});if(!r.ok)throw Error('Request failed: '+r.status+' '+(await r.text()).slice(0,180));return r.json();}
const path=()=>'/api/projects/'+encodeURIComponent(q('project').value);
async function load(){loaded='';q('save').disabled=q('preview').disabled=true;const selected=q('project').value;const d=await api(path());if(q('project').value!==selected)return;revision=d.revision;const editable=Object.fromEntries(Object.entries(d.project).filter(([k])=>['name','category','description','stack','features','featured','mark','status','context','architecture','decision','limitations','contribution','roadmap','liveUrl','releaseUrl','license','operatingSystem','softwareRequirements'].includes(k)));q('patch').value=JSON.stringify(editable,null,2);q('result').textContent='';loaded=selected;q('save').disabled=q('preview').disabled=false;q('status').textContent=revision?'Local draft loaded':'Original loaded';}
async function action(save){if(loaded!==q('project').value)return;const selected=loaded;q('save').disabled=q('preview').disabled=true;try{const d=await api(path()+(save?'/draft':'/preview'),{patch:JSON.parse(q('patch').value),revision});if(selected!==loaded)return;q('result').textContent=JSON.stringify(d.project,null,2);if(save)revision=d.revision;q('status').textContent=save?'Saved locally, not published':'Valid preview, not saved';}catch(e){q('status').textContent=e.message;}finally{if(selected===loaded)q('save').disabled=q('preview').disabled=false;}}
q('project').onchange=()=>load().catch(e=>q('status').textContent=e.message);q('save').onclick=()=>action(true);q('preview').onclick=()=>action(false);
(async()=>{q('save').disabled=q('preview').disabled=true;const s=await fetch('/auth/session');if(!s.ok)throw Error('Sign in required');csrf=s.headers.get('X-CSRF-Token');const d=await api('/api/projects');for(const p of d.projects){const option=document.createElement('option');option.value=p.slug;option.textContent=p.name;q('project').append(option);}const entry=new URLSearchParams(location.search).get('entry');const select=q('project');if(Array.from(select.options).some(option=>option.value===entry))select.value=entry;await load();})().catch(e=>q('status').textContent=e.message);`;
