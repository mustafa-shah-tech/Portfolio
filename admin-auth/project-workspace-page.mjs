import { adminIcon } from './shell.mjs';

const field = (label, name, attributes = '') => '<label>' + label + '<input name="' + name + '" ' + attributes + '></label>';
const area = (label, name, rows = 3) => '<label>' + label + '<textarea name="' + name + '" rows="' + rows + '" maxlength="8000"></textarea></label>';

export function workspaceProjectsPage() {
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Projects</title><style>' + css + '</style><main>' +
    '<div class="project-heading"><div><h1>Projects</h1><p class="admin-muted">Curated portfolio projects and private drafts.</p></div><button type="button" class="admin-primary" id="project-create">Create project</button></div>' +
    '<div class="project-filters admin-card"><label>Search projects<input type="search" id="project-query" placeholder="Search by title, slug or technology"></label>' +
    '<label>Status<select id="project-state"><option value="all">All active</option><option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select></label>' +
    '<label>Technology<select id="project-tech"><option value="">All technologies</option></select></label>' +
    '<label>Sort by<select id="project-sort"><option value="order">Display order</option><option value="updated">Last modified</option><option value="name">Title</option></select></label>' +
    '<label>View<select id="project-view" aria-label="View"><option value="table">Table</option><option value="cards">Cards</option></select></label></div>' +
    '<p role="status" id="project-list-status">Loading projects…</p><div id="project-list"></div><div id="project-pages" class="project-pages" hidden>' +
    '<button type="button" id="project-previous">Previous</button><span id="project-page-number"></span><button type="button" id="project-next">Next</button></div>' +
    '<dialog id="project-editor" aria-labelledby="project-editor-title"><div class="shell-dialog-heading"><h2 id="project-editor-title">Project details</h2><button type="button" id="project-close" aria-label="Close project editor">' + adminIcon('close') + '</button></div>' +
    '<form id="project-form"><div class="project-fields">' + field('Title','name','required maxlength="150"') + field('Slug','slug','required minlength="1" maxlength="80" pattern="[a-z0-9]+(?:-[a-z0-9]+)*"') +
    field('Category','category','required maxlength="150"') + field('Development status','status','maxlength="150"') +
    field('Display order','order','type="number" min="0" max="10000" required') + field('Brand mark','mark','maxlength="150"') +
    field('Started','started','type="date"') + field('Completed','completed','type="date"') + '</div>' +
    field('Short description','summary','maxlength="400"') + area('Full description','description',5) +
    area('Technologies (one per line)','stack') + area('Highlights (one per line)','features') +
    '<div class="project-fields">' + field('Repository URL','repoUrl','type="url" maxlength="300"') +
    field('Live demo URL','liveUrl','type="url" maxlength="8000"') + field('Release URL','releaseUrl','type="url" maxlength="8000"') +
    field('License','license','maxlength="150"') + field('Operating system','operatingSystem','maxlength="150"') +
    field('Software requirements','softwareRequirements','maxlength="1000"') + '</div><label class="project-check"><input type="checkbox" name="featured"> Featured project</label>' +
    '<details><summary>Case study</summary>' + area('Context','context') + area('Architecture','architecture') +
    area('Decisions','decision') + area('Limitations','limitations') + area('Contribution','contribution') + area('Roadmap','roadmap') + '</details>' +
    '<details><summary>Images</summary><label>Project images<select name="images" multiple size="5"></select></label><label>Featured image<select name="featuredImage"><option value="">No featured image</option></select></label><a href="/admin/media">Media library</a></details>' +
    '<details><summary>Search metadata</summary>' + field('SEO title','seoTitle','maxlength="150"') + field('SEO description','seoDescription','maxlength="400"') + '</details>' +
    '<div class="project-editor-actions"><button type="submit" id="project-save">Save draft</button><button type="button" id="project-preview">Preview</button>' +
    '<button type="button" id="project-copy">Duplicate</button><button type="button" id="project-archive">Archive</button><button type="button" id="project-restore">Restore</button><button type="button" id="project-remove">Remove private draft</button></div>' +
    '<p role="status" id="project-editor-status"></p><article id="project-preview-result" class="admin-card" hidden></article></form></dialog></main>' +
    '<script src="/admin/project-workspace.js" defer></script></html>';
}

const css = `
.project-heading,.project-pages,.project-editor-actions{display:flex;align-items:center;justify-content:space-between;gap:.65rem;flex-wrap:wrap}
.project-heading h1{margin:.2rem 0}
.project-heading p{margin:.45rem 0 1rem}
.project-filters{display:grid;gap:.7rem;grid-template-columns:minmax(10rem,1.7fr) repeat(4,minmax(5rem,1fr));padding:.85rem}
.project-filters label,#project-form label{display:grid;gap:.35rem;font-size:.87rem;min-width:0}
.project-filters :is(input,select){width:100%;min-width:0}
.project-table{border:1px solid var(--admin-border);border-radius:var(--admin-radius-panel);overflow:auto;background:var(--admin-panel)}
.project-table table{min-width:35rem;table-layout:auto}
.project-table th,.project-table td{padding:.65rem .8rem}
.project-table th{font-size:.8rem;color:var(--admin-muted)}
.project-table tr:last-child td{border-bottom:0}
.project-table button{border:0;background:transparent;text-align:left;padding-inline:0;color:var(--admin-link)}
.project-list-card{display:grid;align-content:start;gap:.6rem;padding:1rem}
.project-list-card h2,.project-list-card p{margin:0}
.project-list-card h2{font-size:1.1rem}
.project-list-card button{justify-self:start}
.project-pages{margin-top:.8rem;justify-content:center}
#project-editor{width:min(calc(100% - 1.5rem),52rem);overscroll-behavior:contain}
#project-form{display:grid;gap:.9rem}
#project-form :is(input:not([type=checkbox]), textarea, select){width:100%}
#project-form details{display:grid;border:1px solid var(--admin-border);border-radius:var(--admin-radius);padding:.7rem}
#project-form details[open] label{margin:.55rem 0}
#project-form summary{cursor:pointer;font-weight:650}
#project-form .project-check{display:flex;align-items:center;gap:.5rem;min-height:44px}
.project-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.7rem}
.project-editor-actions{justify-content:flex-start}
#project-preview-result img{max-height:16rem;object-fit:contain}
#project-preview-result p{white-space:pre-wrap}
@media(max-width:1100px){.project-filters{grid-template-columns:repeat(2,minmax(0,1fr))}.project-filters label:first-child{grid-column:1/-1}}
@media(max-width:550px){.project-table table{min-width:0}.project-table th:nth-child(n+3),.project-table td:nth-child(n+3){display:none}.project-fields{grid-template-columns:1fr}}
`;

export const projectWorkspaceScript = String.raw`
(() => {
  const q = id => document.getElementById('project-' + id);
  const dialog = q('editor');
  const form = q('form');
  const fields = name => form.elements.namedItem(name);
  const filters = ['query','state','tech','sort','view'];
  const pageSize = 8;
  const listState = { items:[], page:0 };
  const baseText = ['name','category','description','mark','status','context','architecture','decision','limitations','contribution'];
  const optional = ['roadmap','liveUrl','releaseUrl','license','operatingSystem','softwareRequirements'];
  const detailText = ['summary','repoUrl','started','completed','seoTitle','seoDescription'];
  let active, opener, dirty = false, busy = false, opening = false;
  const endpoint = '/api/project-workspace';
  const capitalize = value => value.charAt(0).toUpperCase() + value.slice(1);
  const statusText = item => [
    item.published && item.state !== 'published' && 'Published',
    capitalize(item.state),
    item.featured && 'Featured',
  ].filter(Boolean).join(' · ');
  const lines = value => value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  function element(tag, value, className) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    if (className) node.className = className;
    return node;
  }
  async function api(url, data) {
    let init;
    if (data) {
      const session = await fetch('/auth/session');
      const csrf = session.headers.get('X-CSRF-Token');
      if (!session.ok || !csrf) throw Error('Sign in again to update this project.');
      init = { method:'POST', headers:{ 'Content-Type':'application/json','X-CSRF-Token':csrf }, body:JSON.stringify(data) };
    }
    const response = await fetch(url, init);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw Error(body.error || 'Project information is unavailable.');
    return body;
  }
  function openButton(item, label) {
    const button = element('button', label);
    button.type = 'button';
    button.addEventListener('click', () => open(item.slug, button));
    return button;
  }
  function formatTime(value) {
    return value ? new Date(value * 1000).toLocaleDateString() : '—';
  }
  function renderTable(items) {
    const wrapper = element('div', undefined, 'project-table');
    const table = element('table');
    const header = table.createTHead().insertRow();
    for (const name of ['Project','Status','Repository','Live URL','Modified']) {
      const cell = element('th', name);
      cell.scope = 'col';
      header.append(cell);
    }
    const body = table.createTBody();
    for (const item of items) {
      const row = body.insertRow();
      row.insertCell().append(openButton(item, item.name));
      row.insertCell().textContent = statusText(item);
      row.insertCell().textContent = item.repository ? 'Linked' : '—';
      row.insertCell().textContent = item.live ? 'Linked' : '—';
      row.insertCell().textContent = formatTime(item.updated);
    }
    wrapper.append(table);
    return wrapper;
  }
  function renderCards(items) {
    const grid = element('div', undefined, 'admin-grid');
    for (const item of items) {
      const card = element('article', undefined, 'admin-card project-list-card');
      const section = element('p', [statusText(item), item.category].filter(Boolean).join(' · '), 'admin-muted');
      card.append(element('h2', item.name), section, element('p', (item.stack || []).join(', '), 'admin-muted'), openButton(item, 'Edit ' + item.name));
      grid.append(card);
    }
    return grid;
  }
  function render() {
    const query = q('query').value.toLowerCase().trim();
    const desired = q('state').value;
    const tech = q('tech').value;
    const sort = q('sort').value;
    const filtered = listState.items.filter(item =>
      (desired === 'all' ? item.state !== 'archived' : desired === 'published' ? item.published : item.state === desired) &&
      (!tech || (item.stack || []).includes(tech)) &&
      (!query || [item.name,item.slug,item.category,...(item.stack || [])].join(' ').toLowerCase().includes(query)));
    filtered.sort((a,b) => {
      if(sort === 'name')return a.name.localeCompare(b.name);
      if(sort === 'updated')return (b.updated || 0) - (a.updated || 0) || a.name.localeCompare(b.name);
      return a.order - b.order || a.name.localeCompare(b.name);
    });
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    listState.page = Math.min(listState.page, pages - 1);
    const visible = filtered.slice(listState.page * pageSize, (listState.page + 1) * pageSize);
    q('list-status').textContent = filtered.length ? filtered.length + (filtered.length === 1 ? ' project' : ' projects') : 'No projects match these filters.';
    q('list').replaceChildren(...(visible.length ? [q('view').value === 'cards' ? renderCards(visible) : renderTable(visible)] : []));
    q('pages').hidden = pages === 1;
    q('page-number').textContent = 'Page ' + (listState.page + 1) + ' of ' + pages;
    q('previous').disabled = listState.page === 0;
    q('next').disabled = listState.page + 1 === pages;
  }
  async function refresh() {
    listState.items = (await api(endpoint)).projects;
    const previous = q('tech').value;
    const options = Array.from(new Set(listState.items.flatMap(item => item.stack || []))).sort();
    q('tech').replaceChildren(new Option('All technologies',''), ...options.map(name => new Option(name,name)));
    if (options.includes(previous)) q('tech').value = previous;
    render();
  }
  for (const filter of filters) q(filter).addEventListener(filter === 'query' ? 'input' : 'change', () => { listState.page = 0; render(); });
  q('previous').addEventListener('click', () => { listState.page--; render(); });
  q('next').addEventListener('click', () => { listState.page++; render(); });
  form.addEventListener('input', () => { dirty = true; });
  function fill(record) {
    active = record;
    const saved = record.project;
    const metadata = record.workspace;
    for (const name of [...baseText,...optional]) fields(name).value = saved[name] ?? '';
    for (const name of detailText) fields(name).value = metadata[name] ?? '';
    fields('stack').value = (saved.stack || []).join('\n');
    fields('features').value = (saved.features || []).join('\n');
    fields('slug').value = saved.slug ?? '';
    delete fields('slug').dataset.manual;
    fields('slug').readOnly = record.revision > 0 || record.curated;
    fields('featured').checked = !!saved.featured;
    fields('order').value = metadata.order ?? listState.items.length;
    const archived = metadata.lifecycle === 'archived';
    for (const id of ['save','preview','copy','archive','restore','remove']) q(id).hidden = false;
    q('save').hidden = q('preview').hidden = archived;
    q('copy').hidden = !record.curated && !record.revision;
    q('archive').hidden = archived || (!record.curated && !record.revision);
    q('restore').hidden = !archived;
    q('remove').hidden = !archived || record.curated;
    q('editor-title').textContent = saved.name || 'Create project';
    q('preview-result').hidden = true;
    dirty = false;
  }
  function selectImages(records, selected, featured) {
    const options = fields('images');
    const single = fields('featuredImage');
    options.replaceChildren();
    single.replaceChildren(new Option('No featured image',''));
    for (const item of records) {
      options.append(new Option(item.name, item.id, false, selected.includes(item.id)));
      single.append(new Option(item.name, item.id, false, item.id === featured));
    }
  }
  async function open(slug, source) {
    if(opening || dialog.open)return;
    opening = true;
    opener = source;
    try {
      const record = slug ? await api(endpoint + '/' + encodeURIComponent(slug)) :
        { project:{ status:'Draft' },workspace:{ lifecycle:'active',images:[] },revision:0,curated:false };
      fill(record);
      const selected = record.workspace.images || [];
      selectImages(selected.map(id => ({ id,name:'Previously selected image' })),selected,record.workspace.featuredImage);
      dialog.showModal();
      fields('name').focus();
      q('editor-status').textContent = record.curated ? 'Edits are saved as a private draft. The public URL is preserved.' : '';
      try {
        const media = (await api('/api/media')).items;
        if(dialog.open && active === record)selectImages(media,selected,record.workspace.featuredImage);
      } catch {}
    } catch (error) { q('list-status').textContent = error.message; }
    finally { opening = false; }
  }
  q('create').addEventListener('click', () => open('',q('create')));
  function discardAllowed() { return !dirty || window.confirm('Discard your unsaved project changes?'); }
  q('close').addEventListener('click', () => { if(discardAllowed())dialog.close(); });
  dialog.addEventListener('cancel', event => { if(!discardAllowed())event.preventDefault(); });
  dialog.addEventListener('close', () => { dirty = false; opener?.focus(); });
  window.addEventListener('beforeunload', event => { if(dirty){event.preventDefault();event.returnValue='';} });
  fields('name').addEventListener('input', () => {
    if(!fields('slug').readOnly && !fields('slug').dataset.manual) {
      fields('slug').value = fields('name').value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80).replace(/-$/,'');
    }
  });
  fields('slug').addEventListener('input', () => { fields('slug').dataset.manual = 'yes'; });
  q('copy').addEventListener('click', () => {
    if(!discardAllowed()) return;
    const metadata = { ...active.workspace,lifecycle:'active' };
    fill({ project:{ ...active.project,slug:active.project.slug.slice(0,75).replace(/-$/,'') + '-copy',name:active.project.name + ' copy' },workspace:metadata,revision:0,curated:false });
    fields('slug').dataset.manual = 'yes';
    for(const option of fields('images').options) option.selected = metadata.images.includes(option.value);
    fields('featuredImage').value = metadata.featuredImage;
    dirty = true;
    fields('slug').focus();
  });
  function bodyFor(action) {
    const body = { action, revision:active.revision };
    if(action === 'save' || action === 'preview') {
      const project = Object.fromEntries(baseText.map(name => [name,fields(name).value.trim()]).filter(([, value]) => value !== ''));
      for(const name of optional) project[name] = fields(name).value.trim() || null;
      project.stack = lines(fields('stack').value);
      project.features = lines(fields('features').value);
      project.featured = fields('featured').checked;
      const details = Object.fromEntries(detailText.map(name => [name,fields(name).value.trim()]));
      details.order = Number(fields('order').value);
      details.images = Array.from(fields('images').selectedOptions,option => option.value);
      details.featuredImage = fields('featuredImage').value;
      Object.assign(body,{project,details});
    }
    if(action === 'remove')body.confirm = active.project.slug;
    return body;
  }
  function preview(data) {
    const panel = q('preview-result');
    const { project, workspace } = data;
    panel.replaceChildren(element('h3',project.name),element('p',workspace.summary),element('p',project.description),element('p',project.stack.join(' · '),'admin-muted'));
    if(workspace.featuredImage) {
      const image = element('img');
      image.alt = project.name;
      image.src = '/api/media/' + encodeURIComponent(workspace.featuredImage);
      panel.append(image);
    }
    const points = element('ul');
    for(const point of project.features || [])points.append(element('li',point));
    if(points.children.length)panel.append(points);
    panel.hidden = false;
  }
  async function mutate(action) {
    if(busy)return;
    if(['preview','save'].includes(action) && !form.reportValidity())return;
    if(!['preview','save'].includes(action) && !discardAllowed())return;
    if(action === 'remove' && !window.confirm('Remove this archived private draft? Its slug will stay reserved.'))return;
    busy = true;
    const buttons = Array.from(form.querySelectorAll('button'));
    for(const button of buttons)button.disabled = true;
    const status = q('editor-status');
    status.textContent = 'Working…';
    try {
      const slug = fields('slug').value;
      const data = await api(endpoint + '/' + encodeURIComponent(slug),bodyFor(action));
      if(action === 'preview') { preview(data); status.textContent = 'Preview ready.'; return; }
      dirty = false;
      if(action === 'remove')dialog.close();
      else { fill(data); status.textContent = action === 'save' ? 'Private draft saved.' : action === 'archive' ? 'Project archived in the workspace.' : 'Draft restored.'; }
      await refresh();
    } catch(error) { status.textContent = error.message; }
    finally {
      busy = false;
      for(const button of buttons)button.disabled = false;
    }
  }
  form.addEventListener('submit',event=>{event.preventDefault();mutate('save');});
  for(const action of ['preview','archive','restore','remove'])q(action).addEventListener('click',()=>mutate(action));
  refresh().then(() => {
    const params = new URLSearchParams(location.search);
    const entry = params.get('entry');
    if (entry) open(entry,q('create'));
    else if (params.get('create') === '1') open('',q('create'));
  }).catch(error => { q('list-status').textContent = error.message; });
})();
`;
