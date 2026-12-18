import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorker } from '../admin-auth/worker.mjs';

const origin = 'https://portfolio-admin.musstafashah.workers.dev';
const worker = createWorker();
const env = { ADMIN_MODE: 'password', ADMIN_GOOGLE_SUB: 'portfolio-owner',
  ADMIN_PASSWORD_HASH: '00'.repeat(16)+':'+ '00'.repeat(32),
  DB: { prepare() { throw new Error('Unexpected database access'); } } };

for (const path of ['/', '/auth/login']) {
  test('hosted login form preserves same-origin POST origin: '+path, async () => {
    const res = await worker.fetch(new Request(origin+path), env);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Referrer-Policy'), 'same-origin');
    assert.match(res.headers.get('Content-Security-Policy'), /form-action 'self'/);
    assert.match(await res.text(), /<form method="post" action="\/auth\/login">/);
  });
}
function submit(source, site) {
  const headers = {'Content-Type':'application/x-www-form-urlencoded'};
  if (source !== undefined) headers.Origin = source;
  if (site !== undefined) headers['Sec-Fetch-Site'] = site;
  return worker.fetch(new Request(origin+'/auth/login', {
    method:'POST', headers, body:'username=admin'
  }), env);
}
test('same-origin submission reaches form validation without DB access', async () => {
  const res = await submit(origin, 'same-origin');
  assert.equal(res.status, 400);
  assert.equal(await res.text(), 'Invalid request');
});
for (const [source, site] of [[undefined,'same-origin'],['null','same-origin'],['https://evil.example','cross-site'],[origin,'cross-site'],[origin,'same-site']]) {
  test('reject invalid login origin: '+source+' / '+site, async () => {
    const res = await submit(source, site);
    assert.equal(res.status, 403);
    assert.equal(await res.text(), 'Invalid origin');
  });
}
test('protected logout retains origin check', async () => {
  const res = await worker.fetch(new Request(origin+'/auth/logout', {
    method:'POST', headers:{Origin:'https://evil.example','Sec-Fetch-Site':'cross-site'}
  }), env);
  assert.equal(res.status,403);
  assert.equal(await res.text(),'Invalid origin');
});
