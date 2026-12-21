export function seoWorkspacePage(){
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>SEO workspace</title><style>'+css+'</style><main>'+
    '<h1>SEO</h1><p class="admin-muted">Draft page metadata and check your public portfolio.</p><div class="admin-card seo-tools">'+
    '<label>Portfolio page<select aria-label="Portfolio page" id="seo-page"></select></label><button id="seo-check" type="button" disabled>Check live page</button></div>'+
    '<div class="seo-layout"><form class="admin-card" id="seo-form"><h2>Metadata draft</h2><label>Canonical URL<input id="seo-canonical" readonly></label>'+
    '<label>Page title<input name="title" maxlength="120" required></label><label>Meta description<textarea name="description" maxlength="320" rows="3" required></textarea></label>'+
    '<fieldset><legend>Social preview</legend><label>Social title<input name="socialTitle" maxlength="120"></label>'+
    '<label>Social description<textarea name="socialDescription" maxlength="320" rows="3"></textarea></label>'+
    '<label>Social image<select name="socialImage" aria-label="Social image"><option value="">Default public image</option></select></label>'+
    '<label>Image alt text<input name="imageAlt" maxlength="300"></label></fieldset>'+
    '<fieldset><legend>Indexing proposal</legend><label class="seo-check"><input name="index" type="checkbox"> Allow indexing</label>'+
    '<label class="seo-check"><input name="sitemap" type="checkbox"> Include in sitemap</label></fieldset>'+
    '<button id="seo-save" type="submit" disabled>Save draft</button><p id="seo-status" role="status">Loading SEO pages…</p></form>'+
    '<div class="seo-stack"><section class="admin-card" aria-labelledby="seo-search-heading"><h2 id="seo-search-heading">Search result preview</h2>'+
    '<p id="seo-result-url" class="admin-muted"></p><h3 id="seo-result-title"></h3><p id="seo-result-desc"></p></section>'+
    '<section class="admin-card" aria-labelledby="seo-social-heading"><h2 id="seo-social-heading">Social card preview</h2>'+
    '<img id="seo-result-img" alt="" hidden><h3 id="seo-result-social-title"></h3><p id="seo-result-social-desc"></p></section>'+
    '<section class="admin-card"><div class="seo-report-heading"><h2>Live checks</h2><button type="button" id="seo-copy" hidden>Use live metadata</button></div>'+
    '<p id="seo-report-state" role="status" class="admin-muted">Run a check to inspect the selected public page.</p><dl id="seo-report"></dl></section></div></div>'+
    '</main><script src="/admin/seo-workspace.js" defer></script></html>';
}

const css=`
.seo-tools{display:flex;align-items:end;gap:.75rem;flex-wrap:wrap;padding:.85rem;margin-bottom:1rem}
.seo-tools label{flex:1 1 14rem;min-width:0}
.seo-tools select,#seo-form :is(input:not([type=checkbox]),textarea,select){width:100%;min-width:0}
.seo-layout{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:1rem;align-items:start}
.seo-stack,#seo-form{display:grid;gap:.75rem}
.seo-layout .admin-card{padding:clamp(.75rem,2vw,1.2rem)}
.seo-layout h2{font-size:1.05rem;margin:0}
.seo-layout h3{font-size:1.05rem;color:var(--admin-link);margin:.4rem 0}
#seo-form label,.seo-tools label{display:grid;gap:.3rem;font-size:.86rem}
#seo-form fieldset{display:grid;gap:.6rem;border:1px solid var(--admin-border);border-radius:var(--admin-radius);padding:.6rem}
#seo-form label.seo-check{display:flex;align-items:center;gap:.5rem;min-height:44px}
#seo-result-img{display:block;width:100%;object-fit:contain;max-height:13rem;margin-top:.6rem;border-radius:var(--admin-radius)}
.seo-report-heading{display:flex;justify-content:space-between;align-items:center;gap:.5rem;flex-wrap:wrap}
#seo-report{margin:0}
#seo-report div{display:grid;grid-template-columns:1fr 1fr;gap:.5rem;padding:.48rem 0;border-bottom:1px solid var(--admin-border);overflow-wrap:anywhere}
#seo-report dd{margin:0}
@media(max-width:900px){.seo-layout{grid-template-columns:1fr}}
`;

export const seoWorkspaceScript=String.raw`
(() => {
  const q=id=>document.getElementById('seo-'+id);
  const form=q('form');
  const field=name=>form.elements.namedItem(name);
  const textFields=['title','description','socialTitle','socialDescription','socialImage','imageAlt'];
  const path='/api/seo-workspace';
  let current,media=[],report=null,dirty=false,busy=false,selection=0;
  const value=()=>Object.fromEntries([...textFields.map(key=>[key,field(key).value]),...['index','sitemap'].map(key=>[key,field(key).checked])]);
  async function request(route,body){
    let init;
    if(body){
      const session=await fetch('/auth/session');
      const token=session.headers.get('X-CSRF-Token');
      if(!session.ok||!token)throw Error('Sign in again to save metadata.');
      init={method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':token},body:JSON.stringify(body)};
    }
    const response=await fetch(route,init);
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(data.error||'SEO information is unavailable.');
    return data;
  }
  function updatePreview(){
    if(!current)return;
    const data=value();
    q('result-url').textContent=current.page.canonical;
    q('result-title').textContent=data.title||'Page title';
    q('result-desc').textContent=data.description||'Meta description';
    q('result-social-title').textContent=data.socialTitle||data.title||'Social title';
    q('result-social-desc').textContent=data.socialDescription||data.description||'Social description';
    const image=q('result-img');
    image.src=data.socialImage?'/api/media/'+encodeURIComponent(data.socialImage):'https://mustafa-shah-tech.github.io/Portfolio/social-preview.png';
    image.alt=data.imageAlt;
    image.hidden=false;
  }
  function fill(record){
    current=record;
    for(const key of textFields)field(key).value=record.metadata[key]||'';
    for(const key of ['index','sitemap'])field(key).checked=record.metadata[key];
    q('canonical').value=record.page.canonical;
    dirty=false;
    updatePreview();
  }
  async function load(id){
    const requested=++selection;
    q('check').disabled=q('save').disabled=true;
    try{
      const record=await request(path+'/'+id);
      if(requested!==selection)return;
      field('socialImage').replaceChildren(new Option('Default public image',''),...media.map(item=>new Option(item.name,item.id)));
      if(record.metadata.socialImage&&!media.some(item=>item.id===record.metadata.socialImage))field('socialImage').add(new Option('Saved private image',record.metadata.socialImage));
      fill(record);
      report=null;q('copy').hidden=true;q('report').replaceChildren();
      q('report-state').textContent='Run a check to inspect the selected public page.';
      q('status').textContent=record.revision?'Private metadata draft loaded.':'';
      q('check').disabled=q('save').disabled=false;
    }catch(error){q('status').textContent=error.message;}
  }
  form.oninput=()=>{dirty=true;updatePreview();};
  q('page').onchange=()=>{
    if(busy||(dirty&&!window.confirm('Discard unsaved metadata changes?'))){q('page').value=current.page.id;return;}
    load(q('page').value);
  };
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
  form.onsubmit=async event=>{
    event.preventDefault();
    if(busy||!current)return;
    busy=true;q('save').disabled=true;
    const before=JSON.stringify(value());
    try{
      const saved=await request(path+'/'+current.page.id,{metadata:JSON.parse(before),revision:current.revision});
      if(JSON.stringify(value())===before)fill(saved);
      else {current.revision=saved.revision;dirty=true;}
      q('status').textContent='Private metadata saved.'+(saved.duplicates.length?' Duplicate draft title on '+saved.duplicates.join(', ')+'.':'');
    }catch(error){q('status').textContent=error.message;}
    finally{busy=false;q('save').disabled=false;}
  };
  q('check').onclick=async()=>{
    if(!current)return;
    const page=current.page.id;
    q('check').disabled=true;q('report-state').textContent='Checking public metadata…';
    q('report').replaceChildren();q('copy').hidden=true;
    try{
      const result=await request(path+'/'+page+'/check');
      if(current.page.id!==page)return;
      report=result;
      if(result.state==='unavailable'){
        q('report-state').textContent='Live page unavailable'+(result.responseStatus?' (HTTP '+result.responseStatus+')':'')+'.';
        return;
      }
      const status=value=>value.status===null?'Unavailable':'HTTP '+value.status;
      const list=[
        ['Page title',result.title||'Missing'],['Meta description',result.description?'Present':'Missing'],
        ['Canonical',result.canonicalMatches?'Matches portfolio URL':result.canonical||'Missing'],
        ['Social image',result.socialImage?'Present':'Missing'],['Images missing alt attributes',String(result.missingAlt)],
        ['JSON-LD structures',result.jsonLd.parsed+' parsed of '+result.jsonLd.found],['robots.txt',status(result.robots)],['Sitemap index',status(result.sitemap)],
        ...result.links.map(item=>[new URL(item.url).pathname,status(item)]),
      ];
      for(const [label,value] of list){
        const row=document.createElement('div');
        const term=document.createElement('dt');term.textContent=label;
        const definition=document.createElement('dd');definition.textContent=value;
        row.append(term,definition);q('report').append(row);
      }
      q('report-state').textContent=(result.state==='partial'?'Checks cover the downloaded portion of the page. ':'')+
        'Checked '+new Date(result.checkedAt).toLocaleString()+'. Internal links are sampled.';
      q('copy').hidden=false;
    }catch{if(current.page.id===page)q('report-state').textContent='Live checks are unavailable.';}
    finally{if(current.page.id===page)q('check').disabled=false;}
  };
  q('copy').onclick=()=>{
    if(!report)return;
    for(const key of ['title','description','socialTitle','socialDescription'])field(key).value=report[key]||'';
    dirty=true;updatePreview();
  };
  Promise.all([request(path),request('/api/media').catch(()=>({items:[]}))]).then(([{pages},{items}])=>{
    media=items;
    q('page').replaceChildren(...pages.map(page=>new Option(page.label,page.id)));
    const entry=new URLSearchParams(location.search).get('entry');
    q('page').value=pages.some(page=>page.id===entry)?entry:pages[0].id;
    load(q('page').value);
  }).catch(error=>{q('status').textContent=error.message;});
})();
`;
