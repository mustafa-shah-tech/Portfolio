export const shellCss = `
body:has(.admin-shell) { margin: 0; padding: 0; max-width: none; }
.admin-shell { display: grid; grid-template-columns: 15.5rem minmax(0, 1fr); min-height: 100vh; }
:root[data-admin-sidebar="collapsed"] .admin-shell { grid-template-columns: 4.5rem minmax(0, 1fr); }
.shell-sidebar {
  position: sticky; top: 0; height: 100dvh; align-self: start;
  display: flex; flex-direction: column; min-width: 0;
  border-right: 1px solid var(--admin-border); background: var(--admin-panel);
}
.shell-brand-row, .shell-owner { display: flex; align-items: center; gap: .55rem; padding: .7rem; }
.shell-brand-row { justify-content: space-between; min-height: 64px; border-bottom: 1px solid var(--admin-border); }
.shell-brand { display: flex; gap: .65rem; align-items: center; color: var(--admin-text); text-decoration: none; }
.shell-brand strong, .shell-owner strong { font-size: .92rem; font-weight: 670; }
.shell-brand > span, .shell-owner > span {
  flex: none; display: grid; width: 2rem; height: 2rem; place-items: center; border-radius: .5rem;
  background: var(--admin-primary); color: var(--admin-primary-text); font: 700 .72rem var(--admin-mono);
}
.shell-owner { border-top: 1px solid var(--admin-border); padding: .9rem; }
.shell-owner div { display: grid; }
.shell-owner small { color: var(--admin-muted); font-size: .76rem; }
.shell-navigation { overflow: auto; overscroll-behavior: contain; padding: .75rem .6rem; }
.shell-sidebar .shell-navigation { flex: 1; min-height: 0; scrollbar-gutter: stable; }
:root[data-admin-sidebar="collapsed"] .shell-sidebar .shell-navigation { scrollbar-gutter: auto; }
.shell-navigation details + details { margin-top: .6rem; }
.shell-navigation summary { cursor: pointer; padding: .4rem .6rem; color: var(--admin-muted); font-size: .75rem; font-weight: 650; }
.shell-navigation ul, .shell-results { list-style: none; padding: 0; margin: 0; }
.shell-navigation li + li { margin-top: .15rem; }
.shell-navigation a, .shell-results a {
  display: flex; align-items: center; gap: .65rem; min-height: 44px; color: var(--admin-text);
  padding: .4rem .65rem; border-radius: var(--admin-radius); text-decoration: none; font-size: .9rem;
}
.shell-navigation a svg, .shell-icon svg, .shell-search-open svg, .shell-account summary svg { flex: none; }
.shell-navigation a:hover, .shell-results a:hover { background: var(--admin-hover); }
.shell-navigation a[aria-current="page"] { background: var(--admin-selected); color: var(--admin-link); font-weight: 650; }
:root[data-admin-sidebar="collapsed"] .shell-sidebar :is(.shell-brand, .shell-owner div, summary, a span) { display: none; }
:root[data-admin-sidebar="collapsed"] .shell-sidebar :is(.shell-brand-row, .shell-owner, nav a) { justify-content: center; }
:root[data-admin-sidebar="collapsed"] .shell-sidebar details + details { border-top: 1px solid var(--admin-border); padding-top: .55rem; }
.shell-header {
  position: sticky; top: 0; z-index: 3; display: flex; align-items: center; justify-content: space-between; gap: .55rem;
  min-height: 64px; padding: .5rem var(--admin-space); border-bottom: 1px solid var(--admin-border); background: var(--admin-bg);
}
.shell-crumb, .shell-actions, .shell-dialog-heading { display: flex; align-items: center; gap: .5rem; }
.shell-crumb { color: var(--admin-muted); font-size: .85rem; }
.shell-crumb a { color: inherit; text-decoration: none; }
.shell-crumb [aria-current] { color: var(--admin-text); font-weight: 550; }
.shell-actions { margin-left: auto; gap: .3rem; }
.shell-icon, .shell-search-open, .shell-account summary {
  display: inline-flex; align-items: center; justify-content: center; gap: .5rem; min-height: 44px; min-width: 44px;
  margin: 0; padding: .5rem; color: var(--admin-text); border: 1px solid transparent;
  border-radius: var(--admin-radius); background: transparent; text-decoration: none;
}
.shell-icon:hover, .shell-search-open:hover, .shell-account summary:hover { background: var(--admin-hover); }
.shell-search-open { background: var(--admin-panel); border-color: var(--admin-border); }
.shell-search-open kbd {
  padding: .09rem .3rem; border: 1px solid var(--admin-control-border); border-radius: .3rem; font-size: .74rem; color: var(--admin-muted);
}
.shell-account { position: relative; }
.shell-account summary { cursor: pointer; padding-inline: .7rem; }
.shell-popover {
  position: absolute; right: 0; top: calc(100% + .4rem); width: min(15rem, 75vw); padding: .85rem;
  display: grid; gap: .5rem; border: 1px solid var(--admin-control-border); border-radius: var(--admin-radius);
  background: var(--admin-overlay); box-shadow: var(--admin-shadow);
}
.shell-popover button, .shell-popover p { margin: 0; }
.shell-popover p:empty { display: none; }
.shell-workspace > main {
  width: auto; max-width: 88rem; margin: 0 auto; padding: var(--admin-space); scroll-margin-top: 72px;
}
.shell-workspace main > h1 { margin: .25rem 0 1rem; }
.shell-workspace form { border-color: var(--admin-border); }
.shell-workspace textarea { width: 100%; }
.shell-workspace pre { padding: 1rem; border: 1px solid var(--admin-border); border-radius: var(--admin-radius); background: var(--admin-field); }
.shell-dialog-heading { justify-content: space-between; margin-bottom: .75rem; }
.shell-dialog-heading h2 { margin: 0; font-size: 1.25rem; }
.shell-results a { justify-content: space-between; }
.shell-results a small { color: var(--admin-muted); }
.shell-results li { padding-block: .15rem; }
#shell-query, #shell-theme-select { width: 100%; }
#shell-mobile-toggle { display: none; }
.shell-drawer { inset: 0 auto 0 0; margin: 0; height: 100dvh; max-height: none; width: min(20rem, calc(100% - 1rem)); border-radius: 0; }
.shell-drawer .shell-navigation { max-height: calc(100dvh - 7rem); }
.shell-sr, .shell-skip:not(:focus) { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.shell-skip:focus { position: fixed; inset: .75rem auto auto .75rem; z-index: 5; padding: .75rem; background: var(--admin-overlay); }
@media (max-width: 950px) { .shell-search-open kbd, .shell-account summary span { display: none; } }
@media (max-width: 760px) {
  .admin-shell, :root[data-admin-sidebar="collapsed"] .admin-shell { display: block; }
  .shell-sidebar, .shell-crumb, .shell-search-open span { display: none; }
  #shell-mobile-toggle { display: inline-flex; }
  .shell-header { padding: .375rem .625rem; min-height: 58px; }
}
@media (max-width: 350px) { .shell-actions { gap: .1rem; } .shell-account summary { padding-inline: .5rem; } }
`;

export const shellScript = String.raw`
(() => {
  const root = document.documentElement;
  const q = id => document.getElementById(id);
  const readPreference = key => {
    try { return localStorage.getItem('portfolio-admin:' + key); } catch { return null; }
  };
  const savePreference = (key, value) => {
    try { localStorage.setItem('portfolio-admin:' + key, value); } catch {}
  };
  const controls = Array.from(document.querySelectorAll('[data-admin-theme-control]'));
  function setTheme(theme, persist = false) {
    const chosen = ['dark', 'light', 'system'].includes(theme) ? theme : 'dark';
    root.dataset.adminTheme = chosen;
    for (const control of controls) control.value = chosen;
    if (persist) savePreference('theme', chosen);
  }
  setTheme(readPreference('theme'));
  for (const control of controls) control.addEventListener('change', () => setTheme(control.value, true));
  const collapse = q('shell-collapse');
  function setSidebar(collapsed) {
    root.dataset.adminSidebar = collapsed ? 'collapsed' : 'expanded';
    collapse.setAttribute('aria-expanded', String(!collapsed));
    const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
    collapse.setAttribute('aria-label', label);
    collapse.title = label;
    if (collapsed) document.querySelectorAll('.shell-sidebar details').forEach(group => { group.open = true; });
  }
  setSidebar(readPreference('sidebar') === 'collapsed');
  collapse.addEventListener('click', () => {
    setSidebar(root.dataset.adminSidebar !== 'collapsed');
    savePreference('sidebar', root.dataset.adminSidebar);
  });

  function bindDialog(name, opener, onOpen) {
    const dialog = q('shell-' + name);
    if (!dialog) return;
    let returnFocus;
    const open = () => {
      if (document.querySelector('dialog[open]')) return;
      returnFocus = document.activeElement;
      dialog.showModal();
      onOpen?.();
    };
    q(opener).addEventListener('click', open);
    q('shell-' + name + '-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => returnFocus?.focus());
    return { dialog, open };
  }
  const drawer = bindDialog('drawer','shell-mobile-toggle');
  matchMedia('(min-width: 761px)').addEventListener('change', event => {
    if (event.matches && drawer.dialog.open) drawer.dialog.close();
  });
  bindDialog('theme','shell-theme-open', () => q('shell-theme-select').focus());
  const input = q('shell-query');
  const results = q('shell-results');
  const searchStatus = q('shell-search-status');
  let index, pendingSearch;
  function renderResults() {
    results.replaceChildren();
    if (!index) return;
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = index.filter(item => terms.every(word => (item.label + ' ' + item.group).toLowerCase().includes(word))).slice(0, 12);
    for (const item of matches) {
      const row = document.createElement('li');
      const link = document.createElement('a');
      const group = document.createElement('small');
      link.href = item.path;
      link.textContent = item.label;
      group.textContent = item.group;
      link.append(group);
      row.append(link);
      results.append(row);
    }
    searchStatus.textContent = matches.length ? '' : 'No matching pages or content.';
  }
  const search = bindDialog('search','shell-search-open', () => {
    input.focus();
    if (index || pendingSearch) return;
    searchStatus.textContent = 'Loading search…';
    pendingSearch = fetch('/api/admin-search').then(async response => {
      if (!response.ok) throw Error('Search could not be loaded.');
      index = (await response.json()).entries;
      renderResults();
    }).catch(() => { searchStatus.textContent = 'Search is unavailable. Close and reopen to retry.'; })
      .finally(() => { pendingSearch = null; });
  });
  input.addEventListener('input', renderResults);
  input.addEventListener('keydown', event => {
    const first = results.querySelector('a');
    if (!first) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); first.focus(); }
    if (event.key === 'Enter') { event.preventDefault(); first.click(); }
  });
  results.addEventListener('keydown', event => {
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    const links = Array.from(results.querySelectorAll('a'));
    const current = links.indexOf(document.activeElement);
    if (current < 0) return;
    event.preventDefault();
    if (event.key === 'ArrowUp' && current === 0) input.focus();
    else links[current + (event.key === 'ArrowUp' ? -1 : 1)]?.focus();
  });
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      search.open();
    }
  });
  bindDialog('notifications','shell-notifications-open', async () => {
    const status = q('shell-activity-status');
    const rows = q('shell-activity');
    rows.replaceChildren();
    status.textContent = 'Loading recent activity…';
    try {
      const response = await fetch('/api/audit');
      if (!response.ok) throw Error('Audit unavailable.');
      const events = (await response.json()).events.slice(0, 5);
      for (const event of events) {
        const row = document.createElement('li');
        row.textContent = event.action.replaceAll(':', ' / ') + ' · ' + event.status + ' · ' + new Date(event.created * 1000).toLocaleString();
        rows.append(row);
      }
      status.textContent = events.length ? '' : 'No recent activity.';
    } catch { status.textContent = 'Recent activity is unavailable.'; }
  });
  const signout = q('admin-signout');
  signout?.addEventListener('click', async () => {
    signout.disabled = true;
    try {
      const session = await fetch('/auth/session');
      if (session.status === 401) { location.replace('/auth/login?session=expired'); return; }
      const csrf = session.headers.get('X-CSRF-Token');
      if (!session.ok || !csrf) throw Error('Could not check session.');
      const response = await fetch('/auth/logout', { method: 'POST', headers: { 'X-CSRF-Token': csrf } });
      if (!response.ok) throw Error('Could not sign out.');
      location.replace('/auth/login');
    } catch {
      q('admin-signout-status').textContent = 'Could not sign out. Try again.';
      signout.disabled = false;
    }
  });
})();
`;
