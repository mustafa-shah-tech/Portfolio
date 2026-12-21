export function mediaLibraryPage(){
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Media library</title><style>'+css+'</style><main>'+
    '<h1>Media library</h1><p class="admin-muted">Private PNG images for portfolio drafts.</p>'+
    '<div class="admin-card media-tools"><label for="media-file">Upload PNG</label><input type="file" id="media-file" accept="image/png,.png"><button class="admin-primary" type="button" id="media-upload" disabled>Upload image</button><span class="admin-muted">256 KiB per image</span></div>'+
    '<div class="media-filter"><label>Search<input type="search" id="media-search" placeholder="Filename, alt text or caption"></label><label>Usage<select id="media-usage" aria-label="Usage"><option value="">All images</option><option value="used">Referenced</option><option value="unused">Unused</option></select></label><label>View<select id="media-view" aria-label="View"><option value="grid">Grid</option><option value="list">List</option></select></label></div>'+
    '<p id="media-status" role="status">Loading media…</p><div id="media-items"></div>'+
    '<dialog id="media-dialog" aria-labelledby="media-title"><div class="shell-dialog-heading"><h2 id="media-title">Asset details</h2><button type="button" id="media-close">Close</button></div>'+
    '<img id="media-image" alt=""><p id="media-details" class="admin-muted"></p><p id="media-references" class="admin-muted"></p>'+
    '<form id="media-form"><label>Alt text<input name="alt" maxlength="300"></label><label>Caption<input name="caption" maxlength="600"></label><label>Private asset URL<input id="media-url" readonly></label>'+
    '<div class="media-actions"><button type="submit">Save details</button><button type="button" id="media-copy">Copy private URL</button><a class="admin-button" id="media-download" download>Download</a><button type="button" id="media-replace">Upload replacement</button><button type="button" id="media-remove">Delete unused asset</button></div>'+
    '<p id="media-dialog-status" role="status"></p></form></dialog></main><script src="/admin/media-library.js" defer></script></html>';
}

const css=`
.media-tools,.media-actions,.media-filter{display:flex;align-items:center;gap:.65rem;flex-wrap:wrap}
.media-tools{padding:.75rem}
.media-filter{margin-top:.95rem;align-items:flex-end}
.media-filter label,#media-form label{display:grid;min-width:0;gap:.35rem;font-size:.88rem}
.media-filter label:first-child{flex:1 1 14rem}
.media-filter input,.media-filter select,#media-form input{width:100%;min-width:0}
.media-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,12rem),1fr));gap:.7rem}
.media-entry{display:grid;gap:.6rem;border:1px solid var(--admin-border);border-radius:var(--admin-radius-panel);background:var(--admin-panel);padding:.7rem}
.media-entry img{width:100%;height:9rem;object-fit:contain;background:var(--admin-field);border-radius:var(--admin-radius)}
.media-entry button{text-align:left}
.media-entry p{margin:0}
.media-list{display:grid;gap:.5rem}
.media-list .media-entry{grid-template-columns:4.5rem minmax(0,1fr) auto;align-items:center}
.media-list .media-entry img{height:3.5rem}
#media-dialog img{display:block;width:100%;max-height:15rem;object-fit:contain;background:var(--admin-field);border-radius:var(--admin-radius)}
#media-form{display:grid;gap:.65rem}
@media(max-width:520px){.media-list .media-entry{grid-template-columns:3.5rem minmax(0,1fr)}.media-list .media-entry>p{grid-column:2}}
`;

export const mediaLibraryScript=String.raw`
(() => {
  const q=id=>document.getElementById('media-'+id);
  const form=q('form');
  const dialog=q('dialog');
  let assets=[],active,opener,busy=false;
  const refs=item=>item.projects+item.articles+item.revisions+item.seo+Number(item.published);
  const size=item=>Math.ceil(item.size/1024)+' KiB · '+item.width+' × '+item.height+' · PNG';
  const path=item=>'/api/media/'+item.id;
  const node=(tag,text,className)=>{
    const el=document.createElement(tag);
    if(text!==undefined)el.textContent=text;
    if(className)el.className=className;
    return el;
  };
  async function csrf(){
    const response=await fetch('/auth/session');
    const token=response.headers.get('X-CSRF-Token');
    if(!response.ok||!token)throw Error('Sign in again to update the media library.');
    return token;
  }
  function show(item,button){
    active=item;opener=button;
    q('title').textContent=item.name;
    q('image').src=path(item);q('image').alt=item.alt;
    q('details').textContent=size(item)+' · Uploaded '+new Date(item.created*1000).toLocaleDateString();
    q('references').textContent=refs(item)?item.projects+' project drafts · '+item.articles+' article drafts · '+item.revisions+' article revisions · '+item.seo+' SEO drafts'+(item.published?' · Published asset':''):'No recorded draft references.';
    form.elements.alt.value=item.alt;form.elements.caption.value=item.caption;
    q('url').value=new URL(path(item),location.origin).href;
    q('download').href=path(item);q('download').download=item.name;
    q('remove').disabled=refs(item)>0;
    q('dialog-status').textContent='';
    dialog.showModal();
  }
  function render(){
    const query=q('search').value.trim().toLowerCase();
    const usage=q('usage').value;
    const items=assets.filter(item=>[item.name,item.alt,item.caption].join(' ').toLowerCase().includes(query)&&
      (!usage||(usage==='used'?refs(item)>0:refs(item)===0)));
    const wrapper=node('div',undefined,q('view').value==='list'?'media-list':'media-grid');
    for(const item of items){
      const card=node('article',undefined,'media-entry');
      const img=node('img');img.src=path(item);img.alt=item.alt;img.loading='lazy';
      const open=node('button',item.name);open.type='button';open.onclick=()=>show(item,open);
      card.append(img,open,node('p',size(item)+' · '+(refs(item)?'Referenced':'Unused'),'admin-muted'));
      wrapper.append(card);
    }
    q('items').replaceChildren(wrapper);
    q('status').textContent=items.length?items.length+' shown · '+assets.length+' / 20 stored':'No images match this view.';
  }
  async function refresh(){
    const response=await fetch('/api/media/library');
    if(!response.ok)throw Error('Media library is unavailable.');
    assets=(await response.json()).items;render();
  }
  q('search').oninput=render;q('usage').onchange=render;q('view').onchange=render;
  q('file').onchange=()=>{q('upload').disabled=!q('file').files.length;};
  q('upload').onclick=async()=>{
    const file=q('file').files[0];
    if(!file||busy)return;
    busy=true;q('upload').disabled=true;q('status').textContent='Uploading…';
    try{
      const response=await fetch('/api/media',{method:'POST',headers:{'Content-Type':file.type,'X-Media-Name':file.name,'X-CSRF-Token':await csrf()},body:file});
      if(!response.ok)throw Error((await response.text()).slice(0,200));
      q('file').value='';
      await refresh();
    }catch(error){q('status').textContent=error.message;}
    finally{busy=false;q('upload').disabled=!q('file').files.length;}
  };
  q('close').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>opener?.focus());
  q('copy').onclick=async()=>{
    try{
      await navigator.clipboard.writeText(q('url').value);
      q('dialog-status').textContent='Private asset URL copied.';
    }catch{q('url').focus();q('url').select();q('dialog-status').textContent='The private URL is selected. Copy it from the field.';}
  };
  q('replace').onclick=()=>{
    dialog.close();
    q('status').textContent='Upload the replacement, then select it in the draft that uses this image.';
    requestAnimationFrame(()=>q('file').focus());
  };
  async function change(action){
    if(busy||!active)return;
    if(action==='remove'&&!window.confirm('Delete this unused private image?'))return;
    busy=true;
    const previous=active;
    try{
      const response=await fetch(path(active)+'/manage',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':await csrf()},body:JSON.stringify({
        action,revision:active.revision,confirm:action==='remove'?active.id:undefined,alt:form.elements.alt.value,caption:form.elements.caption.value,
      })});
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw Error(result.error||'Media update failed.');
      await refresh();
      if(action==='remove'){dialog.close();q('status').textContent='Unused asset deleted.';}
      else {
        active=assets.find(item=>item.id===previous.id);
        q('image').alt=active.alt;
        q('dialog-status').textContent='Asset details saved.';
      }
    }catch(error){q('dialog-status').textContent=error.message;}
    finally{busy=false;}
  }
  form.onsubmit=event=>{event.preventDefault();change('save');};
  q('remove').onclick=()=>change('remove');
  refresh().catch(error=>{q('status').textContent=error.message;});
})();
`;
