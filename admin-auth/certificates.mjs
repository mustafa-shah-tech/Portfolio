import { certificates } from '../src/data/certificates.ts';
import { escapeHtml } from './projects.mjs';
export const approvedCertificates=certificates;
export const originalCertificates=[];
const fields=['title','issuer','issued','verificationUrl','evidenceNote','approved'];
function text(v,max){if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u001f\u007f<>]/.test(v))throw Error('Invalid certificate text');return v.trim();}
export function validateCertificates(input,today=new Date().toISOString().slice(0,10)){
 if(!Array.isArray(input)||input.length>50)throw Error('Invalid certificate list');
 const seen=new Set();
 return input.map(e=>{
  if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==fields.length||!fields.every(k=>Object.hasOwn(e,k)))throw Error('Invalid certificate fields');
  const title=text(e.title,200),issuer=text(e.issuer,200),evidenceNote=text(e.evidenceNote,2000);
  if(e.approved!==true)throw Error('Explicit owner approval required');
  if(e.issued!==null&&(typeof e.issued!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(e.issued)||!Number.isFinite(Date.parse(e.issued))||new Date(e.issued).toISOString().slice(0,10)!==e.issued||e.issued<'1900-01-01'||e.issued>today))throw Error('Invalid issue date');
  if(typeof e.verificationUrl!=='string'||e.verificationUrl.length>2048||/[\s\\\u0000-\u001f\u007f]/.test(e.verificationUrl))throw Error('Issuer evidence URL required');
  let u;try{u=new URL(e.verificationUrl);}catch{throw Error('Invalid evidence URL');}
  if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.')||u.hostname.endsWith('.')||/^(?:\d+\.)+\d+$/.test(u.hostname)||u.hostname.endsWith('.local')||u.hostname.endsWith('.localhost')||u.hostname.endsWith('.internal')||u.hostname.endsWith('.test')||u.hostname.endsWith('.invalid')||u.hostname.endsWith('.onion')||u.hostname.includes(':'))throw Error('Use a public HTTPS issuer verification URL');
  const key=JSON.stringify([title.toLowerCase(),issuer.toLowerCase(),e.issued]);
  if(seen.has(key))throw Error('Duplicate certificate');seen.add(key);
  return {title,issuer,issued:e.issued,verificationUrl:u.href,evidenceNote,approved:true};
 });
}
export function certificatesPreview(records){
 return '<article><h1>Certificate proposals</h1><p>Owner-approved drafts only. Issuer evidence has not been independently verified. Nothing is published.</p>'+ (records.length?records.map(e=>'<section><h2>'+escapeHtml(e.title)+'</h2><p>Issuer: '+escapeHtml(e.issuer)+'</p><p>Issued: '+escapeHtml(e.issued??'Not recorded')+'</p><p>Evidence URL: '+escapeHtml(e.verificationUrl)+'</p><p>'+escapeHtml(e.evidenceNote)+'</p></section>').join(''):'<p>No certificate proposals.</p>')+'</article>';
}
export function certificatesPage(){
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Certificate drafts</title><style>body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;max-width:900px;margin:auto;padding:1rem}label,textarea,button{display:block;margin:.7rem 0}textarea{width:95%;height:25rem}iframe{width:100%;min-height:400px;background:white}a{color:#91baff}</style><main><a href="/admin">Overview</a><h1>Certificate drafts</h1><p>Enter only real credentials. Each proposal requires title, issuer, issued (YYYY-MM-DD or null), verificationUrl (issuer HTTPS evidence), evidenceNote and approved (true only after checking the evidence and approving public display). Do not include private identifiers. No publication.</p><p id="approved-count"></p><label for="certificates">Certificate proposals JSON</label><textarea id="certificates" spellcheck="false"></textarea><button id="preview">Validate and preview</button><button id="save">Save local draft</button><p role="status" id="status"></p><iframe id="result" title="Certificate preview" sandbox=""></iframe></main><script src="/admin/certificates.js"></script></html>';
}
export const certificatesScript=`const q=id=>document.getElementById(id);let revision=0,csrf='';
function disable(v){q('preview').disabled=q('save').disabled=v;}
async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});if(!r.ok)throw Error('Request failed: '+r.status+' '+(await r.text()).slice(0,180));return r.json();}
async function action(save){disable(true);try{const d=await api('/api/certificates/'+(save?'draft':'preview'),{certificates:JSON.parse(q('certificates').value),revision});q('result').srcdoc=d.preview;if(save)revision=d.revision;q('status').textContent=save?'Saved locally, not published':'Valid preview, not saved';}catch(e){q('status').textContent=e.message;}finally{disable(false);}}
q('preview').onclick=()=>action(false);q('save').onclick=()=>action(true);
(async()=>{disable(true);const s=await fetch('/auth/session');if(!s.ok)throw Error('Sign in required');csrf=s.headers.get('X-CSRF-Token');const d=await api('/api/certificates');revision=d.revision;q('approved-count').textContent='Existing published certificates: '+d.approvedCount;q('certificates').value=JSON.stringify(d.certificates,null,2);disable(false);})().catch(e=>q('status').textContent=e.message);
`;
