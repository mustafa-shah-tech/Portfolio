import { escapeHtml } from './projects.mjs';
import { experience } from '../src/data/profile.ts';
import { adminIcon } from './shell.mjs';

const draftModules = [
  { module: 'Project', table: 'project_drafts', path: '/admin/projects', key: 'slug' },
  { module: 'Article', table: 'blog_drafts', path: '/admin/blog', key: 'slug' },
  { module: 'Profile', table: 'profile_drafts', path: '/admin/profile' },
  { module: 'Skills', table: 'skills_drafts', path: '/admin/skills' },
  { module: 'Experience and education', table: 'history_drafts', path: '/admin/history' },
  { module: 'Certificates', table: 'certificates_drafts', path: '/admin/certificates' },
  { module: 'CV', table: 'cv_drafts', path: '/admin/cv' },
  { module: 'Contact', table: 'contact_drafts', path: '/admin/contact' },
  { module: 'SEO', table: 'seo_drafts', path: '/admin/seo' },
  { module: 'SEO', table: 'seo_page_drafts', path: '/admin/seo', key: 'page' },
  { module: 'Media', table: 'media_drafts', path: '/admin/media', time: 'created' },
];

const recentLimit = 6;

async function readDraftActivity(sql, owner, batch) {
  const statements = draftModules.map(({ table, key = 'NULL', time = 'updated' }) => {
    const filter = ' FROM ' + table + ' WHERE subject=?' +
      (table === 'project_drafts' ? " AND COALESCE(json_extract(payload,'$.workspace.lifecycle'),'active')<>'removed'" : '');
    return sql('WITH latest AS (SELECT ' + key + ' AS entry,' + time + ' AS updated' + filter +
      ' ORDER BY updated DESC,entry LIMIT ?), totals AS (SELECT COUNT(*) AS total' + filter +
      ') SELECT total,entry,updated FROM totals LEFT JOIN latest ON TRUE', owner, recentLimit, owner);
  });
  // D1 limits compound SELECT statements. Batch bounded, independent reads in one round trip.
  const results = await (batch ? batch(statements) : Promise.all(statements.map(statement => statement.all())));
  const counts = new Map();
  const recent = [];
  for (const [index, { module, path }] of draftModules.entries()) {
    const { results: rows } = results[index];
    counts.set(module, (counts.get(module) ?? 0) + rows[0].total);
    for (const { entry, updated } of rows) {
      if (updated === null) continue;
      recent.push({ module, entry, updated, path: path + (entry ? '?entry=' + encodeURIComponent(entry) : '') });
    }
  }
  recent.sort((left, right) => right.updated - left.updated || left.module.localeCompare(right.module) ||
    (left.entry ?? '').localeCompare(right.entry ?? ''));
  return {
    drafts: { projects: counts.get('Project'), articles: counts.get('Article'), total: [...counts.values()].reduce((sum, count) => sum + count, 0) },
    recent: recent.slice(0, recentLimit),
  };
}

export async function dashboardActivity(sql, owner, config, now) {
  const read = async (section, operation) => {
    try { return await operation(); }
    catch {
      config.onReadFailure?.(section);
      return null;
    }
  };
  const [draftActivity, publications, security] = await Promise.all([
    read('drafts', () => readDraftActivity(sql, owner, config.batch)),
    config.hosted ? read('publications', () => sql(
      "WITH legacy AS (SELECT COUNT(CASE WHEN verified IS NULL AND state IN ('pending','submitted','uncertain') THEN 1 END) AS pending," +
      ' COUNT(CASE WHEN verified>=? THEN 1 END) AS recent FROM hosted_publications WHERE subject=?),' +
      " reviewed AS (SELECT COUNT(CASE WHEN verified IS NULL AND state IN ('pending','submitted','uncertain') THEN 1 END) AS pending," +
      ' COUNT(CASE WHEN verified>=? THEN 1 END) AS recent FROM content_publications WHERE subject=?)' +
      ' SELECT legacy.pending+reviewed.pending AS pending,legacy.recent+reviewed.recent AS recent FROM legacy CROSS JOIN reviewed',
      now - 30 * 24 * 3600, owner, now - 30 * 24 * 3600, owner,
    ).first()) : null,
    config.audit ? read('security', async () => (await sql(
      'SELECT action,status,created FROM audit_events WHERE subject=? ORDER BY id DESC LIMIT 5', owner,
    ).all()).results) : null,
  ]);
  return {
    drafts: draftActivity?.drafts ?? null,
    recent: draftActivity?.recent ?? null,
    publications,
    security,
    integrations: { publishing: config.publishing, recovery: config.recovery, google: config.google, audit: config.audit },
  };
}

const metrics = [
  ['Published projects', 'projects', 'folder'], ['Featured projects', 'featuredProjects', 'folder'],
  ['Published articles', 'articles', 'book'], ['Skills', 'skills', 'code'],
  ['Certificates', 'certificates', 'certificate'], ['Education', 'education', 'file'],
  ['Experience', 'experience', 'history'],
];
const actions = [
  ['Create project','/admin/projects?create=1','folder'], ['Create article','/admin/blog?create=1','book'],
  ['Edit profile','/admin/profile','user'], ['Add certificate draft','/admin/certificates','certificate'],
  ['Update CV','/admin/cv','file'], ['Add media','/admin/media','image'], ['Review drafts','#dash-drafts','folder'],
  ['Open portfolio','https://mustafa-shah-tech.github.io/Portfolio/','external'],
];
const loading = '<span class="dash-placeholder" aria-hidden="true"></span><span class="dash-status">Loading…</span>';
const retry = key => '<button class="admin-button dash-retry" type="button" id="dash-retry-' + key + '" hidden>Retry</button>';

export function dashboardPage(counts, { hosted, audit, date }) {
  const displayDate = new Intl.DateTimeFormat('en-PK', { dateStyle: 'full', timeZone: 'Asia/Karachi' }).format(date);
  const values = { ...counts, experience: Object.keys(experience).length };
  const cards = metrics.map(([label, key, icon]) =>
    '<article class="dash-metric"><div>' + adminIcon(icon) + '<span>' + label + '</span></div><strong>' +
    escapeHtml(values[key] ?? 'Unavailable') + '</strong></article>').join('');
  const quickActions = actions.map(([label, path, icon]) =>
    '<a class="admin-button" href="' + path + '">' + adminIcon(icon) + escapeHtml(label) + '</a>').join('');
  const security = audit ? '<section class="dash-panel"><div class="dash-heading"><h2>Security activity</h2><a href="/admin/audit">Audit log</a></div><div id="dash-security" aria-live="polite">' + loading + '</div>' + retry('security') + '</section>' : '';
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Portfolio dashboard</title><style>' + dashboardCss + '</style><main>' +
    '<div class="dash-hero"><div><h1>Portfolio dashboard</h1><time id="dash-date" datetime="' + date.toISOString() + '">' + escapeHtml(displayDate) + '</time></div>' +
    '<span class="admin-badge" data-state="success">Owner session active</span></div>' +
    '<div class="dash-heading dash-content-heading"><h2>Published content</h2><span class="admin-muted">Curated portfolio</span></div><div class="dash-metrics">' + cards + '</div>' +
    '<div class="dash-columns"><div class="dash-stack">' +
    '<section class="dash-panel" id="dash-drafts"><div class="dash-heading"><h2>Drafts and publishing</h2><a href="/admin/publish">Publishing</a></div>' +
    '<dl class="dash-draft-counts" aria-live="polite">' +
    [['projects','Project drafts'],['articles','Article drafts'],['total','Private records'],
      ...(hosted ? [['pending','Pending publications'],['published','Verified in 30 days']] : [])].map(([key,label]) =>
      '<div><dt>' + label + '</dt><dd id="dash-' + key + '">' + loading + '</dd></div>').join('') + '</dl>' +
    '<h3>Recent changes</h3><div id="dash-recent" aria-live="polite">' + loading + '</div>' + retry('drafts') + '</section>' +
    '<section class="dash-panel"><div class="dash-heading"><h2>Deployment overview</h2><a href="/admin/deployments">Deployment records</a></div><div id="dash-deployments" aria-live="polite">' + loading + '</div>' + retry('deployments') + '<div id="dash-live" aria-live="polite">' + loading + '</div>' + retry('live') + '</section>' +
    '</div><div class="dash-stack"><section class="dash-panel"><h2>Quick actions</h2><div class="dash-actions">' + quickActions + '</div></section>' +
    security + '<section class="dash-panel"><h2>System and integrations</h2><div id="dash-integrations" aria-live="polite">' + loading + '</div>' + retry('integrations') + '</section>' +
    '<section class="dash-panel"><div class="dash-heading"><h2>Website analytics</h2><a href="/admin/analytics">Analytics</a></div><div id="dash-analytics" aria-live="polite">' + loading + '</div>' + retry('analytics') + '</section>' +
    '</div></div></main><script src="/admin/dashboard.js" defer></script></html>';
}

const dashboardCss = `
.dash-hero {
  display:flex;align-items:center;justify-content:space-between;gap:.6rem;flex-wrap:wrap;
  padding:clamp(.85rem,2vw,1.25rem);border:1px solid var(--admin-border);border-radius:var(--admin-radius-panel);
  background:radial-gradient(ellipse at right top,var(--admin-selected),transparent 70%),var(--admin-panel);
}
.dash-hero time{color:var(--admin-muted);font-size:.86rem}
.dash-hero h1{margin:0 0 .15rem;font-size:clamp(1.55rem,3vw,2.25rem)}
.dash-heading{display:flex;align-items:baseline;justify-content:space-between;gap:.65rem;flex-wrap:wrap}
.dash-heading h2,.dash-panel h2{margin:0;font-size:1.05rem}
.dash-heading a,.dash-content-heading span{font-size:.84rem}
.dash-content-heading{margin:1rem 0 .55rem}
.dash-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,8.5rem),1fr));gap:.65rem}
.dash-metric,.dash-panel{border:1px solid var(--admin-border);border-radius:var(--admin-radius-panel);background:var(--admin-panel)}
.dash-metric{padding:.65rem .75rem}
.dash-metric div{display:flex;gap:.55rem;align-items:center;color:var(--admin-muted);font-size:.8rem}
.dash-metric svg{flex:none;color:var(--admin-link);width:1rem;height:1rem}
.dash-metric strong{display:block;margin-top:.2rem;font-size:1.4rem;font-weight:650;font-variant-numeric:tabular-nums}
.dash-columns{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:1rem;margin-top:1rem}
.dash-stack{display:grid;align-content:start;gap:1rem}
.dash-panel{padding:clamp(.8rem,1.5vw,1.1rem)}
.dash-panel h3{margin:1rem 0 .5rem;font-size:.92rem}
.dash-actions{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.9rem}
.dash-actions .admin-button{font-size:.85rem}
.dash-actions svg{width:1rem;height:1rem;flex:none}
.dash-draft-counts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,7.5rem),1fr));gap:.65rem}
.dash-draft-counts div{border:1px solid var(--admin-border);border-radius:var(--admin-radius);padding:.65rem}
.dash-draft-counts dt{color:var(--admin-muted);font-size:.77rem}
.dash-draft-counts dd{margin:0;font-size:1.18rem;font-weight:630}
.dash-list{list-style:none;padding:0;margin:.5rem 0 0}
.dash-list li{display:flex;justify-content:space-between;align-items:baseline;gap:.6rem;flex-wrap:wrap;padding:.58rem 0;border-bottom:1px solid var(--admin-border);font-size:.85rem}
.dash-list li:last-child{border-bottom:0}
.dash-list time,.dash-list li > span:last-child{color:var(--admin-muted);font-size:.8rem}
.dash-placeholder{display:inline-block;background:var(--admin-hover);border:1px solid var(--admin-border);border-radius:.25rem;width:min(48%,9rem);height:.85rem}
.dash-draft-counts .dash-placeholder{width:2.5ch}
.dash-status{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.dash-retry{margin-top:.5rem}
.dash-retry[hidden]{display:none}
#dash-drafts{scroll-margin-top:5rem}
@media(max-width:1040px){.dash-columns{grid-template-columns:1fr}}
`;

export const dashboardScript = `
(() => {
  const q = id => document.getElementById('dash-' + id);
  const date = new Date();
  q('date').dateTime = date.toISOString();
  q('date').textContent = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(date);
  const time = seconds => new Date(seconds * 1000).toLocaleString();
  const text = value => Object.assign(document.createElement('span'), { textContent: value });
  const link = (label, path) => Object.assign(document.createElement('a'), { textContent: label, href: path });
  function message(target, value) {
    const note = Object.assign(document.createElement('p'), { className: 'admin-muted', textContent: value });
    q(target)?.replaceChildren(note);
  }
  function rows(target, items, empty) {
    if (!q(target)) return;
    if (!items.length) { message(target, empty); return; }
    const list = Object.assign(document.createElement('ul'), { className: 'dash-list' });
    for (const [left, right] of items) {
      const row = document.createElement('li');
      row.append(left, text(right));
      list.append(row);
    }
    q(target).replaceChildren(list);
  }
  async function load(path) {
    const response = await fetch(path);
    if (response.status === 401) throw Error('Session expired. Sign in again.');
    if (!response.ok) throw Error('Data unavailable');
    return response.json();
  }
  const countKeys = ['projects','articles','total','pending','published'];
  const activityGroups = ['drafts','security','integrations'];
  const failed = 'This information could not be loaded.';
  const stateLabel = {empty:'No records',failed:'Check failed',unconfigured:'Requires configuration',unavailable:'Unavailable'};
  const retryButton = (group, show) => { const button=q('retry-'+group); if(button)button.hidden=!show; };
  function loading(target) {
    const node=q(target);
    if(!node)return;
    const bar=Object.assign(document.createElement('span'),{className:'dash-placeholder'});
    bar.setAttribute('aria-hidden','true');
    const status=Object.assign(text('Loading…'),{className:'dash-status'});
    node.replaceChildren(bar,status);
  }
  async function loadActivity() {
   for(const group of activityGroups)retryButton(group,false);
   for(const target of [...countKeys,'recent','security','integrations'])loading(target);
   try {
    const data=await load('/api/admin-dashboard');
    const counts={...data.drafts,pending:data.publications?.pending,published:data.publications?.recent};
    for(const key of countKeys)if(q(key))q(key).textContent=counts[key]??'Unavailable';
    if(data.recent===null)message('recent',failed);
    else rows('recent', data.recent.map(item => [link(item.entry ? item.module + ' · ' + item.entry : item.module, item.path), time(item.updated)]), 'No private changes yet.');
    retryButton('drafts',data.drafts===null||(q('pending')&&data.publications===null));
    if(data.security===null&&q('security')){message('security',failed);retryButton('security',true);}
    else rows('security', (data.security || []).map(item => [text(item.action.replaceAll(':', ' / ') + ' · ' + item.status), time(item.created)]), 'No recorded security activity.');
    const integrations = { publishing: 'GitHub publishing', recovery: 'Recovery email', google: 'Google sign-in', audit: 'Security audit' };
    rows('integrations', Object.entries(data.integrations).map(([key, enabled]) => [
      text(integrations[key]), key === 'audit' ? (enabled ? 'Enabled' : 'Disabled') : (enabled ? 'Configured' : 'Requires configuration'),
    ]));
   }catch(error){
    for(const key of countKeys)if(q(key))q(key).textContent='Unavailable';
    for(const key of ['recent','security','integrations'])message(key,error.message.startsWith('Session expired')?error.message:failed);
    for(const group of activityGroups)retryButton(group,true);
   }
  }
  for(const group of activityGroups)q('retry-'+group)?.addEventListener('click',loadActivity);
  loadActivity();
  function dataPanel(target,path,render) {
    const loadPanel=async event=>{
      retryButton(target,false);
      loading(target);
      try{
        const endpoint=new URL(path,location.origin);
        if(event)endpoint.searchParams.set('retry','1');
        const shouldRetry=render(await load(endpoint));
        retryButton(target,Boolean(shouldRetry));
      }
      catch(error){message(target,error.message.startsWith('Session expired')?error.message:failed);retryButton(target,true);}
    };
    q('retry-'+target).addEventListener('click',loadPanel);
    loadPanel();
  }
  dataPanel('deployments','/api/overview',({ deployments }) => {
    const labels = { githubPages: 'GitHub Pages workflow', productionQA: 'Production QA workflow' };
    rows('deployments', Object.entries(labels).map(([key,label]) => {
      const record=deployments[key];
      const detail=record.state==='available' ? [
        record.conclusion??record.status,record.updatedAt?new Date(record.updatedAt).toLocaleString():'GitHub status badge',
      ].join(' · ') : stateLabel[record.state];
      return [record.url?link(label,record.url):text(label),detail];
    }));
    return Object.keys(labels).some(key=>deployments[key].state==='unavailable');
  });
  dataPanel('live','/api/live-monitor',({health,deployments})=>{
    rows('live',[
      ...health.map(site=>[link(site.name,site.url),site.state==='available'?'HTTP '+site.status+' · '+(site.canonicalVerified?'Canonical verified':'Canonical unverified'):
        (stateLabel[site.state]??'Unavailable')+(site.status?' · HTTP '+site.status:'')+
        (site.external?' · '+site.external.source+' '+(site.external.status?'HTTP '+site.external.status:'unavailable')+' at '+new Date(site.external.checkedAt).toLocaleString():'')]),
      ...deployments.map(worker=>[text(worker.name),worker.state==='available'?'Active since '+new Date(worker.deployedAt).toLocaleString():
        worker.state==='unconfigured'?'Read-only token required':stateLabel[worker.state]??'Unavailable']),
    ]);
    return [...health,...deployments].some(record=>['unavailable','failed'].includes(record.state));
  });
  dataPanel('analytics','/api/reporting?days=7',({ website,search }) => {
    const summary=website.state==='available'&&website.current.length?new Intl.NumberFormat().format(website.current.reduce((sum,day)=>sum+day.pageViews,0))+' page views in 7 days':
      ({available:'No current-period records',empty:'No records',unconfigured:'Requires configuration',unavailable:'Unavailable'})[website.state];
    rows('analytics', [
      [text('Website traffic'), summary],
      [text('Search performance'), search.state === 'available' ? 'Available' : stateLabel[search.state]??'Unavailable'],
    ]);
    return [website,search].some(record=>['failed','unavailable'].includes(record.state));
  });
})();
`;
