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
 for(const f of ['0001_auth.sql','0015_login_challenges.sql','0016_owner_account.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+f,import.meta.url),'utf8'));
 const env={ADMIN_MODE:'password',ADMIN_GOOGLE_SUB:'portfolio-owner',ADMIN_PASSWORD_HASH:salt+':'+pbkdf2Sync(password,Buffer.from(salt,'hex'),100000,32,'sha256').toString('hex'),DB:{prepare(q){return{bind(...a){return{first:async()=>db.prepare(q).get(...a),run:async()=>db.prepare(q).run(...a),all:async()=>({results:db.prepare(q).all(...a)})}}}}}};
 const worker=createWorker(async()=>{throw Error('External access forbidden in test')});
 const request=(path,init={})=>worker.fetch(new Request(origin+path,init),env);
 async function form() {
  const res=await request('/auth/login');
  assert.equal(res.status,200);
  const value=(await res.text()).match(/name="login_token" value="([a-f0-9]+)"/)[1];
  return {browser:res.headers.get('Set-Cookie').split(';')[0],value};
 }
 function submit({browser,value},p=password,from=origin,changes={}) {
  const body=new URLSearchParams({username:changes.username||'admin',password:p});
  if(value!==undefined)body.set('login_token',value);
  if(changes.duplicate)body.append(changes.duplicate,'duplicate');
  return request('/auth/login',{method:'POST',headers:{Origin:from,Cookie:[browser,changes.session].filter(Boolean).join('; '),'Content-Type':'application/x-www-form-urlencoded',...(changes.ip?{'CF-Connecting-IP':changes.ip}:{})},body});
 }
 const login=async(p,from)=>submit(await form(),p,from);
 const sessionCookie=response=>response.headers.getSetCookie()[0].split(';')[0];
 async function accountRequest(cookie,data,overrides={}) {
  const auth=await request('/auth/session',{headers:{Cookie:cookie}});
  return request('/api/account',{method:data?'POST':'GET',headers:{Cookie:cookie,Origin:origin,'X-CSRF-Token':auth.headers.get('X-CSRF-Token')||'','Content-Type':'application/json',...overrides},...(data?{body:JSON.stringify(data)}:{})});
 }
 return {env,db,request,worker,login,form,submit,sessionCookie,accountRequest};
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
 const {login,db,submit,form}=setup();
 for(let i=0;i<5;i++)assert.equal((await login('wrong')).status,401);
 assert.equal((await login()).status,429);
 assert.equal((await submit(await form(),password,origin,{ip:'192.0.2.19'})).status,303);
 db.exec('UPDATE owner_attempt_windows SET bucket=0');
 assert.equal((await login()).status,303);
});
test('hosted login challenge is bound to the browser and consumed once',async()=>{
 const {db,form,submit}=setup();
 const first=await form(), second=await form();
 assert.equal((await submit({browser:second.browser,value:first.value})).status,403);
 assert.equal((await submit({browser:first.browser})).status,403);
 assert.equal((await submit({...first,value:'a'.repeat(64)})).status,403);
 assert.equal(db.prepare('SELECT COUNT(*) AS count FROM owner_attempt_windows').get().count,0);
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
test('only the existing owner can initialize once, even with concurrent requests',async()=>{
 const {db,request,login,sessionCookie,accountRequest}=setup();
 const data={action:'initialize',currentPassword:password};
 assert.equal((await accountRequest('',data)).status,401);
 const cookie=sessionCookie(await login());
 assert.equal((await accountRequest(cookie,data,{'X-CSRF-Token':'invalid'})).status,403);
 assert.equal((await accountRequest(cookie,{...data,currentPassword:'incorrect'})).status,401);
 assert.equal(db.prepare('SELECT COUNT(*) AS count FROM owner_account').get().count,0);
 const results=await Promise.all([accountRequest(cookie,data),accountRequest(cookie,data)]);
 assert.deepEqual(results.map(result=>result.status).sort(),[200,409]);
 const owner=db.prepare('SELECT id,username,password_hash,iterations FROM owner_account').get();
 assert.deepEqual([owner.id,owner.username,owner.iterations],['portfolio-owner','admin',600000]);
 assert.match(owner.password_hash,/^[a-f0-9]{64}$/);
 assert.equal((await request('/auth/session',{headers:{Cookie:cookie}})).status,200);
 assert.equal((await login()).status,303);
});
test('changing username and password revokes all sessions and disables legacy fallback',async()=>{
 const {env,login,form,submit,sessionCookie,accountRequest,request}=setup();
 const first=sessionCookie(await login());
 assert.equal((await accountRequest(first,{action:'initialize',currentPassword:password})).status,200);
 const other=sessionCookie(await login());
 assert.equal((await accountRequest(first,{action:'username',username:'owner not valid',currentPassword:password})).status,400);
 const change=await accountRequest(first,{action:'username',username:' Portfolio.Owner ',currentPassword:password});
 assert.equal(change.status,200);
 assert.equal((await change.json()).signIn,true);
 for(const Cookie of [first,other])assert.equal((await request('/auth/session',{headers:{Cookie}})).status,401);
 const nextPassword='new fixture credential - long and unique';
 const loginAs=async(pass,ip)=>submit(await form(),pass,origin,{username:'portfolio.owner',ip});
 assert.equal((await login()).status,401);
 const current=sessionCookie(await loginAs(password,'192.0.2.30'));
 assert.equal((await accountRequest(current,{action:'password',currentPassword:password,password:nextPassword,confirmation:'mismatch'})).status,400);
 assert.equal((await accountRequest(current,{action:'password',currentPassword:password,password:nextPassword,confirmation:nextPassword})).status,200);
 assert.equal((await request('/auth/session',{headers:{Cookie:current}})).status,401);
 assert.equal((await loginAs(password,'192.0.2.30')).status,401);
 assert.equal((await loginAs(nextPassword,'192.0.2.30')).status,303);
 delete env.ADMIN_PASSWORD_HASH;
 assert.equal((await loginAs(nextPassword,'192.0.2.30')).status,303);
});
test('owner can revoke another session without exposing session credentials, then sign out everywhere',async()=>{
 const {db,login,sessionCookie,accountRequest,request}=setup();
 const first=sessionCookie(await login());
 await accountRequest(first,{action:'initialize',currentPassword:password});
 const second=sessionCookie(await login());
 const {sessions}=await (await accountRequest(first)).json();
 assert.equal(sessions.length,2);
 const other=sessions.find(session=>!session.current);
 const keys=db.prepare('SELECT digest FROM sessions').all().map(row=>row.digest);
 assert.ok(!keys.includes(other.id));
 assert.equal((await accountRequest(first,{action:'revoke',sessionId:other.id,currentPassword:password})).status,200);
 assert.equal((await request('/auth/session',{headers:{Cookie:second}})).status,401);
 assert.equal((await request('/auth/session',{headers:{Cookie:first}})).status,200);
 assert.equal((await accountRequest(first,{action:'signout-all',currentPassword:password})).status,200);
 assert.equal((await request('/auth/session',{headers:{Cookie:first}})).status,401);
});
