import { canonicalHome } from '../src/data/canonical.mjs';
import { siteMetadata } from '../src/data/site.ts';
import { blogSlugs } from './blog.mjs';
import { catalog } from './projects.mjs';
import { originalSeo, validateSeo } from './seo.mjs';
import { ownsMediaSql } from './media-library.mjs';

export const seoWorkspacePath=/^\/api\/seo-workspace(?:\/([a-z0-9-]{1,96})(?:\/(check))?)?$/;
const routeDefinitions=[
  ['home','Home and defaults',''],['about','About','about/'],['projects','Projects','projects/'],
  ['blog','Blog','blog/'],['contact','Contact','contact/'],['cv','CV','cv/'],['skills','Skills','skills/'],
  ['experience','Experience','experience/'],['certificates','Certificates','certificates/'],
  ...catalog.map(project=>['project-'+project.slug,project.name,'projects/'+project.slug+'/']),
  ...blogSlugs.map(slug=>['article-'+slug,slug.replaceAll('-',' '),'blog/'+slug+'/']),
];
export const seoPages=routeDefinitions.map(([id,label,path])=>({id,label,canonical:new URL(path,canonicalHome).href}));
const pages=new Map(seoPages.map(page=>[page.id,page]));
const allowedHost=new URL(canonicalHome);
const draftDefaults={title:'',description:'',socialTitle:'',socialDescription:'',socialImage:'',imageAlt:'',index:true,sitemap:true};
const limits={title:120,description:320,socialTitle:120,socialDescription:320,imageAlt:300};
const safeText=(value,limit)=>typeof value==='string'&&value.length<=limit&&!/[\x00-\x1f\x7f<>]/.test(value);
const asset=/^[a-f0-9]{64}$/;
const lookup=(sql,owner,id)=>sql('SELECT payload,revision,updated FROM seo_page_drafts WHERE subject=? AND page=?',owner,id).first();

export async function readSeoWorkspace(sql,owner,id){
  const page=pages.get(id);
  if(!page)return null;
  const row=await lookup(sql,owner,id);
  let base=draftDefaults;
  if(id==='home'){
    const legacy=await sql('SELECT payload FROM seo_drafts WHERE subject=?',owner).first();
    const {title,description}=legacy?validateSeo(JSON.parse(legacy.payload)):originalSeo;
    base={...draftDefaults,title,description,imageAlt:siteMetadata.socialImageAlt};
  }
  return {page,metadata:row?{...base,...JSON.parse(row.payload)}:base,revision:row?.revision??0,updated:row?.updated??null};
}

export async function writeSeoWorkspace({sql,owner,id,body,now}){
  const page=pages.get(id);
  const metadata=body?.metadata;
  if(!page||!Number.isSafeInteger(body?.revision)||body.revision<0||!metadata||Array.isArray(metadata)||typeof metadata!=='object'||
    Object.keys(metadata).some(key=>!Object.hasOwn(draftDefaults,key)))return {status:400,error:'Invalid metadata request.'};
  const normalized={...draftDefaults,...metadata};
  for(const [key,limit] of Object.entries(limits)){
    if(!safeText(normalized[key],limit))return {status:400,error:'Invalid '+key+' value.'};
    normalized[key]=normalized[key].trim();
  }
  if(!normalized.title||!normalized.description)return {status:400,error:'Title and description are required.'};
  if(typeof normalized.index!=='boolean'||typeof normalized.sitemap!=='boolean'||(!normalized.index&&normalized.sitemap))
    return {status:400,error:'Exclude a non-indexable page from the sitemap.'};
  if(typeof normalized.socialImage!=='string'||(normalized.socialImage&&(!asset.test(normalized.socialImage)||!normalized.imageAlt)))
    return {status:400,error:'Select a library image and add its alt text.'};
  const guard=normalized.socialImage?' AND '+ownsMediaSql:'';
  const guardArgs=guard?[JSON.stringify([normalized.socialImage]),owner]:[];
  const payload=JSON.stringify(normalized);
  const saved=body.revision===0?await sql(
    'INSERT INTO seo_page_drafts(subject,page,payload,revision,updated) SELECT ?,?,?,1,? WHERE 1'+guard+
    ' ON CONFLICT(subject,page) DO NOTHING RETURNING revision',owner,id,payload,now,...guardArgs,
  ).first():await sql(
    'UPDATE seo_page_drafts SET payload=?,revision=revision+1,updated=? WHERE subject=? AND page=? AND revision=?'+guard+
    ' RETURNING revision',payload,now,owner,id,body.revision,...guardArgs,
  ).first();
  if(!saved)return {status:409,error:'The page draft changed or the selected image is unavailable.'};
  const {results}=await sql(
    "SELECT page FROM seo_page_drafts WHERE subject=? AND page<>? AND lower(json_extract(payload,'$.title'))=lower(?) LIMIT 10",
    owner,id,normalized.title,
  ).all();
  return {status:200,data:{page,metadata:normalized,revision:saved.revision,updated:now,duplicates:results.map(row=>pages.get(row.page)?.label||row.page)}};
}

function attributes(tag){
  const values=Object.create(null);
  for(const match of tag.matchAll(/([a-z][a-z0-9:_-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)){
    values[match[1].toLowerCase()]=match[2]??match[3]??match[4]??'';
  }
  return values;
}
function decode(value){
  return value.replace(/&(amp|quot|apos|lt|gt|#39);/g,(_,name)=>({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>','#39':"'"})[name]);
}
async function htmlLimited(response){
  const reader=response.body?.getReader();
  if(!reader)return {html:'',truncated:false};
  const decoder=new TextDecoder();
  const limit=192*1024;
  let size=0,html='',truncated=false;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      if(size+value.length>limit){html+=decoder.decode(value.subarray(0,limit-size),{stream:true});truncated=true;await reader.cancel();break;}
      size+=value.length;html+=decoder.decode(value,{stream:true});
    }
  }finally{reader.releaseLock();}
  return {html:html+decoder.decode(),truncated};
}
function internalLinks(html,current){
  const candidates=new Set();
  for(const match of html.matchAll(/<a\b[^>]*>/gi)){
    const href=attributes(match[0]).href;
    if(!href||href.startsWith('#'))continue;
    try {
      const url=new URL(decode(href),current);
      if(url.origin!==allowedHost.origin||!url.pathname.startsWith(allowedHost.pathname)||url.username||url.password)continue;
      url.hash='';url.search='';
      if(url.href!==current)candidates.add(url.href);
      if(candidates.size===2)break;
    }catch{}
  }
  return [...candidates];
}
async function status(network,url){
  try {
    const response=await network(url,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(4000)});
    return {url,status:response.status};
  }catch{return {url,status:null};}
}
export async function checkSeoPage(network,id){
  const page=pages.get(id);
  if(!page)return null;
  let response;
  try { response=await network(page.canonical,{redirect:'manual',signal:AbortSignal.timeout(5000)}); }
  catch{return {state:'unavailable',page,responseStatus:null};}
  if(!response.ok)return {state:'unavailable',page,responseStatus:response.status};
  const {html,truncated}=await htmlLimited(response);
  const metadata=Array.from(html.matchAll(/<meta\b[^>]*>/gi),match=>attributes(match[0]));
  const title=decode(html.match(/<title\b[^>]*>([^<]*)<\/title>/i)?.[1]?.trim()??'');
  const getMeta=(key,value)=>decode(metadata.find(item=>item[key]?.toLowerCase()===value)?.content??'');
  const canonical=Array.from(html.matchAll(/<link\b[^>]*>/gi),match=>attributes(match[0])).find(item=>item.rel?.toLowerCase()==='canonical')?.href??'';
  const structures=Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)).filter(match=>attributes(match[1]).type==='application/ld+json');
  const validJsonLd=structures.filter(match=>{
    try{const value=JSON.parse(match[2]);return Boolean(value?.['@context']&&(value['@type']||Array.isArray(value['@graph'])));}
    catch{return false;}
  }).length;
  const images=Array.from(html.matchAll(/<img\b[^>]*>/gi),match=>attributes(match[0]));
  const [robots,sitemap,...links]=await Promise.all([
    status(network,new URL('robots.txt',canonicalHome).href),status(network,new URL('sitemap-index.xml',canonicalHome).href),
    ...internalLinks(html,page.canonical).map(url=>status(network,url)),
  ]);
  return {state:truncated?'partial':'available',page,responseStatus:response.status,title,description:getMeta('name','description'),
    canonical:decode(canonical),canonicalMatches:decode(canonical)===page.canonical,
    socialTitle:getMeta('property','og:title'),socialDescription:getMeta('property','og:description'),
    socialImage:getMeta('property','og:image'),missingAlt:images.filter(image=>!Object.hasOwn(image,'alt')).length,
    jsonLd:{found:structures.length,parsed:validJsonLd},robots,sitemap,links,checkedAt:new Date().toISOString()};
}
