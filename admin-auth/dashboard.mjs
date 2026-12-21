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

const draftRows = draftModules.map(({ module, table, key, time }) =>
  "SELECT '" + module + "' AS module," + (key || 'NULL') + ' AS entry,' + (time || 'updated') +
  ' AS updated FROM ' + table + ' WHERE subject=?' +
  (table==='project_drafts' ? " AND COALESCE(json_extract(payload,'$.workspace.lifecycle'),'active')<>'removed'" : '')).join(' UNION ALL ');

export async function dashboardActivity(sql, owner, config, now) {
  const drafts = await sql(
    'WITH drafts AS (' + draftRows + '), ranked AS (' +
    'SELECT module,entry,updated,COUNT(*) OVER(PARTITION BY module) AS total,' +
    ' ROW_NUMBER() OVER(PARTITION BY module ORDER BY updated DESC,entry) AS position,' +
    ' ROW_NUMBER() OVER(ORDER BY updated DESC,module,entry) AS recent FROM drafts)' +
    ' SELECT module,entry,updated,total,position FROM ranked WHERE position=1 OR recent<=6 ORDER BY recent',
    ...draftModules.map(() => owner),
  ).all();
  const stats = Object.fromEntries(draftModules.map(({ module }) => [module, 0]));
  const paths = new Map(draftModules.map(({ module, path }) => [module, path]));
  for (const row of drafts.results) if (row.position === 1) stats[row.module] = row.total;
  const recent = drafts.results.slice(0, 6).map(({ module, entry, updated }) => ({
    module, entry, updated, path: paths.get(module) + (entry ? '?entry=' + encodeURIComponent(entry) : ''),
  }));
  const publications = config.hosted ? await sql(
    "SELECT COUNT(CASE WHEN verified IS NULL AND state IN ('pending','submitted','uncertain') THEN 1 END) AS pending," +
    ' COUNT(CASE WHEN verified>=? THEN 1 END) AS recent FROM hosted_publications WHERE subject=?',
    now - 30 * 24 * 3600, owner,
  ).first() : null;
  const security = config.audit ? (await sql(
    'SELECT action,status,created FROM audit_events WHERE subject=? ORDER BY id DESC LIMIT 5', owner,
  ).all()).results : null;
  return {
    drafts: { projects: stats.Project, articles: stats.Article, total: Object.values(stats).reduce((sum, count) => sum + count, 0) },
    recent,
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

export function dashboardPage(counts, { hosted, audit, date }) {
  const displayDate = new Intl.DateTimeFormat('en-PK', { dateStyle: 'full', timeZone: 'Asia/Karachi' }).format(date);
  const values = { ...counts, experience: Object.keys(experience).length };
  const cards = metrics.map(([label, key, icon]) =>
    '<article class="dash-metric"><div>' + adminIcon(icon) + '<span>' + label + '</span></div><strong>' +
    escapeHtml(values[key] ?? 'Unavailable') + '</strong></article>').join('');
  const quickActions = actions.map(([label, path, icon]) =>
    '<a class="admin-button" href="' + path + '">' + adminIcon(icon) + escapeHtml(label) + '</a>').join('');
  const loadText = '<p class="admin-muted">Loading…</p>';
  const security = audit ? '<section class="dash-panel"><div class="dash-heading"><h2>Security activity</h2><a href="/admin/audit">Audit log</a></div><div id="dash-security" aria-live="polite">' + loadText + '</div></section>' : '';
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Portfolio dashboard</title><style>' + dashboardCss + '</style><main>' +
    '<div class="dash-hero"><div><time id="dash-date" datetime="' + date.toISOString() + '">' + escapeHtml(displayDate) + '</time><h1>Portfolio dashboard</h1><p>Welcome, Mustafa. Manage your content and review activity.</p></div>' +
    '<span class="admin-badge" data-state="success">Owner session active</span></div>' +
    '<div class="dash-heading dash-content-heading"><h2>Published content</h2><span class="admin-muted">Curated portfolio</span></div><div class="dash-metrics">' + cards + '</div>' +
    '<div class="dash-columns"><div class="dash-stack">' +
    '<section class="dash-panel" id="dash-drafts"><div class="dash-heading"><h2>Drafts and publishing</h2><a href="/admin/publish">Publishing</a></div>' +
    '<dl class="dash-draft-counts"><div><dt>Project drafts</dt><dd id="dash-projects">Loading…</dd></div><div><dt>Article drafts</dt><dd id="dash-articles">Loading…</dd></div><div><dt>Private records</dt><dd id="dash-total">Loading…</dd></div>' +
    (hosted ? '<div><dt>Pending publications</dt><dd id="dash-pending">Loading…</dd></div><div><dt>Verified in 30 days</dt><dd id="dash-published">Loading…</dd></div>' : '') + '</dl>' +
    '<h3>Recent changes</h3><div id="dash-recent" aria-live="polite">' + loadText + '</div></section>' +
    '<section class="dash-panel"><div class="dash-heading"><h2>Deployment overview</h2><a href="/admin/deployments">Deployment records</a></div><div id="dash-deployments" aria-live="polite">' + loadText + '</div><div id="dash-live" aria-live="polite">' + loadText + '</div></section>' +
    '</div><div class="dash-stack"><section class="dash-panel"><h2>Quick actions</h2><div class="dash-actions">' + quickActions + '</div></section>' +
    security + '<section class="dash-panel"><h2>System and integrations</h2><div id="dash-integrations" aria-live="polite">' + loadText + '</div></section>' +
    '<section class="dash-panel"><div class="dash-heading"><h2>Website analytics</h2><a href="/admin/analytics">Analytics</a></div><div id="dash-analytics" aria-live="polite">' + loadText + '</div></section>' +
    '</div></div></main><script src="/admin/dashboard.js" defer></script></html>';
}

const dashboardCss = `
.dash-hero {
  display:flex;align-items:flex-end;justify-content:space-between;gap:1rem;flex-wrap:wrap;
  padding:clamp(1.25rem,4vw,2.75rem);border:1px solid var(--admin-border);border-radius:var(--admin-radius-panel);
  background:radial-gradient(ellipse at right top,var(--admin-selected),transparent 70%),var(--admin-panel);
}
.dash-hero time{color:var(--admin-muted);font-size:.86rem}
.dash-hero h1{margin:.4rem 0 .5rem;font-size:clamp(1.85rem,4vw,3.1rem)}
.dash-hero p{margin:0;color:var(--admin-muted)}
.dash-heading{display:flex;align-items:baseline;justify-content:space-between;gap:.65rem;flex-wrap:wrap}
.dash-heading h2,.dash-panel h2{margin:0;font-size:1.05rem}
.dash-heading a,.dash-content-heading span{font-size:.84rem}
.dash-content-heading{margin:1.6rem 0 .7rem}
.dash-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,8.5rem),1fr));gap:.65rem}
.dash-metric,.dash-panel{border:1px solid var(--admin-border);border-radius:var(--admin-radius-panel);background:var(--admin-panel)}
.dash-metric{padding:.85rem}
.dash-metric div{display:flex;gap:.55rem;align-items:center;color:var(--admin-muted);font-size:.8rem}
.dash-metric svg{flex:none;color:var(--admin-link);width:1rem;height:1rem}
.dash-metric strong{display:block;margin-top:.5rem;font-size:1.55rem;font-weight:650;font-variant-numeric:tabular-nums}
.dash-columns{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:1rem;margin-top:1rem}
.dash-stack{display:grid;align-content:start;gap:1rem}
.dash-panel{padding:clamp(.85rem,2vw,1.4rem)}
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
    if (!response.ok) throw Error('Data unavailable');
    return response.json();
  }
  load('/api/admin-dashboard').then(data => {
    for (const [key, value] of Object.entries({
      ...data.drafts, pending: data.publications?.pending, published: data.publications?.recent,
    })) if (q(key)) q(key).textContent = value ?? 'Unavailable';
    rows('recent', data.recent.map(item => [link(item.entry ? item.module + ' · ' + item.entry : item.module, item.path), time(item.updated)]), 'No private changes yet.');
    rows('security', (data.security || []).map(item => [text(item.action.replaceAll(':', ' / ') + ' · ' + item.status), time(item.created)]), 'No recorded security activity.');
    const integrations = { publishing: 'GitHub publishing', recovery: 'Recovery email', google: 'Google sign-in', audit: 'Security audit' };
    rows('integrations', Object.entries(data.integrations).map(([key, enabled]) => [
      text(integrations[key]), key === 'audit' ? (enabled ? 'Enabled' : 'Disabled') : (enabled ? 'Configured' : 'Requires configuration'),
    ]));
  }).catch(() => {
    for (const key of ['projects','articles','total','pending','published']) if (q(key)) q(key).textContent = 'Unavailable';
    for (const key of ['recent','security','integrations']) message(key, 'This information could not be loaded.');
  });
  load('/api/overview').then(({ deployments }) => {
    const labels = { githubPages: 'GitHub Pages workflow', productionQA: 'Production QA workflow' };
    rows('deployments', Object.entries(deployments).filter(([key])=>Object.hasOwn(labels,key)).map(([key, value]) => value.state === 'available'
      ? [link(labels[key], value.url), [value.conclusion ?? value.status, new Date(value.updatedAt).toLocaleString()].join(' · ')]
      : [text(labels[key]), 'Unavailable']));
  }).catch(() => message('deployments','Deployment information is unavailable.'));
  load('/api/live-monitor').then(({health,deployments})=>{
    rows('live',[
      ...health.map(site=>[link(site.name,site.url),site.status?'HTTP '+site.status+' · '+(site.canonicalVerified?'Canonical verified':'Canonical unverified'):'Unavailable']),
      ...deployments.map(worker=>[text(worker.name),worker.state==='available'?'Active since '+new Date(worker.deployedAt).toLocaleString():
        worker.state==='unconfigured'?'Read-only token required':'Unavailable']),
    ]);
  }).catch(()=>message('live','Live website checks are unavailable.'));
  load('/api/reporting?days=7').then(({ website,search }) => {
    const summary=website.state==='available'&&website.current.length?new Intl.NumberFormat().format(website.current.reduce((sum,day)=>sum+day.pageViews,0))+' page views in 7 days':
      ({available:'No current-period records',empty:'No records',unconfigured:'Requires configuration',unavailable:'Unavailable'})[website.state];
    rows('analytics', [
      [text('Website traffic'), summary],
      [text('Search performance'), search.state === 'available' ? 'Available' : 'Requires configuration'],
    ]);
  }).catch(() => message('analytics','Analytics information is unavailable.'));
})();
`;
