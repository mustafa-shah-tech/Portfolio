import { skillGroups, coreSkills } from '../src/data/skills.ts';
import { catalog, escapeHtml } from './projects.mjs';
export const originalSkills={groups:skillGroups,core:coreSkills};
export const projectRefs=catalog.map(p=>({slug:p.slug,name:p.name}));
const refs=new Set(projectRefs.map(p=>p.slug));
const categories=new Map(skillGroups.map(g=>[g.id,g]));
const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
function keys(v,required,optional=[]){return record(v)&&required.every(k=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>required.includes(k)||optional.includes(k));}
function text(v,max){if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u001f\u007f<>]/.test(v))throw Error('Invalid skill text');return v.trim();}
export function validateSkills(v){
 if(!keys(v,['groups','core'])||!Array.isArray(v.groups)||v.groups.length!==categories.size||!Array.isArray(v.core)||v.core.length>40)throw Error('Invalid skills structure');
 const seen=new Set(),names=new Set();
 const groups=v.groups.map(g=>{
  if(!keys(g,['id','title','icon','entries'])||!categories.has(g.id)||seen.has(g.id)||g.icon!==categories.get(g.id).icon||!Array.isArray(g.entries)||g.entries.length<1||g.entries.length>40)throw Error('Invalid or duplicate category');
  seen.add(g.id);
  const entries=g.entries.map(e=>{
   if(!keys(e,['name','use','projects'],['terms'])||!Array.isArray(e.projects)||e.projects.length<1||e.projects.length>16||new Set(e.projects).size!==e.projects.length||e.projects.some(p=>!refs.has(p)))throw Error('Invalid skill or project reference');
   const name=text(e.name,100), normalized=name.toLowerCase();
   if(names.has(normalized))throw Error('Duplicate skill');names.add(normalized);
   return {name,use:text(e.use,1000),projects:[...e.projects],...(Object.hasOwn(e,'terms')?{terms:text(e.terms,300)}:{})};
  });
  return {id:g.id,title:text(g.title,100),icon:g.icon,entries};
 });
 // Core skills are an independent existing vocabulary, including broader aliases such as Firebase.
 const core=v.core.map(n=>text(n,100));
 if(new Set(core.map(n=>n.toLowerCase())).size!==core.length)throw Error('Duplicate core skill');
 const allowed=new Set([...names,...coreSkills.map(n=>n.toLowerCase())]);
 if(core.some(n=>!allowed.has(n.toLowerCase())))throw Error('Unknown core skill');
 return {groups,core};
}
export function skillsPreview(v){
 return '<article><h1>Skills draft</h1><p>Core: '+v.core.map(escapeHtml).join(', ')+'</p>'+v.groups.map(g=>'<section><h2>'+escapeHtml(g.title)+'</h2><ul>'+g.entries.map(e=>'<li><strong>'+escapeHtml(e.name)+'</strong> — '+escapeHtml(e.use)+'<p>Projects: '+e.projects.map(escapeHtml).join(', ')+'</p></li>').join('')+'</ul></section>').join('')+'</article>';
}
export function skillsPage(){
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Skills drafts</title><style>body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;max-width:900px;margin:auto;padding:1rem}label,textarea,button{display:block;margin:.7rem 0}textarea{width:95%;height:30rem}iframe{width:100%;min-height:400px;background:white}a{color:#91baff}</style><main><a href="/admin">Overview</a><h1>Skills drafts</h1><p>Edit skill groups and core skills as JSON. Category IDs and icons are fixed. Project references must use existing slugs.</p><p id="refs"></p><label for="skills">Skills JSON</label><textarea id="skills" spellcheck="false"></textarea><button id="preview">Validate and preview</button><button id="save">Save local draft</button><p role="status" id="status"></p><iframe id="result" title="Skills preview" sandbox=""></iframe></main><script src="/admin/skills.js"></script></html>';
}
export const skillsScript=`const q=id=>document.getElementById(id);let revision=0,csrf='';
function disable(v){q('preview').disabled=q('save').disabled=v;}
async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});if(!r.ok)throw Error('Request failed: '+r.status+' '+(await r.text()).slice(0,180));return r.json();}
async function action(save){disable(true);try{const d=await api('/api/skills/'+(save?'draft':'preview'),{skills:JSON.parse(q('skills').value),revision});q('result').srcdoc=d.preview;if(save)revision=d.revision;q('status').textContent=save?'Saved locally, not published':'Valid preview, not saved';}catch(e){q('status').textContent=e.message;}finally{disable(false);}}
q('preview').onclick=()=>action(false);q('save').onclick=()=>action(true);
(async()=>{disable(true);const s=await fetch('/auth/session');if(!s.ok)throw Error('Sign in required');csrf=s.headers.get('X-CSRF-Token');const d=await api('/api/skills');revision=d.revision;q('skills').value=JSON.stringify(d.skills,null,2);q('refs').textContent='Valid project slugs: '+d.projectRefs.map(p=>p.slug).join(', ');disable(false);})().catch(e=>q('status').textContent=e.message);
`;
