export const GITHUB_OWNER = 'mustafa-shah-tech';

const API_ORIGIN = 'https://api.github.com';
const API_PATH = `/users/${GITHUB_OWNER}/repos`;
const PAGE_SIZE = 100;
const MAX_PAGES = 100;
const REQUEST_TIMEOUT_MS = 10_000;
const QUERY = {
  type: 'owner',
  per_page: String(PAGE_SIZE),
  sort: 'full_name',
  direction: 'asc',
};

/**
 * @typedef {object} PublicRepository
 * @property {number} id
 * @property {string} name
 * @property {string} url
 * @property {string | null} description
 * @property {string | null} language
 * @property {boolean} fork
 * @property {boolean} archived
 * @property {string | null} pushedAt
 * @property {number | null} stars
 * @property {number | null} forks
 * @property {string | null} license
 */

/**
 * @typedef {object} RepositoryDirectoryResult
 * @property {'available' | 'unavailable'} status
 * @property {string} checkedAt
 * @property {PublicRepository[]} repositories
 * @property {string} [warning]
 */

class DirectoryRequestError extends Error {
  /** @param {string} message @param {boolean} [retryable] */
  constructor(message, retryable = false) {
    super(message);
    this.retryable = retryable;
  }
}

/** @param {number} page */
function pageUrl(page) {
  const url = new URL(API_PATH, API_ORIGIN);
  url.search = new URLSearchParams({ ...QUERY, page: String(page) }).toString();
  return url.href;
}

/** @param {string} url @param {typeof fetch} fetchImpl */
async function requestPage(url, fetchImpl) {
  const controller = new AbortController();
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  /** @type {Promise<never>} */
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new DirectoryRequestError('GitHub repository request timed out.', true));
      controller.abort();
    }, REQUEST_TIMEOUT_MS);
  });

  try {
    const request = (async () => {
      const response = await fetchImpl(url, {
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2026-03-10',
        },
        credentials: 'omit',
        redirect: 'error',
        signal: controller.signal,
      });

      if (response.status !== 200) {
        const rateLimited = response.status === 403 || response.status === 429;
        throw new DirectoryRequestError(
          rateLimited
            ? 'GitHub repository access is temporarily limited.'
            : 'GitHub could not provide the public repository directory.',
          response.status >= 500 && response.status < 600,
        );
      }

      let data;
      try {
        data = await response.json();
      } catch {
        throw new DirectoryRequestError('GitHub returned an invalid repository list.');
      }
      if (!Array.isArray(data)) {
        throw new DirectoryRequestError('GitHub returned an invalid repository list.');
      }
      return { data, links: response.headers.get('link') };
    })();

    return await Promise.race([request, deadline]);
  } catch (error) {
    if (error instanceof DirectoryRequestError) throw error;
    throw new DirectoryRequestError('GitHub is temporarily unreachable.', true);
  } finally {
    clearTimeout(timer);
  }
}

/** @param {string} url @param {typeof fetch} fetchImpl */
async function fetchPage(url, fetchImpl) {
  try {
    return await requestPage(url, fetchImpl);
  } catch (error) {
    if (!(error instanceof DirectoryRequestError) || !error.retryable) throw error;
    return requestPage(url, fetchImpl);
  }
}

/** @param {string | null} links @param {number} currentPage */
function nextPageUrl(links, currentPage) {
  if (!links) return null;
  /** @type {string | null} */
  let next = null;

  for (const entry of links.split(',')) {
    const match = entry.trim().match(/^<([^>]+)>\s*;\s*rel="([^"]+)"$/);
    if (!match) throw new DirectoryRequestError('GitHub returned invalid pagination.');
    if (!match[2].split(/\s+/).includes('next')) continue;
    if (next !== null) throw new DirectoryRequestError('GitHub returned invalid pagination.');

    let url;
    try {
      url = new URL(match[1]);
    } catch {
      throw new DirectoryRequestError('GitHub returned invalid pagination.');
    }
    const parameters = [...url.searchParams];
    const allowedKeys = new Set([...Object.keys(QUERY), 'page']);
    const validParameters = parameters.length === allowedKeys.size
      && new Set(parameters.map(([key]) => key)).size === allowedKeys.size
      && parameters.every(([key]) => allowedKeys.has(key))
      && Object.entries(QUERY).every(([key, value]) => url.searchParams.get(key) === value)
      && url.searchParams.get('page') === String(currentPage + 1);

    if (url.origin !== API_ORIGIN || url.pathname !== API_PATH
      || url.username || url.password || url.hash || !validParameters) {
      throw new DirectoryRequestError('GitHub returned invalid pagination.');
    }

    // Rebuild an approved URL rather than following arbitrary response text.
    next = pageUrl(currentPage + 1);
  }

  return next;
}

/** @param {unknown} value */
function optionalText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** @param {unknown} value */
function pushedDate(value) {
  if (typeof value !== 'string'
    || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value)) return null;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)
    || new Date(timestamp).toISOString().slice(0, 19) !== value.slice(0, 19)) return null;
  return value;
}

/** @param {unknown} value */
function publicCount(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** @param {unknown} value */
function publicLicense(value) {
  const license = /** @type {{ spdx_id?: unknown } | null | undefined} */ (value)?.spdx_id;
  return typeof license === 'string' && license !== 'NOASSERTION' && /^[A-Za-z0-9.+-]{1,48}$/.test(license)
    ? license : null;
}

/** @param {unknown} value @returns {PublicRepository | null} */
function publicRepository(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const repo = /** @type {Record<string, unknown>} */ (value);
  const owner = /** @type {{ login?: unknown } | null | undefined} */ (repo.owner);
  if (repo.private !== false
    || (Object.hasOwn(repo, 'visibility') && repo.visibility !== 'public')
    || typeof owner?.login !== 'string' || owner.login.toLowerCase() !== GITHUB_OWNER
    || typeof repo.id !== 'number' || !Number.isSafeInteger(repo.id) || repo.id <= 0
    || typeof repo.name !== 'string' || repo.name.length > 100
    || !/^[A-Za-z0-9._-]+$/.test(repo.name) || repo.name === '.' || repo.name === '..') {
    return null;
  }

  return {
    id: repo.id,
    name: repo.name,
    url: `https://github.com/${GITHUB_OWNER}/${encodeURIComponent(repo.name)}`,
    description: optionalText(repo.description),
    language: optionalText(repo.language),
    fork: repo.fork === true,
    archived: repo.archived === true,
    pushedAt: pushedDate(repo.pushed_at),
    stars: publicCount(repo.stargazers_count),
    forks: publicCount(repo.forks_count),
    license: publicLicense(repo.license),
  };
}

/**
 * Fetch only public metadata at build time. A failed page invalidates the entire
 * result, so a deployment never falls back to an old or incomplete directory.
 *
 * @param {{ fetchImpl?: typeof fetch, now?: () => Date }} [options]
 * @returns {Promise<RepositoryDirectoryResult>}
 */
export async function loadPublicRepositories({ fetchImpl = globalThis.fetch, now = () => new Date() } = {}) {
  const checkedAt = now().toISOString();
  /** @type {Map<number, PublicRepository>} */
  const repositories = new Map();
  let url = pageUrl(1);

  try {
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const result = await fetchPage(url, fetchImpl);
      for (const item of result.data) {
        const repo = publicRepository(item);
        if (repo && !repositories.has(repo.id)) repositories.set(repo.id, repo);
      }

      const next = nextPageUrl(result.links, page);
      if (next === null) {
        const sorted = [...repositories.values()].sort((a, b) => {
          const aDate = a.pushedAt ? Date.parse(a.pushedAt) : -Infinity;
          const bDate = b.pushedAt ? Date.parse(b.pushedAt) : -Infinity;
          if (aDate !== bDate) return aDate > bDate ? -1 : 1;
          return a.name.localeCompare(b.name, 'en') || a.id - b.id;
        });
        return { status: 'available', checkedAt, repositories: sorted };
      }
      url = next;
    }

    throw new DirectoryRequestError('GitHub repository pagination exceeded the supported limit.');
  } catch (error) {
    return {
      status: 'unavailable',
      checkedAt,
      repositories: [],
      warning: error instanceof DirectoryRequestError
        ? error.message
        : 'Public GitHub repositories could not be loaded.',
    };
  }
}
