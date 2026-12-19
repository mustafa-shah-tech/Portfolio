import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGitHubActivity } from '../src/lib/github-activity.ts';

const owner = 'mustafa-shah-tech';
const directory = async () => ({ status: 'available', repositories: [{ name: 'Portfolio' }] });
const event = (id, data = {}) => ({
  id: String(id), type: 'PushEvent', public: true,
  created_at: '2026-12-06T12:00:00Z', actor: { login: owner },
  repo: { name: `${owner}/Portfolio` }, ...data,
});

test('returns an ordered, capped, deduplicated snapshot of eligible public events', async () => {
  const { events } = await loadGitHubActivity((url, options) => {
    assert.equal(url, `https://api.github.com/users/${owner}/events/public?per_page=30`);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    return Promise.resolve(Response.json([
      ...Array.from({ length: 7 }, (_, index) => event(index)),
      event(0), event(8, { type: 'ReleaseEvent', created_at: '2026-12-06T13:00:00Z' }),
      event(9, { public: false }), event(10, { repo: { name: 'other/mine' } }),
      event(11, { repo: { name: `${owner}/..` } }), event(12, { actor: { login: 'other' } }),
      event(13, { type: 'UnknownEvent' }), event(14, { created_at: 'invalid' }),
      event(15, { repo: { name: `${owner}/retired-project` }, created_at: '2026-12-07T12:00:00Z' }),
    ]));
  }, directory);
  assert.equal(events.length, 6);
  assert.deepEqual(events[0], {
    id: '8', label: 'Release activity', repository: 'Portfolio',
    url: `https://github.com/${owner}/Portfolio`, date: '2026-12-06T13:00:00.000Z',
  });
  assert.deepEqual(events.slice(1).map(({ id }) => id), ['0', '1', '2', '3', '4']);
});

test('distinguishes an empty feed from a failed or malformed response', async () => {
  assert.deepEqual((await loadGitHubActivity(async () => Response.json([]))).events, []);
  assert.equal((await loadGitHubActivity(async () => Response.json({}, { status: 429 }))).events, null);
  assert.equal((await loadGitHubActivity(async () => Response.json({}))).events, null);
  assert.equal((await loadGitHubActivity(() => Promise.reject(new Error('network')))).events, null);
});

test('retries a transient failure once and skips retries when rate limited', async () => {
  let attempts = 0;
  const recovered = await loadGitHubActivity(() => {
    attempts += 1;
    return Promise.resolve(attempts === 1 ? new Response(null, { status: 503 }) : Response.json([event(1)]));
  }, directory);
  assert.equal(attempts, 2);
  assert.equal(recovered.events.length, 1);

  attempts = 0;
  const limited = await loadGitHubActivity(() => {
    attempts += 1;
    return Promise.resolve(new Response(null, { status: 429 }));
  });
  assert.equal(attempts, 1);
  assert.equal(limited.events, null);
});

test('never exposes stale activity when the public repository inventory cannot be verified', async () => {
  const result = await loadGitHubActivity(async () => Response.json([event(1)]), async () => ({status:'unavailable',repositories:[]}));
  assert.equal(result.events, null);
});
