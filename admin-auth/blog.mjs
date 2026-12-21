import sources from './blog-source.mjs';
import { escapeHtml } from './projects.mjs';
export const blogSlugs=Object.keys(sources).sort();
export const originalBlog=slug=>Object.hasOwn(sources,slug)?sources[slug]:null;
// Deliberately constrained YAML subset matching the current Astro collection.
// Reject ambiguous YAML, aliases, duplicate keys and unsupported syntax instead of silently guessing.
function scalar(raw){
 const s=raw.trim();
 if(s.startsWith('"')){const v=JSON.parse(s);if(typeof v!=='string')throw Error('Expected string');return v;}
 if(s.startsWith("'")){if(!/^'(?:[^']|'')*'$/.test(s))throw Error('Invalid quoted value');return s.slice(1,-1).replaceAll("''","'");}
 if(!s||/^[&*!>|{[@\x60]/.test(s)||/:\s|\s#/.test(s)||/^(?:null|true|false|~|[-+]?\d+(?:\.\d+)?)$/i.test(s))throw Error('Quote ambiguous value');
 return s;
}
function tags(raw){
 if(!raw.startsWith('[')||!raw.endsWith(']'))throw Error('Tags must use a flow list');
 const items=raw.slice(1,-1).split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);
 if(items.length>30)throw Error('Too many tags');
 return items.map(scalar);
}
export function validateMarkdown(value){
 if(typeof value!=='string'||value.length>50000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))throw Error('Invalid Markdown');
 const normalized=value.replaceAll('\r\n','\n');
 const m=/^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(normalized);
 if(!m||!m[2].trim())throw Error('Frontmatter and article body required');
 const data=Object.create(null);let project=false;
 for(const line of m[1].split('\n')){
  if(!line.trim())continue;
  const nested=/^  (label|path):\s*(.+)$/.exec(line);
  if(nested&&project){if(Object.hasOwn(data.project,nested[1]))throw Error('Duplicate project field');data.project[nested[1]]=scalar(nested[2]);continue;}
  project=false;
  const pair=/^([a-zA-Z]+):[ \t]*(.*)$/.exec(line);
  if(!pair||!['title','description','date','category','tags','project'].includes(pair[1])||Object.hasOwn(data,pair[1]))throw Error('Unknown, duplicate or malformed frontmatter');
  const [,key,raw]=pair;
  if(key==='project'){if(raw.trim())throw Error('Project must be a mapping');data.project=Object.create(null);project=true;}
  else if(key==='tags')data.tags=tags(raw.trim());
  else data[key]=scalar(raw);
 }
 for(const key of ['title','description','category'])if(typeof data[key]!=='string'||!data[key].trim()||data[key].length>1000)throw Error('Invalid '+key);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(data.date||'')||!Number.isFinite(Date.parse(data.date))||new Date(data.date).toISOString().slice(0,10)!==data.date)throw Error('Invalid date');
 if(!Array.isArray(data.tags)||!data.tags.length||data.tags.some(t=>!t.trim()||t.length>100))throw Error('Invalid tags');
 if(data.project&&(!data.project.label?.trim()||!(/^[a-z0-9/-]+\/(#[a-z0-9-]+)?$/).test(data.project.path||'')||data.project.path.startsWith('/')||data.project.path.includes('//')))throw Error('Invalid project link');
 return {frontmatter:data,body:m[2],markdown:normalized};
}
// No raw HTML or active Markdown links/images in the preview; all input is escaped.
export function blogPreview(parsed){
 return '<article><h1>'+escapeHtml(parsed.frontmatter.title)+'</h1><p>'+escapeHtml(parsed.frontmatter.description)+'</p>'+parsed.body.split(/\n{2,}/).map(block=>{
 const h=/^(#{1,6}) (.+)$/.exec(block.trim());
 if(h){const level=Math.min(6,h[1].length+1);return '<h'+level+'>'+escapeHtml(h[2])+'</h'+level+'>';}
 return '<pre>'+escapeHtml(block)+'</pre>';
 }).join('')+'</article>';
}
export function blogPage(){
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Blog drafts</title><style>body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;max-width:900px;margin:auto;padding:1rem}label,textarea,select,button{display:block;margin:.7rem 0}textarea{width:95%;height:26rem}iframe{width:100%;min-height:300px;background:white}a{color:#91baff}</style><main><a href="/admin">Overview</a><h1>Blog drafts</h1><p>Local Markdown drafts only. Published articles are unchanged.</p><label for="article">Article</label><select id="article"></select><label for="markdown">Markdown and frontmatter</label><textarea id="markdown" spellcheck="false"></textarea><button id="preview">Validate and preview</button><button id="save">Save local draft</button><p role="status" id="status"></p><iframe id="result" title="Safe article preview" sandbox=""></iframe></main><script src="/admin/blog.js"></script></html>';
}
export const blogScript=`const q=id=>document.getElementById(id);let csrf='',revision=0,loaded='',generation=0;
async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});if(!r.ok)throw Error('Request failed: '+r.status+' '+(await r.text()).slice(0,180));return r.json();}
const path=slug=>'/api/blog/'+encodeURIComponent(slug);
function disable(v){q('preview').disabled=q('save').disabled=v;}
async function load(){const g=++generation,slug=q('article').value;loaded='';disable(true);q('result').srcdoc='';const d=await api(path(slug));if(g!==generation)return;revision=d.revision;q('markdown').value=d.markdown;loaded=slug;disable(false);q('status').textContent=revision?'Local draft loaded':'Original loaded';}
async function action(save){const slug=loaded,g=generation;if(!slug||slug!==q('article').value)return;disable(true);try{const d=await api(path(slug)+(save?'/draft':'/preview'),{markdown:q('markdown').value,revision});if(g!==generation)return;q('result').srcdoc='<style>body{font:16px/1.5 system-ui;padding:1rem}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>'+d.preview;if(save)revision=d.revision;q('status').textContent=save?'Saved locally, not published':'Valid preview, not saved';}catch(e){if(g===generation)q('status').textContent=e.message;}finally{if(g===generation)disable(false);}}
q('article').onchange=()=>load().catch(e=>q('status').textContent=e.message);q('preview').onclick=()=>action(false);q('save').onclick=()=>action(true);
(async()=>{disable(true);const s=await fetch('/auth/session');if(!s.ok)throw Error('Sign in required');csrf=s.headers.get('X-CSRF-Token');const d=await api('/api/blog');for(const slug of d.slugs){const o=document.createElement('option');o.value=o.textContent=slug;q('article').append(o);}const entry=new URLSearchParams(location.search).get('entry');const select=q('article');if(Array.from(select.options).some(option=>option.value===entry))select.value=entry;await load();})().catch(e=>q('status').textContent=e.message);
`;
