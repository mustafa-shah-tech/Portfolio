import test from 'node:test';
import assert from 'node:assert/strict';
import { pbkdf2Sync } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createWorker } from '../admin-auth/worker.mjs';
const origin='https://portfolio-admin.musstafashah.workers.dev';
const password='fixture-only-long-password-123';
const salt='ab'.repeat(16);
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const f of ['0001_auth.sql','0013_password_attempts.sql','0015_login_challenges.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+f,import.meta.url),'utf8'));
 const env={ADMIN_MODE:'password',ADMIN_GOOGLE_SUB:'portfolio-owner',ADMIN_PASSWORD_HASH:salt+':'+pbkdf2Sync(password,Buffer.from(salt,'hex'),100000,32,'sha256').toString('hex'),DB:{prepare(q){return{bind(...a){return{first:async()=>db.prepare(q).get(...a),run:async()=>db.prepare(q).run(...a)}}}}}};
 const worker=createWorker(async()=>{throw Error('External access forbidden in test')});
 const request=(path,init={})=>worker.fetch(new Request(origin+path,init),env);
 async function form() {
  const res=await request('/auth/login');
  assert.equal(res.status,200);
  const value=(await res.text()).match(/name="login_token" value="([a-f0-9]+)"/)[1];
  return {browser:res.headers.get('Set-Cookie').split(';')[0],value};
 }
 function submit({browser,value},p=password,from=origin,changes={}) {
  const body=new URLSearchParams({username:'admin',password:p});
  if(value!==undefined)body.set('login_token',value);
  if(changes.duplicate)body.append(changes.duplicate,'duplicate');
  return request('/auth/login',{method:'POST',headers:{Origin:from,Cookie:[browser,changes.session].filter(Boolean).join('; '),'Content-Type':'application/x-www-form-urlencoded'},body});
 }
 const login=async(p,from)=>submit(await form(),p,from);
 return {env,db,request,worker,login,form,submit};
}
test('hosted password authentication requires HTTPS, credentials and exact origin',async()=>{
 const {env,worker,request,login}=setup();
 assert.equal((await worker.fetch(new Request('http://portfolio-admin.musstafashah.workers.dev/'),env)).status,403);
 assert.equal((await request('/admin')).status,401);
 assert.equal((await request('/auth/callback')).status,404);
 assert.equal((await login(password,'https://example.com')).status,403);
 const res=await login();assert.equal(res.status,303);
 const [cookie,cleared]=res.headers.getSetCookie();assert.match(cookie,/^__Host-admin_session=/);assert.match(cookie,/; Secure/);assert.match(cookie,/HttpOnly/);
 assert.match(cleared,/^__Host-admin_login=;.*Max-Age=0/);
 const h={Cookie:cookie.split(';')[0]};
 const session=await request('/auth/session',{headers:h});assert.equal(session.status,200);
 assert.equal((await request('/auth/logout',{method:'POST',headers:{...h,Origin:origin}})).status,403);
 assert.equal((await request('/auth/logout',{method:'POST',headers:{...h,Origin:origin,'X-CSRF-Token':session.headers.get('X-CSRF-Token')}})).status,200);
 assert.equal((await request('/auth/session',{headers:h})).status,401);
 delete env.ADMIN_PASSWORD_HASH;assert.equal((await request('/')).status,503);
});
test('hosted login quota is enforced before password verification',async()=>{
 const {login,db}=setup();
 for(let i=0;i<5;i++)assert.equal((await login('wrong')).status,401);
 assert.equal((await login()).status,429);
 db.exec('UPDATE password_attempts SET bucket=0');
 assert.equal((await login()).status,303);
});
test('hosted login challenge is bound to the browser and consumed once',async()=>{
 const {db,form,submit}=setup();
 const first=await form(), second=await form();
 assert.equal((await submit({browser:second.browser,value:first.value})).status,403);
 assert.equal((await submit({browser:first.browser})).status,403);
 assert.equal((await submit({...first,value:'a'.repeat(64)})).status,403);
 assert.equal(db.prepare('SELECT COUNT(*) AS count FROM password_attempts').get().count,0);
 const results=await Promise.all([submit(first),submit(first)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[303,403]);
 assert.equal(db.prepare('SELECT COUNT(*) AS count FROM sessions').get().count,1);
 assert.equal((await submit(first)).status,403);
});
test('expired and duplicate hosted login form fields cannot authenticate',async()=>{
 const {db,form,submit}=setup();
 const expired=await form();
 db.exec('UPDATE login_challenges SET expires=0');
 assert.equal((await submit(expired)).status,403);
 const valid=await form();
 for(const duplicate of ['username','password','login_token']){
  assert.equal((await submit(valid,password,origin,{duplicate})).status,400);
 }
 assert.equal((await submit(valid)).status,303);
});
test('hosted dashboard navigation redirects expired sessions and rotates an existing session at login',async()=>{
 const {request,login,form,submit}=setup();
 const [previous]=(await login()).headers.getSetCookie();
 const current=await submit(await form(),password,origin,{session:previous.split(';')[0]});
 const [next]=current.headers.getSetCookie();
 assert.notEqual(previous,next);
 assert.equal((await request('/auth/session',{headers:{Cookie:previous.split(';')[0]}})).status,401);
 const navigation={'Sec-Fetch-Site':'cross-site','Sec-Fetch-Mode':'navigate','Sec-Fetch-Dest':'document'};
 const signedOut=await request('/admin',{headers:navigation});
 assert.equal(signedOut.status,303);
 assert.equal(signedOut.headers.get('Location'),'/auth/login?session=expired');
 assert.equal((await request('/admin',{headers:{...navigation,Cookie:next.split(';')[0]}})).status,200);
 assert.equal((await request('/api/overview',{headers:{...navigation,Cookie:next.split(';')[0]}})).status,403);
});
