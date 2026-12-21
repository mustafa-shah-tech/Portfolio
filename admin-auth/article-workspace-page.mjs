const input=(label,name,attributes='')=>'<label>'+label+'<input name="'+name+'" '+attributes+'></label>';

export function articleWorkspacePage() {
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Articles</title><style>'+css+'</style><main>'+
    '<div class="article-heading"><div><h1>Articles</h1><p class="admin-muted">Published articles and private drafts.</p></div><button type="button" id="article-create" class="admin-primary">Create article</button></div>'+
    '<div class="article-fields admin-card"><label>Search articles<input type="search" id="article-query"></label><label>Visibility<select id="article-filter" aria-label="Article visibility"><option value="active">Active</option><option value="archive">Archived</option></select></label></div>'+
    '<p id="article-status" role="status">Loading articles…</p><div id="article-list"></div>'+
    '<section id="article-workspace" class="admin-card" hidden><div class="article-heading"><h2 id="article-editor-title">Article editor</h2><button type="button" id="article-fullscreen" aria-pressed="false">Fullscreen</button></div>'+
    '<form id="article-form"><div class="article-fields">'+input('Title','title','required maxlength="1000"')+input('Slug','slug','required maxlength="80" pattern="[a-z0-9]+(?:-[a-z0-9]+)*"')+
    input('Category','category','required maxlength="1000"')+input('Tags (comma separated)','tags','required maxlength="2400"')+
    input('Publication date','date','type="date" required')+input('Updated date','updatedDate','type="date"')+input('Author','author','maxlength="150"')+
    '<label>Featured image<select name="featuredImage"><option value="">None</option></select></label></div>'+
    '<label>Description<textarea rows="2" name="description" required maxlength="1000"></textarea></label>'+
    '<details><summary>Search metadata</summary><div class="article-fields">'+input('SEO title','seoTitle','maxlength="150"')+
    input('SEO description','seoDescription','maxlength="400"')+input('Canonical URL','canonical','type="url" maxlength="400"')+'</div></details>'+
    '<div class="article-toolbar" aria-label="Markdown tools">'+
    '<button type="button" data-markdown="heading">Heading</button><button type="button" data-markdown="code">Code block</button>'+
    '<button type="button" data-markdown="link">Insert link</button><label for="article-image">Image from library</label><select id="article-image"><option value="">Choose image</option></select><button type="button" data-markdown="image">Insert image</button>'+
    '<label for="article-headings">Jump to heading</label><select id="article-headings"><option value="">Headings</option></select></div>'+
    '<div class="article-split"><label>Markdown<textarea name="body" id="article-markdown" rows="20" required maxlength="50000" spellcheck="false"></textarea></label>'+
    '<div class="article-preview-panel"><strong>Preview</strong><p class="admin-muted" id="article-preview-state">Preview the article to see rendered content.</p><iframe id="article-preview-frame" title="Article preview" sandbox="allow-same-origin" hidden></iframe></div></div>'+
    '<p id="article-reading" class="admin-muted"></p><div class="article-toolbar"><button type="submit" id="article-save">Save draft</button><button type="button" id="article-preview">Preview</button>'+
    '<button type="button" id="article-archive">Archive</button><button type="button" id="article-restore">Restore</button></div><p id="article-editor-status" role="status"></p></form>'+
    '<section id="article-history" hidden><h3>Revision history</h3><label>Saved revision<select id="article-revisions"><option value="">Choose revision</option></select></label>'+
    '<button type="button" id="article-more" hidden>Older revisions</button><pre id="article-historical" hidden></pre><button type="button" id="article-revert" hidden>Restore revision to draft</button></section></section>'+
    '</main><script src="/admin/article-workspace.js" defer></script></html>';
}

const css=`
.article-heading,.article-toolbar {display:flex;align-items:center;justify-content:space-between;gap:.65rem;flex-wrap:wrap}
.article-heading h1{margin:.2rem 0}
.article-heading p{margin:.45rem 0 1rem}
.article-fields,.article-split{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}
.article-fields label,#article-form label{display:grid;gap:.3rem;font-size:.87rem;min-width:0}
.article-fields :is(input,select),#article-form textarea{width:100%;min-width:0}
.article-list{list-style:none;margin:0 0 1rem;padding:0;border:1px solid var(--admin-border);border-radius:var(--admin-radius-panel);background:var(--admin-panel)}
.article-list li{display:flex;align-items:center;justify-content:space-between;gap:.6rem;padding:.45rem .8rem;border-bottom:1px solid var(--admin-border)}
.article-list li:last-child{border-bottom:0}
.article-list button{background:transparent;border:0;color:var(--admin-link);text-align:left;padding-inline:.2rem}
.article-list small{display:block;color:var(--admin-muted);font-size:.8rem}
#article-workspace{margin-block:1rem;scroll-margin-top:5rem}
#article-workspace:fullscreen{background:var(--admin-bg);overflow:auto;padding:var(--admin-space);height:100%;width:100%}
#article-form{display:grid;gap:.9rem}
.article-toolbar{justify-content:flex-start}
.article-toolbar select{max-width:100%;min-width:0}
.article-preview-panel{padding:.65rem;border:1px solid var(--admin-border);border-radius:var(--admin-radius)}
.article-preview-panel iframe{width:100%;height:30rem;border:0;background:white}
#article-markdown{font-family:var(--admin-mono);min-height:24rem}
#article-history{margin-top:1.1rem;padding-top:.85rem;border-top:1px solid var(--admin-border)}
@media(max-width:880px){.article-split{grid-template-columns:1fr}}
@media(max-width:520px){.article-fields{grid-template-columns:1fr}.article-list li{align-items:flex-start;flex-direction:column}}
`;

export const articleWorkspaceScript=String.raw`
(() => {
  const q=id=>document.getElementById('article-'+id);
  const form=q('form');
  const field=name=>form.elements.namedItem(name);
  const body=field('body');
  const apiPath='/api/article-workspace';
  const details=['author','updatedDate','featuredImage','seoTitle','seoDescription','canonical'];
  const editorial=['title','description','category','date','body'];
  const fence=String.fromCharCode(96).repeat(3);
  let catalog=[],active=null,dirty=false,busy=false,selectedRevision=0,before=0,manualSlug=false,editorLoad=0;
  const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  const describe=()=>q('editor-status');
  async function request(path,data) {
    let init;
    if(data){
      const session=await fetch('/auth/session');
      const token=session.headers.get('X-CSRF-Token');
      if(!session.ok||!token)throw Error('Sign in again to update this article.');
      init={method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':token},body:JSON.stringify(data)};
    }
    const response=await fetch(path,init);
    const json=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(json.error||'Article information is unavailable.');
    return json;
  }
  function renderList(){
    const query=q('query').value.toLowerCase().trim();
    const archived=q('filter').value==='archive';
    const articles=catalog.filter(item=>item.archived===archived&&[item.title,item.slug,item.category].join(' ').toLowerCase().includes(query));
    const list=node('ul','');
    list.className='article-list';
    for(const article of articles){
      const row=node('li','');
      const edit=node('button',article.title);
      edit.type='button';edit.onclick=()=>open(article.slug);
      const status=[article.published&&'Published',article.archived?'Archived':article.revision>0&&'Draft',article.category].filter(Boolean).join(' · ');
      row.append(edit,node('small',status));
      list.append(row);
    }
    q('list').replaceChildren(...(articles.length?[list]:[]));
    q('status').textContent=articles.length?articles.length+(articles.length===1?' article':' articles'):'No articles match these filters.';
  }
  async function refresh(){catalog=(await request(apiPath)).articles;renderList();}
  function canLeave(){return !dirty||window.confirm('Discard unsaved article changes?');}
  function metrics(){
    const words=body.value.trim().split(/\s+/).filter(Boolean).length;
    q('reading').textContent=words+' words · '+Math.max(1,Math.ceil(words/220))+' min read';
    const headings=Array.from(body.value.matchAll(/^#{1,6} (.+)$/gm),match=>new Option(match[1],match.index));
    q('headings').replaceChildren(new Option('Headings',''),...headings);
  }
  function fill(record){
    active=record;manualSlug=false;
    for(const key of [...editorial,...details])field(key).value=record.article[key]??record.workspace[key]??'';
    field('tags').value=(record.article.tags||[]).join(', ');
    field('slug').value=record.slug||'';
    field('slug').readOnly=Boolean(record.revision||record.published);
    q('editor-title').textContent=record.article.title||'Create article';
    q('workspace').hidden=false;
    q('archive').hidden=record.workspace.lifecycle==='archived'||(!record.published&&!record.revision);
    q('restore').hidden=record.workspace.lifecycle!=='archived';
    q('save').hidden=q('preview').hidden=record.workspace.lifecycle==='archived';
    q('preview-frame').hidden=true;
    q('preview-state').hidden=false;
    q('history').hidden=!record.revision;
    metrics();
    dirty=false;
  }
  async function loadRevisions(reset){
    if(reset){
      before=selectedRevision=0;
      q('revisions').replaceChildren(new Option('Choose revision',''));
      q('historical').hidden=q('revert').hidden=true;
    }
    if(!active.revision)return;
    const slug=active.slug;
    const {revisions}=await request(apiPath+'/'+encodeURIComponent(slug)+'/revisions'+(before?'?before='+before:''));
    if(active.slug!==slug)return;
    for(const revision of revisions)q('revisions').add(new Option('Revision '+revision.revision+' · '+new Date(revision.updated*1000).toLocaleString(),revision.revision));
    before=revisions.at(-1)?.revision||before;
    q('more').hidden=revisions.length<20;
  }
  async function open(slug){
    if(busy||!canLeave())return;
    const load=++editorLoad;
    try{
      const record=slug?await request(apiPath+'/'+encodeURIComponent(slug)):{
        slug:'',article:{date:new Date().toISOString().slice(0,10),tags:[]},workspace:{lifecycle:'active'},revision:0,published:false,
      };
      if(load!==editorLoad)return;
      field('featuredImage').replaceChildren(new Option('None',''));
      if(record.workspace.featuredImage)field('featuredImage').add(new Option('Saved featured image',record.workspace.featuredImage));
      fill(record);
      describe().textContent='';
      q('workspace').scrollIntoView();
      field('title').focus({preventScroll:true});
      loadRevisions(true).catch(()=>{describe().textContent='Revision history is unavailable.';});
      q('image').replaceChildren(new Option('Choose image',''));
      try{
        const {items}=await request('/api/media');
        if(load!==editorLoad)return;
        field('featuredImage').replaceChildren(new Option('None',''),...items.map(item=>new Option(item.name,item.id)));
        field('featuredImage').value=record.workspace.featuredImage||'';
        q('image').append(...items.map(item=>new Option(item.name,item.id)));
      }catch{}
    }catch(error){q('status').textContent=error.message;}
  }
  q('query').oninput=renderList;
  q('filter').onchange=renderList;
  q('create').onclick=()=>open('');
  q('headings').onchange=()=>{
    if(q('headings').value==='')return;
    const position=Number(q('headings').value);
    body.focus();body.setSelectionRange(position,position);
  };
  form.addEventListener('input',()=>{dirty=true;});
  field('slug').oninput=()=>{manualSlug=true;};
  field('title').oninput=()=>{
    if(!field('slug').readOnly&&!manualSlug)field('slug').value=field('title').value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80).replace(/-$/,'');
  };
  body.oninput=metrics;
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
  for(const button of form.querySelectorAll('[data-markdown]'))button.onclick=()=>{
    const selected=body.value.slice(body.selectionStart,body.selectionEnd);
    let content;
    if(button.dataset.markdown==='heading')content='\n## '+(selected||'Heading')+'\n';
    if(button.dataset.markdown==='code')content='\n'+fence+'\n'+selected+'\n'+fence+'\n';
    if(button.dataset.markdown==='link'){
      const url=window.prompt('HTTPS link');
      if(!url)return;
      try{
        const target=new URL(url);
        if(target.protocol!=='https:'||target.username||target.password)throw Error();
        content='['+(selected||'Link').replace(/[\[\]\r\n]/g,'')+']('+target.href.replaceAll(')','%29')+')';
      }catch{describe().textContent='Enter an HTTPS URL.';return;}
    }
    if(button.dataset.markdown==='image'){
      const choice=q('image').selectedOptions[0];
      if(!choice?.value){describe().textContent='Choose an image first.';return;}
      content='!['+choice.text.replace(/[\[\]\r\n]/g,'')+'](/api/media/'+choice.value+')';
    }
    body.setRangeText(content,body.selectionStart,body.selectionEnd,'end');body.focus();dirty=true;metrics();
  };
  q('fullscreen').hidden=!document.fullscreenEnabled;
  q('fullscreen').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await q('workspace').requestFullscreen();}
    catch{describe().textContent='Fullscreen is unavailable in this browser.';}
  };
  document.addEventListener('fullscreenchange',()=>q('fullscreen').setAttribute('aria-pressed',String(Boolean(document.fullscreenElement))));
  async function action(name){
    if(busy||!active)return;
    if(['save','preview'].includes(name)&&!form.reportValidity())return;
    if(!['save','preview'].includes(name)&&!canLeave())return;
    busy=true;
    describe().textContent='Working…';
    try{
      const data={action:name,revision:active.revision};
      if(['save','preview'].includes(name)){
        data.article=Object.fromEntries(editorial.map(key=>[key,field(key).value]));
        data.article.tags=field('tags').value.split(',').map(tag=>tag.trim()).filter(Boolean);
        data.details=Object.fromEntries(details.map(key=>[key,field(key).value]));
      }
      if(name==='restore-revision')data.restoreRevision=selectedRevision;
      const result=await request(apiPath+'/'+encodeURIComponent(field('slug').value),data);
      if(name==='preview'){
        q('preview-frame').srcdoc=result.preview;
        q('preview-frame').hidden=false;
        q('preview-state').hidden=true;
        describe().textContent='Preview ready.';
      }else{
        fill(result);
        describe().textContent=name==='archive'?'Article archived in the workspace.':'Private draft saved.';
        await Promise.all([refresh(),loadRevisions(true)]);
      }
    }catch(error){describe().textContent=error.message;}
    finally{busy=false;}
  }
  form.onsubmit=event=>{event.preventDefault();action('save');};
  for(const name of ['preview','archive','restore'])q(name).onclick=()=>action(name);
  q('more').onclick=()=>loadRevisions(false).catch(()=>{describe().textContent='Older revisions are unavailable.';});
  q('revisions').onchange=async()=>{
    selectedRevision=Number(q('revisions').value);
    q('historical').hidden=q('revert').hidden=true;
    if(!selectedRevision)return;
    const slug=active.slug, revision=selectedRevision;
    try{
      const older=await request(apiPath+'/'+encodeURIComponent(slug)+'/revisions/'+revision);
      if(active.slug!==slug||revision!==selectedRevision)return;
      q('historical').textContent=older.article.title+'\n\n'+older.article.body;
      q('historical').hidden=false;
      q('revert').hidden=active.workspace.lifecycle==='archived';
    }catch(error){describe().textContent=error.message;}
  };
  q('revert').onclick=()=>{if(window.confirm('Restore this revision as a new private draft revision?'))action('restore-revision');};
  refresh().then(()=>{
    const params=new URLSearchParams(location.search);
    if(params.get('entry'))open(params.get('entry'));
    else if(params.get('create')==='1')open('');
  }).catch(error=>{q('status').textContent=error.message;});
})();
`;
