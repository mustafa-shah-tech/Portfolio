import { education, experience, resume } from '../src/data/profile.ts';
import { siteMetadata } from '../src/data/site.ts';
import { certificates } from '../src/data/certificates.ts';
import { escapeHtml, findProject } from './projects.mjs';
export const originalCv={summary:resume.summary,developmentNote:resume.developmentNote};
const cvSections=['experience','projects','skills','education','certificates'];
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
export function validateCvWorkspace(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!['summary','developmentNote','sections'].includes(key)))throw Error('Invalid CV draft fields');
 const {summary,developmentNote,sections}=value;
 const narrative=validateCv({summary,developmentNote});
 if(sections===undefined)return narrative;
 if(!Array.isArray(sections)||!sections.length||sections.length>cvSections.length||new Set(sections).size!==sections.length||
  !sections.every(key=>cvSections.includes(key)))throw Error('Select at least one approved CV section once');
 return {...narrative,sections:cvSections.filter(key=>sections.includes(key))};
}
const pair=(label,detail)=>'<li><strong>'+escapeHtml(label)+'</strong> · '+escapeHtml(detail)+'</li>';
const section=(title,body)=>'<section><h2>'+escapeHtml(title)+'</h2>'+body+'</section>';
const list=items=>'<ul>'+items.join('')+'</ul>';
const experienceItems=Object.values(experience).map(item=>pair(item.title,item.duration));
const projects=Array.from(new Set([...resume.projectSlugs,...resume.extendedProjectSlugs])).map(findProject).filter(Boolean);

export function cvPreview(v,contact=[]){
 const includes=key=>!v.sections||v.sections.includes(key);
 const details=contact.filter(item=>item.visible).map(item=>{
  if(item.id==='location')return '<li>'+escapeHtml(item.value)+'</li>';
  const url=item.id==='email'?'mailto:'+item.value:item.value;
  return '<li><a href="'+escapeHtml(url)+'">'+escapeHtml(item.id==='email'?item.value:item.id)+'</a></li>';
 });
 return '<article><header><h1>'+escapeHtml(siteMetadata.name)+'</h1><p>'+escapeHtml(siteMetadata.jobTitle)+'</p></header>'+
  (details.length?section('Contact and links',list(details)):'')+
  section('Professional summary','<p>'+escapeHtml(v.summary)+'</p>')+
  (includes('experience')?section('Experience','<p>'+escapeHtml(v.developmentNote)+'</p>'+list(experienceItems)):'')+
  (includes('skills')?section('Technical skills',list(resume.skills.map(item=>pair(item.title,item.technologies.join(', '))))):'')+
  (includes('projects')?section('Projects',list(projects.map(item=>pair(item.name,item.description)))):'')+
  (includes('education')?section('Education',list(education.map(item=>pair(item.title,item.status)))):'')+
  (includes('certificates')&&certificates.length?section('Certificates',list(certificates.map(item=>pair(item.title,item.issuer)))):'')+'</article>';
}

export function cvPrintPage(cv,contact){
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Print CV</title>'+
  '<style>body{margin:0;padding:1.5rem;font:16px/1.5 system-ui}main{max-width:48rem;margin:auto}h1,h2{line-height:1.2}section{margin-block:1.2rem}li{margin-block:.25rem}.cv-print-actions{display:flex;gap:1rem;align-items:center;flex-wrap:wrap;margin-bottom:1.5rem}'+
  '@media print{html body{background:white;color:black;font-size:10pt;padding:0}html body section{background:white;border:0}html body a{color:black}h2{break-after:avoid}li{break-inside:avoid}.cv-print-actions{display:none}}@page{margin:0.55in}</style>'+
  '<main><div class="cv-print-actions"><a href="/admin/cv">Back to CV drafts</a><button type="button" id="print-cv">Print or save PDF</button></div>'+
  cvPreview(cv,contact)+'</main><script src="/admin/cv-print.js" defer></script></html>';
}

export const cvPrintScript="document.getElementById('print-cv').addEventListener('click',()=>window.print());";
export const cvScript=`const q=id=>document.getElementById(id);let revision=0,csrf='';
function disable(v){q('preview').disabled=q('save').disabled=v;}
async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});if(!r.ok)throw Error('Request failed: '+r.status+' '+(await r.text()).slice(0,180));return r.json();}
async function action(save){disable(true);try{const d=await api('/api/cv/'+(save?'draft':'preview'),{cv:JSON.parse(q('cv').value),revision});q('result').srcdoc=d.preview;if(save)revision=d.revision;q('status').textContent=save?'Saved locally, not published':'Valid preview, not saved';}catch(e){q('status').textContent=e.message;}finally{disable(false);}}
q('preview').onclick=()=>action(false);q('save').onclick=()=>action(true);
(async()=>{disable(true);const s=await fetch('/auth/session');if(!s.ok)throw Error('Sign in required');csrf=s.headers.get('X-CSRF-Token');const d=await api('/api/cv');revision=d.revision;q('cv').value=JSON.stringify(d.cv,null,2);disable(false);})().catch(e=>q('status').textContent=e.message);
`;
