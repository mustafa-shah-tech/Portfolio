import { escapeHtml } from './projects.mjs';
import { identity } from './profile.mjs';
import { shellCss, shellScript } from './shell-assets.mjs';

export { shellScript };

export const adminGroups = [
  ['Overview', [['/admin', 'Dashboard', 'dashboard']]],
  ['Content', [
    ['/admin/profile', 'Profile', 'user'], ['/admin/projects', 'Projects', 'folder'],
    ['/admin/blog', 'Articles', 'book'], ['/admin/skills', 'Skills', 'code'],
    ['/admin/history', 'Experience and education', 'history'], ['/admin/certificates', 'Certificates', 'certificate'],
    ['/admin/cv', 'CV and résumé', 'file'], ['/admin/contact', 'Contact and social links', 'link'],
    ['/admin/media', 'Media library', 'image'], ['/admin/seo', 'SEO', 'globe'],
  ]],
  ['Operations', [
    ['/admin/publish', 'Publishing', 'upload'], ['/admin/deployments', 'Deployments', 'layers'],
    ['/admin/analytics', 'Analytics', 'chart'],
  ]],
  ['System', [
    ['/admin/audit', 'Security audit', 'shield'], ['/admin/account', 'Account settings', 'settings'],
    ['/admin/appearance', 'Appearance', 'theme'],
  ]],
];

const icons = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M5 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  book: '<path d="M5 3h13a1 1 0 0 1 1 1v16H6a3 3 0 0 1-3-3V6a3 3 0 0 1 2-3Zm-2 14a3 3 0 0 1 3-3h13M8 7h7"/>',
  code: '<path d="m8 5-6 7 6 7m8-14 6 7-6 7m-2-16-4 18"/>',
  history: '<path d="M3 12a9 9 0 1 1 2.6 6.4M3 12V6m0 6h6m3-5v5l3 2"/>',
  certificate: '<circle cx="12" cy="8" r="5"/><path d="m9 12-2 9 5-3 5 3-2-9"/>',
  file: '<path d="M6 3h8l4 4v14H6Zm8 0v5h4M9 12h6m-6 4h6"/>',
  link: '<path d="M10 13a4 4 0 0 0 6 .5l4-4a4 4 0 0 0-5.7-5.7l-2 2m1.7 5.2a4 4 0 0 0-6-.5l-4 4a4 4 0 0 0 5.7 5.7l2-2"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m21 15-4-4L7 21"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5m-13 6v5h16v-5"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  chart: '<path d="M3 3v18h18M8 16v-4m5 4V8m5 8V5"/>',
  shield: '<path d="m12 3 8 4v5c0 4-3 7-8 9-5-2-8-5-8-9V7Z"/><path d="m9 12 2 2 4-4"/>',
  settings: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  theme: '<path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9Z"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  bell: '<path d="M6 9a6 6 0 1 1 12 0v5l2 3H4l2-3Zm4 11a2 2 0 0 0 4 0"/>',
  external: '<path d="M13 4h7v7m0-7-9 9m7 1v6H4V6h6"/>',
};

export function adminIcon(name) {
  return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
}

export function visibleAdminGroups({ hosted, audit }) {
  return adminGroups.map(([group, links]) => [group, links.filter(([path]) =>
    (path !== '/admin/account' || hosted) && (path !== '/admin/audit' || audit))]);
}

const iconButton = (id, label, icon, extra = '') =>
  '<button type="button" class="shell-icon" id="' + id + '" aria-label="' + label + '" title="' + label + '" ' + extra + '>' + adminIcon(icon) + '</button>';

function navigation(groups, current) {
  return '<nav class="shell-navigation" aria-label="Admin navigation">' + groups.map(([group, links]) =>
    '<details open><summary>' + group + '</summary><ul>' + links.map(([path, label, icon]) =>
      '<li><a href="' + path + '" aria-label="' + label + '" title="' + label + '"' + (path === current ? ' aria-current="page"' : '') +
      '>' + adminIcon(icon) + '<span>' + label + '</span></a></li>').join('') + '</ul></details>').join('') + '</nav>';
}

const brand = '<a href="/admin" class="shell-brand" aria-label="Portfolio Admin dashboard"><span aria-hidden="true">MS</span><strong>Portfolio Admin</strong></a>';

const themeOptions = '<label for="admin-appearance-theme">Color theme</label><select id="admin-appearance-theme" data-admin-theme-control><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></select>';
export function appearancePage() {
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Appearance</title><style></style><main><h1>Appearance</h1><div class="admin-card"><h2>Theme</h2>' + themeOptions + '</div></main></html>';
}

export function wrapAdminPage(html, pathname, options) {
  const current = pathname === '/admin/' ? '/admin' : pathname;
  const groups = visibleAdminGroups(options);
  const entry = groups.flatMap(([group, links]) => links.map(link => [group, ...link])).find(([, path]) => path === current);
  if (!entry) return html;
  const [group, , title] = entry;
  const nav = navigation(groups, current);
  const account = options.hosted ? '<details class="shell-account"><summary aria-label="Owner menu">' + adminIcon('user') + '<span>Owner</span></summary><div class="shell-popover"><strong>' + escapeHtml(identity.name) + '</strong><a href="/admin/account">Account settings</a><button type="button" id="admin-signout">Sign out</button><p id="admin-signout-status" role="status"></p></div></details>' : '';
  const header = '<header class="shell-header">' +
    iconButton('shell-mobile-toggle', 'Open navigation', 'menu', 'aria-controls="shell-drawer" aria-haspopup="dialog"') +
    '<nav aria-label="Breadcrumb" class="shell-crumb"><a href="/admin">Workspace</a><span aria-hidden="true">/</span><span>' + group + '</span><span aria-hidden="true">/</span><span aria-current="page">' + title + '</span></nav>' +
    '<div class="shell-actions"><button type="button" id="shell-search-open" class="shell-search-open" aria-label="Search admin" aria-haspopup="dialog">' + adminIcon('search') +
    '<span>Search</span><kbd>Ctrl K</kbd></button>' +
    iconButton('shell-theme-open', 'Appearance', 'theme', 'aria-haspopup="dialog"') +
    (options.audit ? iconButton('shell-notifications-open', 'Notifications', 'bell', 'aria-haspopup="dialog"') : '') +
    '<a class="shell-icon shell-public" href="https://mustafa-shah-tech.github.io/Portfolio/" title="View public portfolio" aria-label="View public portfolio">' + adminIcon('external') + '</a>' +
    account + '</div></header>';
  const dialogs =
    '<dialog id="shell-drawer" class="shell-drawer" aria-labelledby="shell-drawer-title"><div class="shell-dialog-heading"><strong id="shell-drawer-title">Portfolio Admin</strong>' + iconButton('shell-drawer-close','Close navigation','close') + '</div>' + nav + '</dialog>' +
    '<dialog id="shell-search" aria-labelledby="shell-search-title"><div class="shell-dialog-heading"><h2 id="shell-search-title">Search admin</h2>' + iconButton('shell-search-close','Close search','close') + '</div><label class="shell-sr" for="shell-query">Search content and pages</label><input id="shell-query" type="search" maxlength="80" placeholder="Search content and pages"><p id="shell-search-status" role="status"></p><ul class="shell-results" id="shell-results"></ul></dialog>' +
    '<dialog id="shell-theme" aria-labelledby="shell-theme-title"><div class="shell-dialog-heading"><h2 id="shell-theme-title">Appearance</h2>' + iconButton('shell-theme-close','Close appearance','close') + '</div><label for="shell-theme-select">Color theme</label><select id="shell-theme-select" data-admin-theme-control><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></select></dialog>' +
    (options.audit ? '<dialog id="shell-notifications" aria-labelledby="shell-notifications-title"><div class="shell-dialog-heading"><h2 id="shell-notifications-title">Recent security activity</h2>' + iconButton('shell-notifications-close','Close notifications','close') + '</div><p id="shell-activity-status" role="status"></p><ul class="shell-results" id="shell-activity"></ul><a href="/admin/audit">Open security audit</a></dialog>' : '');
  const layout = '<a href="#admin-content" class="shell-skip">Skip to content</a><div class="admin-shell"><aside class="shell-sidebar"><div class="shell-brand-row">' +
    brand + iconButton('shell-collapse','Collapse sidebar','panel','aria-expanded="true"') + '</div>' + nav +
    '<div class="shell-owner"><span aria-hidden="true">MS</span><div><strong>' + escapeHtml(identity.name) + '</strong><small>Portfolio owner</small></div></div></aside><div class="shell-workspace">' + header;
  return html.replace('<html lang="en">', '<html lang="en" data-admin-theme="dark">')
    .replace('</style>', shellCss + '</style>')
    .replace(/<main>(?:\s*<a href="\/admin">(?:Overview|Dashboard)<\/a>)?/, () => layout + '<main id="admin-content" tabindex="-1">')
    .replace('</main>', () => '</main></div></div>' + dialogs + '<script src="/admin/shell.js" defer></script>');
}
