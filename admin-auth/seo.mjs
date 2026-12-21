import { canonicalHome } from '../src/data/canonical.mjs';
import { siteMetadata } from '../src/data/site.ts';
import { escapeHtml } from './projects.mjs';
export const originalSeo={title:siteMetadata.title,description:siteMetadata.description,canonical:canonicalHome};
export function validateSeo(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==3||!Object.hasOwn(v,'title')||!Object.hasOwn(v,'description')||v.canonical!==canonicalHome)throw Error('Canonical and identity configuration are protected');
 const out={canonical:canonicalHome};
 for(const [k,max] of [['title',120],['description',320]]){
  if(typeof v[k]!=='string'||!v[k].trim()||v[k].length>max||/[\u0000-\u001f\u007f<>]/.test(v[k]))throw Error('Invalid metadata');
  out[k]=v[k].trim();
 }
 return out;
}
export function seoGraph(v){
 const d=validateSeo(v);
 return {'@context':'https://schema.org','@type':'WebPage','@id':canonicalHome+'#webpage',url:canonicalHome,name:d.title,description:d.description,inLanguage:'en',isPartOf:{'@id':canonicalHome+'#website'},author:{'@id':canonicalHome+'#person'}};
}
export function seoPreview(v){return '<article><h1>Proposed homepage metadata</h1><h2>'+escapeHtml(v.title)+'</h2><p>'+escapeHtml(v.canonical)+'</p><p>'+escapeHtml(v.description)+'</p><h2>Derived JSON-LD (page node)</h2><pre>'+escapeHtml(JSON.stringify(seoGraph(v),null,2))+'</pre><p>Local preview only. No ranking prediction or publication.</p></article>';}
export const seoScript=`const q=id=>document.getElementById(id);let revision=0,csrf='';
function disable(v){q('preview').disabled=q('save').disabled=v;}
async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});if(!r.ok)throw Error('Request failed: '+r.status+' '+(await r.text()).slice(0,180));return r.json();}
async function action(save){disable(true);try{const d=await api('/api/seo/'+(save?'draft':'preview'),{seo:JSON.parse(q('seo').value),revision});q('result').srcdoc=d.preview;if(save)revision=d.revision;q('status').textContent=save?'Saved locally, not published':'Valid preview, not saved';}catch(e){q('status').textContent=e.message;}finally{disable(false);}}
q('preview').onclick=()=>action(false);q('save').onclick=()=>action(true);
(async()=>{disable(true);const s=await fetch('/auth/session');if(!s.ok)throw Error('Sign in required');csrf=s.headers.get('X-CSRF-Token');const d=await api('/api/seo');revision=d.revision;q('seo').value=JSON.stringify(d.seo,null,2);disable(false);})().catch(e=>q('status').textContent=e.message);
`;
