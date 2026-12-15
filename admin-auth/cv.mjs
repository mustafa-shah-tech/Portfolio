import { resume } from '../src/data/profile.ts';
import { escapeHtml } from './projects.mjs';
export const originalCv={summary:resume.summary,developmentNote:resume.developmentNote};
export function validateCv(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==2||!Object.hasOwn(v,'summary')||!Object.hasOwn(v,'developmentNote'))throw Error('Only CV narrative fields are editable');
 const out={};
 for(const k of ['summary','developmentNote']){
  const t=v[k];
  if(typeof t!=='string'||!t.trim()||t.length>600||/[\u0000-\u001f\u007f<>]/.test(t))throw Error('Invalid CV narrative');
  out[k]=t.trim();
 }
 return out;
}
export function cvPreview(v){return '<article><h1>CV narrative draft</h1><p>Professional summary</p><p>'+escapeHtml(v.summary)+'</p><p>Development experience</p><p>'+escapeHtml(v.developmentNote)+'</p><p>Generate PDFs locally to verify actual pagination and links. Approved identity, education, experience and project records remain unchanged.</p></article>';}
export function cvPage(){return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>CV drafts</title><style>body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;max-width:900px;margin:auto;padding:1rem}label,textarea,button{display:block;margin:.7rem 0}textarea{width:95%;height:20rem}iframe{width:100%;min-height:300px;background:white}a{color:#91baff}</style><main><a href="/admin">Overview</a><h1>CV drafts</h1><p>Edit narrative JSON only. Save locally, then export the current saved draft and run the documented Python command to generate verified PDFs outside the repository.</p><label for="cv">CV narrative JSON</label><textarea id="cv"></textarea><button id="preview">Validate and preview text</button><button id="save">Save local draft</button><p><a href="/api/cv/export" download="cv-draft.json">Download saved draft JSON</a></p><p role="status" id="status"></p><iframe id="result" sandbox="" title="CV text preview"></iframe></main><script src="/admin/cv.js"></script></html>';}
export const cvScript=`const q=id=>document.getElementById(id);let revision=0,csrf='';
function disable(v){q('preview').disabled=q('save').disabled=v;}
async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});if(!r.ok)throw Error('Request failed: '+r.status+' '+(await r.text()).slice(0,180));return r.json();}
async function action(save){disable(true);try{const d=await api('/api/cv/'+(save?'draft':'preview'),{cv:JSON.parse(q('cv').value),revision});q('result').srcdoc=d.preview;if(save)revision=d.revision;q('status').textContent=save?'Saved locally, not published':'Valid preview, not saved';}catch(e){q('status').textContent=e.message;}finally{disable(false);}}
q('preview').onclick=()=>action(false);q('save').onclick=()=>action(true);
(async()=>{disable(true);const s=await fetch('/auth/session');if(!s.ok)throw Error('Sign in required');csrf=s.headers.get('X-CSRF-Token');const d=await api('/api/cv');revision=d.revision;q('cv').value=JSON.stringify(d.cv,null,2);disable(false);})().catch(e=>q('status').textContent=e.message);
`;
