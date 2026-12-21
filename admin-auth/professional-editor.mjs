import { escapeHtml } from './projects.mjs';

const modules={
  profile:{title:'Profile',summary:'Edit your biography and professional summary.',preview:'Profile preview'},
  skills:{title:'Skills',summary:'Manage skill groups and their project associations.',preview:'Skills preview'},
  history:{title:'Experience and education',summary:'Add dates and notes to your approved records.',preview:'Experience and education preview'},
  certificates:{title:'Certificates',summary:'Keep issuer evidence with each private certificate proposal.',preview:'Certificates preview'},
  cv:{title:'CV and résumé',summary:'Choose the sections and narrative for the reviewed website CV and PDF releases.',preview:'CV preview'},
  contact:{title:'Contact and social links',summary:'Edit and reorder public contact channels. Use visibility controls to preview what would be shown.',preview:'Proposed public contact details'},
};

export function professionalPage(module) {
  const {title,summary,preview}=modules[module];
  const actions=module==='cv'?'<div class="professional-actions"><a class="admin-button" href="/api/cv/print">Print saved CV</a>'+
    '<a class="admin-button" href="/api/cv/export" download="cv-draft.json">Download draft data</a></div>':'';
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+
    escapeHtml(title)+'</title><style>'+css+'</style><main><h1>'+escapeHtml(title)+'</h1><p class="admin-muted">'+escapeHtml(summary)+
    '</p>'+actions+'<div id="professional-editor" data-module="'+module+'"><div class="professional-layout"><form id="professional-form"><div id="professional-fields"></div>'+
    '<div class="professional-actions"><button id="professional-preview" type="button" disabled>Preview</button><button id="professional-save" type="submit" disabled>Save draft</button></div>'+
    '<p id="professional-status" role="status">Loading draft…</p></form><div class="admin-card professional-preview"><h2>'+escapeHtml(preview)+
    '</h2><p id="professional-preview-empty" class="admin-muted">Preview your draft before saving.</p><iframe id="professional-result" title="'+escapeHtml(preview)+
    '" sandbox="" hidden></iframe></div></div></div></main><script src="/admin/professional-editor.js" defer></script></html>';
}

const css=`
.professional-layout{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:1rem;align-items:start}
#professional-fields,.professional-fields{display:grid;gap:1rem}
.professional-record,.professional-group,.professional-row{border:1px solid var(--admin-border);padding:.9rem;border-radius:var(--admin-radius);background:var(--admin-panel)}
.professional-record legend,.professional-row legend,.professional-group summary{font-weight:650}
.professional-group summary{cursor:pointer}
.professional-group[open]>summary{margin-bottom:.75rem}
.professional-group .professional-row{background:var(--admin-bg)}
.professional-group .professional-fields{margin-block:.6rem}
.professional-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.65rem}
#professional-form label{display:grid;gap:.3rem;font-size:.9rem;min-width:0}
#professional-form :is(input:not([type=checkbox]),select,textarea){width:100%;min-width:0;margin:0}
#professional-form label.professional-check{display:flex;align-items:center;gap:.5rem;min-height:44px}
.professional-actions{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.7rem}
#professional-editor{margin-top:1rem}
.professional-preview{position:sticky;top:5.3rem;padding:1rem}
.professional-preview h2{margin-top:0;font-size:1.05rem}
#professional-result{width:100%;min-height:360px;border:0;background:white}
@media(max-width:1040px){.professional-layout{grid-template-columns:1fr}.professional-preview{position:static}}
@media(max-width:560px){.professional-form-grid{grid-template-columns:1fr}}
`;

export const professionalScript=String.raw`
(() => {
  const q=id=>document.getElementById('professional-'+id);
  const root=q('editor');
  const module=root.dataset.module;
  const endpoint='/api/'+module;
  const form=q('form');
  const fields=q('fields');
  let data,draft,revision,csrf,dirty=false,busy=false;
  const node=(tag,text,className)=>{
    const element=document.createElement(tag);
    if(text!==undefined)element.textContent=text;
    if(className)element.className=className;
    return element;
  };
  const onEdit=()=>{dirty=true;};
  function area(parent,record,key,label,options={}) {
    const container=node('label',label);
    const input=node(options.rows?'textarea':'input');
    if(options.rows)input.rows=options.rows;
    else input.type=options.type||'text';
    input.value=Array.isArray(record[key])?record[key].join('\n'):record[key]??'';
    input.required=Boolean(options.required);
    if(options.limit)input.maxLength=options.limit;
    if(options.readonly)input.readOnly=true;
    input.addEventListener('input',()=>{
      if(options.lines)record[key]=input.value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
      else if(options.nullable)record[key]=input.value||null;
      else if(options.optional&&!input.value.trim())delete record[key];
      else record[key]=input.value;
      onEdit();
    });
    container.append(input);
    parent.append(container);
    return input;
  }
  function check(parent,record,key,label,required=false) {
    const container=node('label',label,'professional-check');
    const input=node('input');
    input.type='checkbox';input.checked=Boolean(record[key]);input.required=required;
    input.onchange=()=>{record[key]=input.checked;onEdit();};
    container.prepend(input);parent.append(container);
  }
  function group(title,className='professional-record') {
    const value=node('fieldset',undefined,className);
    value.append(node('legend',title));
    return value;
  }
  function button(parent,label,handler,disabled=false) {
    const value=node('button',label);
    value.type='button';value.disabled=disabled;value.onclick=handler;
    parent.append(value);
    return value;
  }
  function replaceItems(parent,items,renderItem,empty) {
    parent.replaceChildren(...items.map((item,index)=>renderItem(item,index)));
    if(!items.length)parent.append(node('p',empty,'admin-muted'));
  }
  function renderProfile() {
    const publicProfile=group('Published identity');
    const identity=node('div',undefined,'professional-form-grid');
    for(const [key,label] of [['name','Display name'],['jobTitle','Professional title'],['location','Location']]){
      area(identity,data.identity,key,label,{readonly:true});
    }
    publicProfile.append(identity);
    const bio=group('Biography draft');
    const labels={intro:'Hero introduction',approach:'How I work',priorities:'Professional interests',careerDirection:'Career direction',summary:'CV summary',developmentNote:'Development experience'};
    for(const [key,label] of Object.entries(labels))area(bio,draft,key,label,{rows:4,limit:4000,required:true});
    fields.append(publicProfile,bio);
  }
  function renderSkills() {
    const core=group('Featured skills');
    area(core,draft,'core','One skill per line',{rows:4,lines:true});
    fields.append(core);
    for(const category of draft.groups) {
      const wrapper=node('details',undefined,'professional-group');
      wrapper.open=true;
      wrapper.append(node('summary',category.title));
      area(wrapper,category,'title','Category title',{limit:100,required:true});
      const items=node('div',undefined,'professional-fields');
      const draw=()=>replaceItems(items,category.entries,(skill,index)=>{
        const row=group('Skill '+(index+1),'professional-row');
        area(row,skill,'name','Skill name',{limit:100,required:true});
        area(row,skill,'use','Description',{rows:2,limit:1000,required:true});
        area(row,skill,'terms','Related terms',{limit:300,optional:true});
        const label=node('label','Associated projects');
        const select=node('select');
        select.multiple=true;select.size=4;select.required=true;
        for(const project of data.projectRefs)select.add(new Option(project.name,project.slug,false,skill.projects.includes(project.slug)));
        select.onchange=()=>{skill.projects=Array.from(select.selectedOptions,option=>option.value);onEdit();};
        label.append(select);row.append(label);
        const actions=node('div',undefined,'professional-actions');
        function move(offset){
          const destination=index+offset;
          [category.entries[index],category.entries[destination]]=[category.entries[destination],category.entries[index]];
          onEdit();draw();items.children[destination]?.querySelector('input')?.focus();
        }
        button(actions,'Move up',()=>move(-1),index===0);
        button(actions,'Move down',()=>move(1),index===category.entries.length-1);
        button(actions,'Remove skill',()=>{
          const coreIndex=draft.core.findIndex(name=>name.toLowerCase()===skill.name.toLowerCase());
          if(coreIndex>=0){
            q('status').textContent='Remove this skill from Featured skills before removing its record.';
            return;
          }
          category.entries.splice(index,1);onEdit();draw();
          items.children[Math.min(index,items.children.length-1)]?.querySelector('input')?.focus();
        },category.entries.length===1);
        row.append(actions);
        return row;
      },'No skills in this group.');
      draw();wrapper.append(items);
      button(wrapper,'Add skill',()=>{
        category.entries.push({name:'',use:'',projects:[]});
        onEdit();draw();items.lastElementChild?.querySelector('input')?.focus();
      });
      fields.append(wrapper);
    }
  }
  function renderHistory() {
    const grouped=[['Experience',record=>!record.id.startsWith('education-')],['Education',record=>record.id.startsWith('education-')]];
    for(const [title,accept] of grouped){
      const wrapper=node('details',undefined,'professional-group');
      wrapper.open=true;wrapper.append(node('summary',title));
      const records=node('div',undefined,'professional-fields');
      for(const record of draft.filter(accept)){
        const row=group(record.title,'professional-row');
        row.append(node('p',record.status,'admin-muted'));
        const dates=node('div',undefined,'professional-form-grid');
        area(dates,record,'start','Start date',{type:'date',nullable:true});
        area(dates,record,'end','End date',{type:'date',nullable:true});
        row.append(dates);
        area(row,record,'note','Description and achievements',{rows:3,limit:2000});
        check(row,record,'confirmed','I confirm these proposed details are accurate.');
        records.append(row);
      }
      wrapper.append(records);fields.append(wrapper);
    }
  }
  function renderCertificates() {
    fields.append(node('p','Published certificates: '+data.approvedCount,'admin-muted'));
    const items=node('div',undefined,'professional-fields');
    const draw=()=>replaceItems(items,draft,(certificate,index)=>{
      const row=group('Certificate '+(index+1));
      area(row,certificate,'title','Certificate title',{limit:200,required:true});
      area(row,certificate,'issuer','Issuing organization',{limit:200,required:true});
      area(row,certificate,'issued','Issue date',{type:'date',nullable:true});
      area(row,certificate,'verificationUrl','Issuer verification URL',{type:'url',limit:2048,required:true});
      area(row,certificate,'evidenceNote','Evidence and description',{rows:3,limit:2000,required:true});
      check(row,certificate,'approved','I checked the issuer evidence and approve this proposal for review.',true);
      button(row,'Remove proposal',()=>{draft.splice(index,1);onEdit();draw();q('add').focus();});
      return row;
    },'No certificate proposals.');
    draw();fields.append(items);
    const add=button(fields,'Add certificate',()=>{
      draft.push({title:'',issuer:'',issued:null,verificationUrl:'',evidenceNote:'',approved:false});
      onEdit();draw();items.lastElementChild?.querySelector('input')?.focus();
    });
    add.id='professional-add';
  }
  function renderCv(){
    const narrative=group('CV narrative draft');
    area(narrative,draft,'summary','Professional summary',{rows:5,limit:600,required:true});
    area(narrative,draft,'developmentNote','Development experience',{rows:5,limit:600,required:true});
    fields.append(narrative);
    const sources=group('Shared CV sections');
    const sectionLabels={experience:'Experience',projects:'Projects',skills:'Technical skills',education:'Education',certificates:'Certificates'};
    const selected=Object.fromEntries(Object.keys(sectionLabels).map(key=>[key,!draft.sections||draft.sections.includes(key)]));
    for(const [key,label] of Object.entries(sectionLabels)){
      const control=node('label',label,'professional-check');
      const input=node('input');
      input.type='checkbox';input.checked=selected[key];
      input.onchange=()=>{selected[key]=input.checked;draft.sections=Object.keys(sectionLabels).filter(key=>selected[key]);onEdit();};
      control.prepend(input);sources.append(control);
    }
    const links=node('div',undefined,'professional-actions');
    for(const [title,path] of [['Profile','profile'],['Skills','skills'],['Projects','projects'],['Experience and education','history'],['Certificates','certificates'],['Contact','contact']]){
      const link=node('a',title,'admin-button');
      link.href='/admin/'+path;
      links.append(link);
    }
    sources.append(links);fields.append(sources);
  }
  function renderContact(){
    const names={email:'Email',location:'Location',whatsapp:'WhatsApp',github:'GitHub',linkedin:'LinkedIn',wechat:'WeChat',discord:'Discord',x:'X',instagram:'Instagram',facebook:'Facebook',tiktok:'TikTok'};
    const container=node('div',undefined,'professional-fields');
    const draw=()=>replaceItems(container,draft,(channel,index)=>{
      const row=group(names[channel.id]||channel.id);
      const type=channel.id==='email'?'email':channel.id==='location'?'text':'url';
      area(row,channel,'value',type==='url'?'Profile URL':names[channel.id],{type,limit:type==='email'?254:2048,required:true});
      check(row,channel,'visible','Show publicly');
      const actions=node('div',undefined,'professional-actions');
      const move=offset=>{
        const target=index+offset;
        [draft[index],draft[target]]=[draft[target],draft[index]];
        onEdit();draw();container.children[target].querySelector('input').focus();
      };
      button(actions,'Move up',()=>move(-1),index===0);
      button(actions,'Move down',()=>move(1),index===draft.length-1);
      row.append(actions);
      return row;
    },'No supported contact channels.');
    draw();fields.append(container);
  }
  const render={profile:renderProfile,skills:renderSkills,history:renderHistory,certificates:renderCertificates,cv:renderCv,contact:renderContact};
  function lock(value){
    busy=value;
    q('preview').disabled=q('save').disabled=value;
  }
  async function json(path,body) {
    const response=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)}:{});
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(result.error||'Draft request failed ('+response.status+').');
    return result;
  }
  async function save(persist) {
    if(busy||!csrf||!form.reportValidity())return;
    lock(true);
    const snapshot=JSON.stringify(draft);
    try{
      const result=await json(endpoint+'/'+(persist?'draft':'preview'),{[module]:JSON.parse(snapshot),revision});
      q('result').srcdoc=result.preview;
      q('result').hidden=false;q('preview-empty').hidden=true;
      if(persist){revision=result.revision;dirty=JSON.stringify(draft)!==snapshot;}
      q('status').textContent=persist?'Private draft saved.':'Preview ready.';
    }catch(error){q('status').textContent=error.message;}
    finally{lock(false);}
  }
  form.onsubmit=event=>{event.preventDefault();save(true);};
  q('preview').onclick=()=>save(false);
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
  (async()=>{
    const session=await fetch('/auth/session');
    if(!session.ok)throw Error('Sign in again to open this editor.');
    csrf=session.headers.get('X-CSRF-Token');
    data=await json(endpoint);
    draft=data[module];revision=data.revision;
    render[module]();
    q('status').textContent=revision?'Private draft loaded.':'';
    lock(false);
  })().catch(error=>{q('status').textContent=error.message;});
})();
`;
