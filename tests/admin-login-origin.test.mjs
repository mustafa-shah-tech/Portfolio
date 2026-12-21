import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorker } from '../admin-auth/worker.mjs';

const origin = 'https://portfolio-admin.musstafashah.workers.dev';
const worker = createWorker();
const env = { ADMIN_MODE: 'password', ADMIN_GOOGLE_SUB: 'portfolio-owner',
  ADMIN_PASSWORD_HASH: '00'.repeat(16)+':'+ '00'.repeat(32),
  DB: { prepare() { throw new Error('Unexpected database access'); } } };
const renderEnv = {...env,DB:{prepare(){return{bind(){return{run:async()=>{},first:async()=>null};}};}}};

for (const path of ['/', '/auth/login']) {
  test('hosted login form preserves same-origin POST origin: '+path, async () => {
    const res = await worker.fetch(new Request(origin+path), renderEnv);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Referrer-Policy'), 'same-origin');
    assert.match(res.headers.get('Content-Security-Policy'), /form-action 'self'/);
    assert.match(await res.text(), /<form method="post" action="\/auth\/login">.*name="login_token" value="[a-f0-9]{64}"/);
    assert.match(res.headers.get('Set-Cookie'), /^__Host-admin_login=[a-f0-9]{64}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=300; Secure$/);
  });
}
function submit(source, site, referrer) {
  const headers = {'Content-Type':'application/x-www-form-urlencoded'};
  if (source !== undefined) headers.Origin = source;
  if (site !== undefined) headers['Sec-Fetch-Site'] = site;
  if (referrer !== undefined) headers.Referer = referrer;
  return worker.fetch(new Request(origin+'/auth/login', {
    method:'POST', headers, body:'username=admin'
  }), env);
}
test('same-origin submission reaches form validation without DB access', async () => {
  const res = await submit(origin, 'same-origin');
  assert.equal(res.status, 400);
  assert.equal(await res.text(), 'Invalid request');
});
test('missing origin requires an exact same-origin referrer',async()=>{
  assert.equal((await submit(undefined,'same-origin',origin+'/auth/login')).status,400);
  assert.equal((await submit(undefined,'same-origin',origin+'.example/auth/login')).status,403);
  assert.equal((await submit('null','same-origin',origin+'/auth/login')).status,403);
});
test('malformed percent encoding and incorrect media types fail before DB access',async()=>{
  const post=(type,body)=>worker.fetch(new Request(origin+'/auth/login',{
    method:'POST',headers:{Origin:origin,'Content-Type':type},body
  }),env);
  assert.equal((await post('application/x-www-form-urlencoded','username=admin&password=%XY')).status,400);
  assert.equal((await post('application/x-www-form-urlencoded-invalid','username=admin&password=test')).status,415);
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
