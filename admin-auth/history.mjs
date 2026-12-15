import { education, experience } from '../src/data/profile.ts';
import { escapeHtml } from './projects.mjs';
export const approvedHistory={education,experience};
export const originalHistory=[
 ...education.map((e,i)=>({id:'education-'+i,title:e.title,status:e.status,start:null,end:null,note:'',confirmed:false})),
 ...Object.entries(experience).map(([id,e])=>({id,title:e.title,status:e.duration,start:null,end:null,note:'',confirmed:false}))
];
const known=new Map(originalHistory.map(e=>[e.id,e]));
function date(v,today){
 if(v===null)return null;
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v||v<'1900-01-01'||v>today)throw Error('Invalid or future date');
 return v;
}
export function validateHistory(input,today=new Date().toISOString().slice(0,10)){
 if(!Array.isArray(input)||input.length!==known.size)throw Error('Preserve all approved records');
 const seen=new Set();
 return input.map(e=>{
  if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==7||!['id','title','status','start','end','note','confirmed'].every(k=>Object.hasOwn(e,k)))throw Error('Invalid record');
  const base=known.get(e.id);
  if(!base||seen.has(e.id)||e.title!==base.title||e.status!==base.status)throw Error('Approved facts are immutable');
  seen.add(e.id);
  const start=date(e.start,today),end=date(e.end,today);
  if(end!==null&&(start===null||end<start))throw Error('End date requires an earlier or equal start date');
  if(typeof e.note!=='string'||e.note.length>2000||/[\u0000-\u001f\u007f<>]/.test(e.note)||typeof e.confirmed!=='boolean')throw Error('Invalid note or confirmation');
  if((start!==null||end!==null||e.note.trim())&&!e.confirmed)throw Error('Confirm proposed factual details before saving');
  return {id:e.id,title:base.title,status:base.status,start,end,note:e.note.trim(),confirmed:e.confirmed};
 });
}
export function historyPreview(records){
 return '<article><h1>Education and experience draft</h1><p>Approved records are unchanged. Added details are owner-confirmed proposals, not independently verified.</p>'+records.map(e=>'<section><h2>'+escapeHtml(e.title)+'</h2><p>'+escapeHtml(e.status)+'</p><p>Start: '+escapeHtml(e.start??'Not recorded')+'; End: '+escapeHtml(e.end??'Not recorded')+'</p><p>'+escapeHtml(e.note)+'</p></section>').join('')+'</article>';
}
export function historyPage(){
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Education and experience drafts</title><style>body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;max-width:900px;margin:auto;padding:1rem}label,textarea,button{display:block;margin:.7rem 0}textarea{width:95%;height:28rem}iframe{width:100%;min-height:400px;background:white}a{color:#91baff}</style><main><a href="/admin">Overview</a><h1>Education and experience drafts</h1><p>Keep approved titles and statuses unchanged. Add known dates (YYYY-MM-DD) or leave null. Set confirmed to true only for details you have checked. No publication.</p><label for="history">Records JSON</label><textarea id="history" spellcheck="false"></textarea><button id="preview">Validate and preview</button><button id="save">Save local draft</button><p role="status" id="status"></p><iframe id="result" title="History preview" sandbox=""></iframe></main><script src="/admin/history.js"></script></html>';
}
export const historyScript=`const q=id=>document.getElementById(id);let revision=0,csrf='';
function disable(v){q('preview').disabled=q('save').disabled=v;}
async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});if(!r.ok)throw Error('Request failed: '+r.status+' '+(await r.text()).slice(0,180));return r.json();}
async function action(save){disable(true);try{const d=await api('/api/history/'+(save?'draft':'preview'),{history:JSON.parse(q('history').value),revision});q('result').srcdoc=d.preview;if(save)revision=d.revision;q('status').textContent=save?'Saved locally, not published':'Valid preview, not saved';}catch(e){q('status').textContent=e.message;}finally{disable(false);}}
q('preview').onclick=()=>action(false);q('save').onclick=()=>action(true);
(async()=>{disable(true);const s=await fetch('/auth/session');if(!s.ok)throw Error('Sign in required');csrf=s.headers.get('X-CSRF-Token');const d=await api('/api/history');revision=d.revision;q('history').value=JSON.stringify(d.history,null,2);disable(false);})().catch(e=>q('status').textContent=e.message);
`;
