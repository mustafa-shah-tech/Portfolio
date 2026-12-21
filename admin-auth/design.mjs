// Theme tokens and controls shared by Worker-rendered admin documents.
const light = `
  color-scheme: light;
  --admin-bg: #f5f6fa;
  --admin-panel: #fff;
  --admin-overlay: #fff;
  --admin-field: #f9f9fd;
  --admin-hover: #ececf7;
  --admin-text: #191a27;
  --admin-muted: #52596f;
  --admin-border: #d3d6e4;
  --admin-control-border: #777d97;
  --admin-link: #4735a2;
  --admin-focus: #523bb1;
  --admin-primary: #513bb1;
  --admin-primary-hover: #412995;
  --admin-primary-text: #fff;
  --admin-selected: #edeaff;
  --admin-good: #1f6843;
  --admin-warn: #7e470a;
  --admin-bad: #a22242;
  --admin-shadow: 0 16px 48px #2724531c;
`;

export const designCss = `
:root {
  color-scheme: dark;
  --admin-font: Inter, "Segoe UI", system-ui, sans-serif;
  --admin-mono: ui-monospace, "Cascadia Code", Consolas, monospace;
  --admin-bg: #101116;
  --admin-panel: #181a22;
  --admin-overlay: #21232f;
  --admin-field: #191b24;
  --admin-hover: #2a2d3c;
  --admin-text: #f0f1f7;
  --admin-muted: #a9adbe;
  --admin-border: #363a4b;
  --admin-control-border: #686e87;
  --admin-link: #c0bdff;
  --admin-focus: #bab6ff;
  --admin-primary: #c4c0ff;
  --admin-primary-hover: #dedbff;
  --admin-primary-text: #211b51;
  --admin-selected: #302c52;
  --admin-good: #98e3ba;
  --admin-warn: #ffce8a;
  --admin-bad: #ffb3bf;
  --admin-radius: .55rem;
  --admin-radius-panel: .85rem;
  --admin-shadow: 0 16px 48px #0005;
  --admin-space: clamp(1rem, 2.7vw, 2.25rem);
}
:root[data-admin-theme="light"] { ${light} }
@media (prefers-color-scheme: light) {
  :root:not([data-admin-theme]), :root[data-admin-theme="system"] { ${light} }
}
body { font-family: var(--admin-font); background: var(--admin-bg); color: var(--admin-text); }
h1, h2, h3 { line-height: 1.22; letter-spacing: -.024em; }
h1 { font-size: clamp(1.75rem, 3vw, 2.5rem); font-weight: 680; }
a { color: var(--admin-link); text-underline-offset: .18em; }
::selection { background: var(--admin-primary); color: var(--admin-primary-text); }
[hidden] { display: none !important; }
label { color: var(--admin-text); font-weight: 530; }
input, textarea, select, button {
  background: var(--admin-field);
  color: var(--admin-text);
  border: 1px solid var(--admin-control-border);
  border-radius: var(--admin-radius);
}
input:not([type=checkbox]):not([type=radio]), select, textarea { padding: .65rem .75rem; }
input[type=checkbox], input[type=radio], progress { accent-color: var(--admin-primary); }
button, .admin-button { padding: .55rem .85rem; font-weight: 560; }
button:hover:not(:disabled), .admin-button:hover { background: var(--admin-hover); }
button:disabled { cursor: default; opacity: .65; }
input::file-selector-button {
  padding: .35rem .65rem;
  background: var(--admin-overlay);
  color: var(--admin-text);
  border: 1px solid var(--admin-control-border);
  border-radius: var(--admin-radius);
}
.admin-button {
  display: inline-flex;
  align-items: center;
  gap: .5rem;
  min-height: 44px;
  background: var(--admin-panel);
  color: var(--admin-text);
  border: 1px solid var(--admin-control-border);
  border-radius: var(--admin-radius);
  text-decoration: none;
}
.admin-primary, button[type=submit] { background: var(--admin-primary); border-color: var(--admin-primary); color: var(--admin-primary-text); }
.admin-primary:hover, button[type=submit]:hover:not(:disabled) { background: var(--admin-primary-hover); }
code, pre, kbd { font-family: var(--admin-mono); }
textarea { line-height: 1.55; }
table { border-collapse: collapse; }
th, td { padding: .6rem; border-bottom: 1px solid var(--admin-border); text-align: left; }
th { color: var(--admin-text); }
section, .admin-card { background: var(--admin-panel); border-color: var(--admin-border); }
.admin-card { border: 1px solid var(--admin-border); border-radius: var(--admin-radius-panel); padding: var(--admin-space); }
.admin-muted { color: var(--admin-muted); }
.admin-grid { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); }
.admin-badge {
  display: inline-flex;
  align-items: center;
  gap: .45rem;
  border: 1px solid var(--admin-border);
  padding: .2rem .55rem;
  border-radius: 999px;
  font-size: .8rem;
  font-weight: 600;
}
.admin-badge::before { content: ""; width: .4rem; height: .4rem; border-radius: 50%; background: currentColor; }
.admin-badge[data-state="success"] { color: var(--admin-good); }
.admin-badge[data-state="pending"] { color: var(--admin-warn); }
.admin-badge[data-state="failed"], [role=alert] { color: var(--admin-bad); }
dialog {
  width: min(calc(100% - 2rem), 34rem);
  max-height: calc(100% - 2rem);
  padding: var(--admin-space);
  border: 1px solid var(--admin-control-border);
  border-radius: var(--admin-radius-panel);
  background: var(--admin-overlay);
  color: var(--admin-text);
  box-shadow: var(--admin-shadow);
}
dialog::backdrop { background: #090911b3; }
:focus-visible { outline: 3px solid var(--admin-focus) !important; outline-offset: 3px !important; }
`;
