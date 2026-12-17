import { professionalIdentity } from '../src/data/profile.ts';
import { escapeHtml } from './projects.mjs';
export const originalContact=[
 {id:'email',value:professionalIdentity.email,visible:true},
 {id:'location',value:professionalIdentity.location,visible:true},
 {id:'whatsapp',value:`https://wa.me/${professionalIdentity.phone.slice(1)}`,visible:true},
 {id:'github',value:professionalIdentity.github,visible:true},
 {id:'linkedin',value:professionalIdentity.linkedin,visible:true},
 {id:'wechat',value:professionalIdentity.wechat,visible:true},
 {id:'discord',value:professionalIdentity.discord,visible:true},
 ...[{"id":"x","value":"https://x.com/MUSTAFASHA5028","visible":true},{"id":"instagram","value":"https://www.instagram.com/shahg0411/","visible":true},{"id":"facebook","value":"https://www.facebook.com/profile.php?id=100084870532232","visible":true},{"id":"tiktok","value":"https://www.tiktok.com/@mustafashah0411","visible":true}]
];
const hosts={wechat:['u.wechat.com'],discord:['discord.com'],whatsapp:['wa.me'],github:['github.com'],linkedin:['www.linkedin.com','linkedin.com'],x:['x.com','twitter.com','www.twitter.com'],instagram:['www.instagram.com','instagram.com'],facebook:['www.facebook.com','facebook.com'],tiktok:['www.tiktok.com','tiktok.com']};
const ids=new Set(originalContact.map(e=>e.id));
function valueFor(id,v){
 if(typeof v!=='string'||!v.trim()||v.length>2048||/[\u0000-\u001f\u007f<>]/.test(v))throw Error('Invalid contact value');
 v=v.trim();
 if(id==='email'){
  if(v.length>254||! /^[a-zA-Z0-9.!#$%&'*+/=?^_{}|~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(v)||v.includes('..'))throw Error('Invalid email');
  return v;
 }
 if(id==='location'){if(v.length>120||/[0-9]/.test(v))throw Error('Use a general region, not a street address');return v;}
 if(/\s|\\/.test(v))throw Error('Invalid URL');
 let u;try{u=new URL(v);}catch{throw Error('Invalid URL');}
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!hosts[id]?.includes(u.hostname))throw Error('Use the approved HTTPS platform domain');
 if(id==='whatsapp'){if(!/^\/[1-9]\d{7,14}$/.test(u.pathname)||u.search)throw Error('Use a WhatsApp international number URL');}
 else if(id==='wechat'){if(!/^\/[A-Za-z0-9_-]{10,128}$/.test(u.pathname)||!/^\?s=\d{1,3}$/.test(u.search))throw Error('Use a WeChat profile sharing URL');}
 else if(id==='discord'){if(!/^\/users\/\d{17,20}$/.test(u.pathname)||u.search)throw Error('Use a Discord user profile URL');}
 else if(id==='facebook'&&u.pathname==='/profile.php'){if(!/^\?id=\d{5,25}$/.test(u.search))throw Error('Invalid Facebook profile');}
 else {
  if(u.search)throw Error('Remove tracking and query parameters');
  const patterns={github:/^\/[a-zA-Z0-9-]+\/?$/,linkedin:/^\/in\/[a-zA-Z0-9-]+\/?$/,x:/^\/[a-zA-Z0-9_]{1,15}\/?$/,instagram:/^\/[a-zA-Z0-9_.]+\/?$/,facebook:/^\/[a-zA-Z0-9.]+\/?$/,tiktok:/^\/@[a-zA-Z0-9_.]+\/?$/};
  if(!patterns[id]?.test(u.pathname))throw Error('Use a direct profile URL');
 }
 return u.href;
}
export function validateContact(input){
 if(!Array.isArray(input)||input.length!==ids.size)throw Error('Preserve all contact channels');
 const seen=new Set();
 return input.map(e=>{
  if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==3||!['id','value','visible'].every(k=>Object.hasOwn(e,k))||!ids.has(e.id)||seen.has(e.id)||typeof e.visible!=='boolean')throw Error('Invalid contact record');
  seen.add(e.id);
  return {id:e.id,value:valueFor(e.id,e.value),visible:e.visible};
 });
}
// Expand only legacy stored drafts, preserving all existing values and visibility.
export function restoreContactDraft(records){
 if(Array.isArray(records)&&records.length===ids.size-2&&!records.some(e=>e?.id==='wechat'||e?.id==='discord')){
  return validateContact([...records,...originalContact.filter(e=>e.id==='wechat'||e.id==='discord').map(e=>({...e}))]);
 }
 return validateContact(records);
}
export function contactPreview(records){
 const visible=records.filter(e=>e.visible);
 return '<article><h1>Proposed public contact exposure</h1><p>Preview only. Current website, CV, metadata and existing repository history are unchanged.</p>'+ (visible.length?'<ul>'+visible.map(e=>'<li><strong>'+escapeHtml(e.id)+'</strong>: '+escapeHtml(e.value)+'</li>').join('')+'</ul>':'<p>No channels selected for public display.</p>')+'<p>Hidden channels: '+records.filter(e=>!e.visible).map(e=>escapeHtml(e.id)).join(', ')+'</p></article>';
}
export function contactPage(){
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Contact and social drafts</title><style>body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;max-width:900px;margin:auto;padding:1rem}label,textarea,button{display:block;margin:.7rem 0}textarea{width:95%;height:28rem}iframe{width:100%;min-height:400px;background:white}a{color:#91baff}</style><main><a href="/admin">Overview</a><h1>Contact and social drafts</h1><p>Edit channel values and set visible to false to exclude a channel from the proposed public preview. This is a local draft, not a privacy change to the live website. Never enter secrets or a private street address.</p><label for="contact">Contact channels JSON</label><textarea id="contact" spellcheck="false"></textarea><button id="preview">Validate and preview</button><button id="save">Save local draft</button><p role="status" id="status"></p><iframe id="result" title="Proposed public exposure" sandbox=""></iframe></main><script src="/admin/contact.js"></script></html>';
}
export const contactScript=`const q=id=>document.getElementById(id);let revision=0,csrf='';
function disable(v){q('preview').disabled=q('save').disabled=v;}
async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});if(!r.ok)throw Error('Request failed: '+r.status+' '+(await r.text()).slice(0,180));return r.json();}
async function action(save){disable(true);try{const d=await api('/api/contact/'+(save?'draft':'preview'),{contact:JSON.parse(q('contact').value),revision});q('result').srcdoc=d.preview;if(save)revision=d.revision;q('status').textContent=save?'Saved locally, not published':'Valid preview, not saved';}catch(e){q('status').textContent=e.message;}finally{disable(false);}}
q('preview').onclick=()=>action(false);q('save').onclick=()=>action(true);
(async()=>{disable(true);const s=await fetch('/auth/session');if(!s.ok)throw Error('Sign in required');csrf=s.headers.get('X-CSRF-Token');const d=await api('/api/contact');revision=d.revision;q('contact').value=JSON.stringify(d.contact,null,2);disable(false);})().catch(e=>q('status').textContent=e.message);
`;
