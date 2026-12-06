import { GITHUB_OWNER } from './github-repositories.mjs';

const eventLabels = new Map([
  ['PushEvent', 'Pushed updates'],
  ['PullRequestEvent', 'Pull request activity'],
  ['IssuesEvent', 'Issue activity'],
  ['ReleaseEvent', 'Release activity'],
  ['CreateEvent', 'Created a repository, branch or tag'],
]);

interface Activity {
  id: string;
  label: string;
  repository: string;
  url: string;
  date: string;
}

function readActivity(item: unknown): Activity | undefined {
  if (!item || typeof item !== 'object') return;
  const event = item as {
    id?: unknown; type?: unknown; public?: unknown; created_at?: unknown;
    actor?: { login?: unknown }; repo?: { name?: unknown };
  };
  const name = event.repo?.name;
  const label = typeof event.type === 'string' ? eventLabels.get(event.type) : undefined;
  const timestamp = event.created_at;
  if (event.public !== true || event.actor?.login !== GITHUB_OWNER || !label
    || typeof event.id !== 'string' || !/^\d+$/.test(event.id)
    || typeof name !== 'string' || !name.startsWith(`${GITHUB_OWNER}/`)
    || typeof timestamp !== 'string' || !Number.isFinite(Date.parse(timestamp))) return;
  const repository = name.slice(GITHUB_OWNER.length + 1);
  if (!/^[a-zA-Z0-9._-]{1,100}$/.test(repository) || repository === '.' || repository === '..') return;
  return {
    id: event.id, label, repository,
    url: `https://github.com/${GITHUB_OWNER}/${encodeURIComponent(repository)}`,
    date: new Date(timestamp).toISOString(),
  };
}

export async function loadGitHubActivity(fetcher: typeof fetch = fetch) {
  const checkedAt = new Date().toISOString();
  const request = () => fetcher(`https://api.github.com/users/${GITHUB_OWNER}/events/public?per_page=30`, {
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2026-03-10' },
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(6_000),
  }).catch(() => null);

  try {
    let response = await request();
    if (!response || response.status >= 500) response = await request();
    if (!response?.ok) return { checkedAt, events: null };
    const items: unknown = await response.json();
    if (!Array.isArray(items)) return { checkedAt, events: null };
    const events = items.map(readActivity).filter((event): event is Activity => event !== undefined);
    const unique = [...new Map(events.map((event) => [event.id, event])).values()];
    return { checkedAt, events: unique.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6) };
  } catch {
    return { checkedAt, events: null };
  }
}

let snapshot: ReturnType<typeof loadGitHubActivity> | undefined;

export function getGitHubActivity() {
  if (import.meta.env.DEV) return loadGitHubActivity();
  snapshot ??= loadGitHubActivity();
  return snapshot;
}
