import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';
import { GITHUB_OWNER, loadPublicRepositories } from '../src/lib/github-repositories.mjs';

const NOW = '2026-12-06T09:00:00.000Z';
const now = () => new Date(NOW);
const pageUrl = (page) => `https://api.github.com/users/${GITHUB_OWNER}/repos?type=owner&per_page=100&sort=full_name&direction=asc&page=${page}`;
const nextLink = (page) => `<${pageUrl(page)}>; rel="next"`;
const repository = (id, name, overrides = {}) => ({
  id,
  name,
  private: false,
  visibility: 'public',
  owner: { login: GITHUB_OWNER },
  description: null,
  language: null,
  fork: false,
  archived: false,
  pushed_at: null,
  ...overrides,
});
const response = (data, links) => new Response(JSON.stringify(data), {
  status: 200,
  headers: links ? { link: links } : {},
});

test('fetches without credentials and exposes only normalized public metadata', async () => {
  const calls = [];
  const result = await loadPublicRepositories({
    now,
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return response([repository(1, 'Portfolio', {
        owner: { login: GITHUB_OWNER.toUpperCase() },
        description: '  <strong>Public description</strong>  ',
        language: ' JavaScript ',
        fork: true,
        archived: true,
        pushed_at: '2026-12-05T12:00:00Z',
        stargazers_count: 0,
        forks_count: 2,
        license: { spdx_id: 'MIT' },
        html_url: 'javascript:alert(1)',
        homepage: 'https://untrusted.example',
        unused_internal_field: 'must not be copied',
      })]);
    },
  });

  assert.equal(GITHUB_OWNER, 'mustafa-shah-tech');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, pageUrl(1));
  assert.equal(calls[0].options.credentials, 'omit');
  assert.equal(calls[0].options.redirect, 'error');
  assert.equal(new Headers(calls[0].options.headers).has('authorization'), false);
  assert.ok(calls[0].options.signal instanceof AbortSignal);
  assert.deepEqual(result, {
    status: 'available',
    checkedAt: NOW,
    repositories: [{
      id: 1,
      name: 'Portfolio',
      url: `https://github.com/${GITHUB_OWNER}/Portfolio`,
      description: '<strong>Public description</strong>',
      language: 'JavaScript',
      fork: true,
      archived: true,
      pushedAt: '2026-12-05T12:00:00Z',
      stars: 0,
      forks: 2,
      license: 'MIT',
    }],
  });
});

test('treats malformed repository counts and an unclassified license as unavailable', async () => {
  const result = await loadPublicRepositories({
    now,
    fetchImpl: async () => response([repository(1, 'public', {
      stargazers_count: -1,
      forks_count: '2',
      license: { spdx_id: 'NOASSERTION' },
    })]),
  });
  const [{ stars, forks, license }] = result.repositories;
  assert.deepEqual({ stars, forks, license }, { stars: null, forks: null, license: null });
});

test('rejects private, uncertain, foreign-owned and malformed repositories', async () => {
  const withoutVisibility = repository(2, 'legacy-public');
  delete withoutVisibility.visibility;
  const result = await loadPublicRepositories({
    now,
    fetchImpl: async () => response([
      repository(1, 'public'),
      withoutVisibility,
      repository(3, 'private', { private: true }),
      repository(4, 'uncertain', { private: undefined }),
      repository(5, 'internal', { visibility: 'internal' }),
      repository(6, 'null-visibility', { visibility: null }),
      repository(7, 'other-owner', { owner: { login: 'someone-else' } }),
      repository(8, 'missing-owner', { owner: null }),
      repository(9, '../private'),
      repository(10, '..'),
      repository(11, 'bad%2Fpath'),
      repository(12, 'bad?query'),
      repository(13, 'x'.repeat(101)),
      repository(-1, 'negative-id'),
      repository('14', 'string-id'),
      null,
      [],
    ]),
  });

  assert.equal(result.status, 'available');
  assert.deepEqual(result.repositories.map(({ name }) => name), ['legacy-public', 'public']);
});

test('collects every page, deduplicates IDs and sorts valid push dates before names', async () => {
  const calls = [];
  const result = await loadPublicRepositories({
    now,
    fetchImpl: async (url) => {
      calls.push(url);
      if (url === pageUrl(1)) return response([
        repository(1, 'zeta', { pushed_at: '2026-12-05T10:00:00Z' }),
        repository(2, 'no-date'),
        repository(3, 'invalid-date', { pushed_at: 'not-a-date' }),
        repository(4, 'alpha', { pushed_at: '2026-12-05T10:00:00Z' }),
      ], `${nextLink(2)}, <${pageUrl(2)}>; rel="last"`);
      assert.equal(url, pageUrl(2));
      return response([
        repository(1, 'duplicate-that-must-not-create-another-card'),
        repository(5, 'latest', { pushed_at: '2026-12-06T08:00:00Z' }),
        repository(6, 'invalid-calendar-date', { pushed_at: '2026-02-30T00:00:00Z' }),
      ], `<${pageUrl(1)}>; rel="prev"`);
    },
  });

  assert.deepEqual(calls, [pageUrl(1), pageUrl(2)]);
  assert.equal(result.status, 'available');
  assert.deepEqual(result.repositories.map(({ name }) => name), [
    'latest', 'alpha', 'zeta', 'invalid-calendar-date', 'invalid-date', 'no-date',
  ]);
  assert.equal(result.repositories.find(({ id }) => id === 6).pushedAt, null);
});

test('discards every page if a later page remains unavailable after one retry', async () => {
  const calls = [];
  const result = await loadPublicRepositories({
    now,
    fetchImpl: async (url) => {
      calls.push(url);
      return url === pageUrl(1)
        ? response([repository(1, 'partial-result')], nextLink(2))
        : new Response('private details must never appear in warnings', { status: 503 });
    },
  });

  assert.deepEqual(calls, [pageUrl(1), pageUrl(2), pageUrl(2)]);
  assert.equal(result.status, 'unavailable');
  assert.equal(result.checkedAt, NOW);
  assert.deepEqual(result.repositories, []);
  assert.equal(result.warning, 'GitHub could not provide the public repository directory.');
});

test('rejects hostile or ambiguous pagination without following it', async (t) => {
  const hostileLinks = [
    `<${pageUrl(2).replace('api.github.com', 'evil.example')}>; rel="next"`,
    `<${pageUrl(2).replace('https:', 'http:')}>; rel="next"`,
    `<${pageUrl(2).replace('https://', 'https://user:password@')}>; rel="next"`,
    `<${pageUrl(2).replace('/repos?', '/followers?')}>; rel="next"`,
    `<${pageUrl(2).replace('type=owner', 'type=all')}>; rel="next"`,
    `<${pageUrl(2)}&page=3>; rel="next"`,
    `<${pageUrl(2)}&unexpected=value>; rel="next"`,
    `<${pageUrl(2)}#fragment>; rel="next"`,
    nextLink(1),
    nextLink(3),
    `${nextLink(2)}, ${nextLink(2)}`,
    '<not-a-url>; rel="next"',
    'malformed pagination',
  ];

  for (const links of hostileLinks) {
    await t.test(links, async () => {
      let calls = 0;
      const result = await loadPublicRepositories({
        now,
        fetchImpl: async () => {
          calls += 1;
          return response([repository(1, 'partial')], links);
        },
      });
      assert.equal(calls, 1);
      assert.equal(result.status, 'unavailable');
      assert.deepEqual(result.repositories, []);
      assert.equal(result.warning, 'GitHub returned invalid pagination.');
    });
  }
});

test('retries a network failure or server error once and can recover', async (t) => {
  for (const failure of ['network', 'server']) {
    await t.test(failure, async () => {
      let calls = 0;
      const result = await loadPublicRepositories({
        now,
        fetchImpl: async () => {
          calls += 1;
          if (calls === 1) {
            if (failure === 'network') throw new Error('sensitive connection details');
            return new Response('temporary error', { status: 503 });
          }
          return response([repository(1, 'recovered')]);
        },
      });
      assert.equal(calls, 2);
      assert.equal(result.status, 'available');
      assert.equal(result.repositories[0].name, 'recovered');
    });
  }
});

test('does not retry rate limits or disclose raw failures', async (t) => {
  for (const status of [403, 429]) {
    await t.test(String(status), async () => {
      let calls = 0;
      const result = await loadPublicRepositories({
        now,
        fetchImpl: async () => {
          calls += 1;
          return new Response('private server response', { status });
        },
      });
      assert.equal(calls, 1);
      assert.equal(result.status, 'unavailable');
      assert.deepEqual(result.repositories, []);
      assert.equal(result.warning, 'GitHub repository access is temporarily limited.');
    });
  }

  const result = await loadPublicRepositories({
    now,
    fetchImpl: async () => { throw new Error('private connection details'); },
  });
  assert.equal(result.warning, 'GitHub is temporarily unreachable.');
});

test('rejects malformed data while allowing a genuinely empty public account', async (t) => {
  await t.test('unexpected object', async () => {
    const result = await loadPublicRepositories({ now, fetchImpl: async () => response({ message: 'unexpected' }) });
    assert.equal(result.status, 'unavailable');
    assert.deepEqual(result.repositories, []);
    assert.equal(result.warning, 'GitHub returned an invalid repository list.');
  });
  await t.test('invalid JSON', async () => {
    const result = await loadPublicRepositories({ now, fetchImpl: async () => new Response('not JSON') });
    assert.equal(result.status, 'unavailable');
    assert.equal(result.warning, 'GitHub returned an invalid repository list.');
  });
  await t.test('empty account', async () => {
    const result = await loadPublicRepositories({ now, fetchImpl: async () => response([]) });
    assert.deepEqual(result, { status: 'available', checkedAt: NOW, repositories: [] });
  });
});

test('bounds stalled requests and aborts both timed-out attempts', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const signals = [];
  const pending = loadPublicRepositories({
    now,
    fetchImpl: (_url, { signal }) => {
      signals.push(signal);
      // Intentionally ignore abort to verify the deadline also bounds a stalled transport.
      return new Promise(() => {});
    },
  });

  t.mock.timers.tick(10_000);
  await setImmediate();
  assert.equal(signals.length, 2);
  t.mock.timers.tick(10_000);
  const result = await pending;
  assert.equal(result.status, 'unavailable');
  assert.deepEqual(result.repositories, []);
  assert.equal(result.warning, 'GitHub repository request timed out.');
  assert.ok(signals.every((signal) => signal.aborted));
});
