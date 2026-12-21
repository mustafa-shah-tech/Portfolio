import { catalog, escapeHtml } from './projects.mjs';
import { seoPages } from './seo-workspace.mjs';

export function contentPublishingPanel(enabled){
  const options=seoPages.map(({id,label})=>'<option value="'+escapeHtml(id)+'">'+escapeHtml(label)+'</option>').join('');
  const projects=catalog.map(({slug,name})=>'<option value="'+escapeHtml(slug)+'">'+escapeHtml(name)+'</option>').join('');
  return '<section class="admin-card" id="content-publication" data-enabled="'+String(enabled)+'"><h2>Portfolio content</h2>'+
    '<p>Review saved drafts and approve a pull request for the exact changes.</p>'+
    (enabled?'':'<p>Repository-scoped publishing credentials are required.</p>')+
    '<fieldset><legend>Saved drafts</legend><label><input type="checkbox" name="content-target" value="profile"> About biography</label>'+
    '<label><input type="checkbox" name="content-target" value="skills"> Skills</label>'+
    '<label><input type="checkbox" name="content-target" value="certificates"> Certificates</label>'+
    '<label><input type="checkbox" name="content-target" value="history"> Experience and education</label>'+
    '<label><input type="checkbox" name="content-target" value="cv"> CV narrative and sections</label>'+
    '<label><input type="checkbox" name="content-target" value="contact"> Website and downloadable CV contact</label>'+
    '<label>Project drafts <select id="content-projects" multiple size="4">'+projects+'</select></label>'+
    '<label>Old project slug <input id="content-project-alias" type="text" maxlength="80"></label>'+
    '<label>Redirect to a live project <select id="content-project-redirect"><option value="">Choose a destination</option>'+projects+'</select></label>'+
    '<label>Article drafts <select id="content-articles" multiple size="4"></select></label>'+
    '<label>Unpublish a live article <select id="content-retire"><option value="">Keep all live articles</option></select></label>'+
    '<label>Redirect its old URL <select id="content-redirect"><option value="">Leave the old URL unpublished</option></select></label>'+
    '<label>Private images to make public <select id="content-media" multiple size="4"></select></label>'+
    '<label>SEO pages <select id="content-seo" multiple size="4">'+options+'</select></label></fieldset>'+
    '<button type="button" id="content-review" disabled>Review selected drafts</button>'+
    '<details id="content-diff" hidden><summary>Exact repository changes</summary><p id="content-path"></p><h3>Before</h3><pre id="content-before"></pre><h3>After</h3><pre id="content-after"></pre></details>'+
    '<label><input type="checkbox" id="content-approve" disabled> I approve these exact changes in a pull request.</label>'+
    '<button type="button" id="content-submit" disabled>Create content pull request</button><p id="content-status" role="status"></p>'+
    '<h3>Publication history</h3><ul id="content-history"></ul><p id="content-history-status" role="status">Loading publication history…</p>'+
    '</section><script src="/admin/content-publishing.js" defer></script>';
}

export const contentPublishingScript=String.raw`
(() => {
  const q=id=>document.getElementById('content-'+id);
  const root=q('publication');
  const enabled=root.dataset.enabled==='true';
  let review=null,busy=false,csrf='';
  const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  const link=(text,href)=>Object.assign(node('a',text),{href});
  async function request(action,body){
    const response=await fetch('/api/content-publish/'+action,body?{
      method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body),
    }:{});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(data.message||'Publication request failed.');
    return data;
  }
  function controls(){
    q('review').disabled=!csrf||busy;
    q('approve').disabled=!review||busy;
    q('submit').disabled=busy||!review||!q('approve').checked;
  }
  function clear(){
    review=null;q('approve').checked=false;q('diff').hidden=true;
  }
  async function loadReview(body){
    if(busy||!csrf)return;
    clear();busy=true;controls();
    q('status').textContent='Reading saved drafts and repository source…';
    try{
      review=await request('review',body);
      q('path').textContent=review.path;
      q('before').textContent=review.before;
      q('after').textContent=review.after;
      q('diff').hidden=false;q('diff').open=true;
      q('status').textContent='Review ready. Approval expires in five minutes.';
    }catch(error){q('status').textContent=error.message;}
    finally{busy=false;controls();}
  }
  async function history(){
    try{
      const {items}=await request('history');
      q('history').replaceChildren();
      for(const item of items){
        const row=node('li',new Date(item.created*1000).toLocaleString()+' · '+item.kind+' · '+(item.verified?'Verified '+new Date(item.verified*1000).toLocaleString():item.state)+' ');
        row.append(link(item.url?'Pull request':'Publication branch',item.url||item.branchUrl));
        if(item.url&&enabled){
          const check=node('button','Check release');
          check.disabled=!csrf;
          check.type='button';check.onclick=async()=>{
            const result=node('p','Checking GitHub and public hosts…');
            check.disabled=true;row.append(result);
            try{
              const info=await request('verify',{id:item.id});
              result.textContent=[info.pullRequest,info.commit,info.workflow ? 'CI '+(info.workflow.conclusion||info.workflow.status) : 'CI unavailable',
                ...(info.hosts||[]).map(host=>new URL(host.url).hostname+' '+host.status)].filter(Boolean).join(' · ');
              if(info.workflow)result.append(' ',link('Workflow',info.workflow.url));
              if(info.verified)result.append(' · Verified on both public hosts');
            }catch(error){result.textContent=error.message;}
            finally{check.disabled=false;}
          };
          const rollback=node('button','Review rollback');
          rollback.type='button';rollback.onclick=()=>loadReview({rollback:item.id});
          row.append(check,rollback);
        }
        q('history').append(row);
      }
      q('history-status').textContent=items.length?'':'No content publications recorded.';
    }catch(error){q('history-status').textContent=error.message;}
  }
  q('approve').onchange=controls;
  q('review').onclick=()=>{
    const chosen=Array.from(root.querySelectorAll('[name=content-target]:checked'),input=>({module:input.value}));
    chosen.push(...Array.from(q('projects').selectedOptions,option=>({module:'projects',page:option.value})));
    if(q('project-alias').value)chosen.push({module:'projectRedirects',page:q('project-alias').value.trim(),redirect:q('project-redirect').value});
    chosen.push(...Array.from(q('articles').selectedOptions,option=>({module:'articles',page:option.value})));
    if(q('retire').value)chosen.push({module:'articleRetirements',page:q('retire').value,redirect:q('redirect').value||null});
    chosen.push(...Array.from(q('media').selectedOptions,option=>({module:'media',page:option.value})));
    chosen.push(...Array.from(q('seo').selectedOptions,option=>({module:'seo',page:option.value})));
    if(!chosen.length){q('status').textContent='Choose at least one saved draft.';return;}
    loadReview({targets:chosen});
  };
  q('submit').onclick=async()=>{
    if(busy||!review||!q('approve').checked)return;
    busy=true;controls();
    try{
      const result=await request('submit',{id:review.id,approved:true});
      q('status').textContent=result.message;
      q('status').append(' ',link('Open pull request',result.pullRequestUrl));
    }catch(error){q('status').textContent=error.message;}
    finally{clear();busy=false;controls();await history();}
  };
  if(!enabled)history();
  fetch('/api/project-workspace').then(async response=>{
    if(!response.ok)return;
    const {projects}=await response.json();
    const select=q('projects');
    const selected=new Set(Array.from(select.selectedOptions,option=>option.value));
    select.replaceChildren(...projects.filter(item=>item.state==='draft').map(item=>new Option(item.name+(item.published?'':' · New project'),item.slug,false,selected.has(item.slug))));
    q('project-redirect').append(...projects.filter(item=>!item.published&&item.state==='draft')
      .map(item=>new Option(item.name+' · Publish in this review',item.slug)));
  }).catch(()=>{});
  fetch('/api/article-workspace').then(async response=>{
    if(!response.ok)return;
    const {articles}=await response.json();
    q('articles').replaceChildren(...articles.filter(item=>item.revision>0&&!item.archived)
      .map(item=>new Option(item.title+(item.published?'':' · New article'),item.slug)));
    q('retire').append(...articles.filter(item=>item.published).map(item=>new Option(item.title,item.slug)));
    q('redirect').append(...articles.filter(item=>item.published||(item.revision>0&&!item.archived))
      .map(item=>new Option(item.published?item.title:item.title+' · Publish in this review',item.slug)));
  }).catch(()=>{});
  fetch('/api/media/library').then(async response=>{
    if(!response.ok)return;
    const {items}=await response.json();
    q('media').replaceChildren(...items.filter(item=>item.alt&&item.size<=32768).map(item=>new Option(item.name,item.id)));
  }).catch(()=>{});
  if(enabled)fetch('/auth/session').then(response=>{
    if(!response.ok)throw Error('Sign in again to review drafts.');
    csrf=response.headers.get('X-CSRF-Token')||'';
    controls();
  }).catch(error=>{q('status').textContent=error.message;}).finally(history);
})();
`;
