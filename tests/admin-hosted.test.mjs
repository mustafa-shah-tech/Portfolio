import test from 'node:test';
import assert from 'node:assert/strict';
import { pbkdf2Sync,generateKeyPairSync,sign } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createWorker } from '../admin-auth/worker.mjs';
import { passwordRecord } from '../admin-auth/account.mjs';
const origin='https://portfolio-admin.musstafashah.workers.dev';
const password='fixture-only-long-password-123';
const salt='ab'.repeat(16);
function setup(network=async()=>{throw Error('External access forbidden in test');}){
 const db=new DatabaseSync(':memory:');
 for(const f of ['0001_auth.sql','0014_audit.sql','0015_login_challenges.sql','0016_owner_account.sql','0017_recovery.sql','0019_owner_password_algorithm.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+f,import.meta.url),'utf8'));
 const env={ADMIN_MODE:'password',ADMIN_GOOGLE_SUB:'portfolio-owner',ADMIN_PASSWORD_HASH:salt+':'+pbkdf2Sync(password,Buffer.from(salt,'hex'),100000,32,'sha256').toString('hex'),DB:{prepare(q){return{bind(...a){return{first:async()=>db.prepare(q).get(...a),run:async()=>db.prepare(q).run(...a),all:async()=>({results:db.prepare(q).all(...a)})}}}}}};
 const worker=createWorker(network);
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

const enrollment=readFileSync(new URL('../admin-auth/owner-enrollment.sql',import.meta.url),'utf8');

test('production-format legacy credentials keep their exact UTF-8 and form-encoded password',async()=>{
 const {env,db,request,form,submit,sessionCookie,accountRequest}=setup();
 const legacy='  fixture +&=% Grüß 漢字  ';
 env.ADMIN_PASSWORD_HASH=salt+':'+pbkdf2Sync(legacy,Buffer.from(salt,'hex'),100000,32,'sha256').toString('hex');
 assert.equal((await submit(await form(),legacy.trim(),origin)).status,401);
 const signedIn=await submit(await form(),legacy,origin,{username:' Admin '});
 assert.equal(signedIn.status,303);
 const session=sessionCookie(signedIn);
 assert.equal((await accountRequest(session,{action:'initialize',currentPassword:legacy})).status,200);
 assert.equal(db.prepare('SELECT password_algorithm FROM owner_account').get().password_algorithm,'scrypt-n16384-r8-p5-v1');
 delete env.ADMIN_PASSWORD_HASH;
 assert.equal((await submit(await form(),legacy,origin)).status,303);
 assert.equal((await request('/auth/session',{headers:{Cookie:session}})).status,200);
});

test('private owner enrollment preserves existing drafts and starts a fresh sign-in quota',async()=>{
 const {db,env,request,form,submit,login,sessionCookie,accountRequest}=setup();
 db.exec(readFileSync(new URL('../admin-auth/migrations/0009_cv_drafts.sql',import.meta.url),'utf8'));
 db.prepare('INSERT INTO cv_drafts VALUES(?,?,?,?)').run('portfolio-owner','{"fixture":"keep"}',7,100);
 const replacement='a new private fixture password + & %';
 const record=await passwordRecord(replacement);
 const provision=()=>db.prepare(enrollment).get('portfolio.owner',record.salt,record.passwordHash);
 const legacySession=sessionCookie(await login());
 assert.equal(provision(),undefined,'An active owner session blocks management enrollment');
 db.exec('UPDATE sessions SET expires=0');
 for(let i=0;i<4;i++)assert.equal((await login('incorrect')).status,401);
 assert.equal((await login()).status,429);
 assert.equal(provision().version,1);
 assert.equal(provision(),undefined,'Management enrollment cannot overwrite a configured owner');
 assert.equal(db.prepare('SELECT COUNT(*) AS count FROM sessions').get().count,1);
 assert.equal((await request('/auth/session',{headers:{Cookie:legacySession}})).status,401);
 assert.equal((await submit(await form(),password,origin,{username:'admin'})).status,401);
 const loginAfterEnrollment=await submit(await form(),replacement,origin,{username:'portfolio.owner'});
 assert.equal(loginAfterEnrollment.status,303);
 const {username,initialized}=await (await accountRequest(sessionCookie(loginAfterEnrollment))).json();
 assert.deepEqual({username,initialized},{username:'portfolio.owner',initialized:true});
 assert.equal(db.prepare('SELECT payload FROM cv_drafts').get().payload,'{"fixture":"keep"}');
 assert.equal(db.prepare("SELECT attempts FROM owner_attempt_windows WHERE operation='sign-in'").get().attempts,5);
 assert.ok(env.ADMIN_PASSWORD_HASH);
});

test('private verifier upgrade preserves the existing managed credential and drafts',async()=>{
 const {db,request,form,submit,sessionCookie,accountRequest}=setup();
 db.exec(readFileSync(new URL('../admin-auth/migrations/0009_cv_drafts.sql',import.meta.url),'utf8'));
 db.prepare('INSERT INTO cv_drafts VALUES(?,?,?,?)').run('portfolio-owner','{"fixture":"keep"}',7,100);
 const current='  fixture +&=% \u00fc\u00df \u6f22\u5b57  ';
 const oldHash=pbkdf2Sync(current,Buffer.from(salt,'hex'),600000,32,'sha256').toString('hex');
 db.prepare("INSERT INTO owner_account(id,username,salt,password_hash,iterations,version,created,updated) VALUES('portfolio-owner','portfolio.owner',?,?,600000,4,100,100)").run(salt,oldHash);
 const previous=db.prepare('SELECT * FROM owner_account').get();
 assert.equal(previous.password_algorithm,'pbkdf2-sha256');
 const loginAs=async(pass,username=' portfolio.owner ') => submit(await form(),pass,origin,{username});
 const unavailable=await loginAs(current);
 assert.equal(unavailable.status,503);
 assert.match(await unavailable.text(),/one-time private password upgrade/);
 assert.equal(db.prepare('SELECT count(*) AS count FROM owner_attempt_windows').get().count,0);

 function privateVerifier(candidate) {
  const helper=fileURLToPath(new URL('../scripts/admin-owner-credential.mjs',import.meta.url));
  const processResult=spawnSync(process.execPath,[helper],{input:JSON.stringify({password:candidate,previous}),encoding:'utf8'});
  assert.equal(processResult.status,0);
  assert.equal(processResult.stderr,'');
  return JSON.parse(processResult.stdout);
 }
 assert.deepEqual(privateVerifier(current.trim()),{matched:false});
 const record=privateVerifier(current);
 assert.equal(record.matched,true);
 const upgrade=db.prepare(readFileSync(new URL('../admin-auth/owner-verifier-upgrade.sql',import.meta.url),'utf8'));
 assert.equal(upgrade.get(record.salt,record.passwordHash,'3'),undefined);
 assert.equal(upgrade.get(record.salt,record.passwordHash,'4').version,5);
 assert.equal(upgrade.get(record.salt,record.passwordHash,'5'),undefined);
 assert.equal((await loginAs(password,'admin')).status,401);
 assert.equal((await loginAs(current.trim())).status,401);
 const signIn=await loginAs(current);
 assert.equal(signIn.status,303);
 const cookie=sessionCookie(signIn);
 const dashboard=await request('/admin',{headers:{Cookie:cookie}});
 assert.equal(dashboard.status,200);
 const {username,initialized}=await (await accountRequest(cookie)).json();
 assert.deepEqual({username,initialized},{username:'portfolio.owner',initialized:true});
 assert.equal(db.prepare('SELECT payload FROM cv_drafts').get().payload,'{"fixture":"keep"}');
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

test('recovery verifies email, returns generic reset responses, and revokes sessions after single-use reset',async()=>{
 const {env,db,login,sessionCookie,request,accountRequest}=setup();
 const inbox=[];
 env.RECOVERY_MAILER={fetch:async(url,init)=>{
  assert.equal(url,'https://recovery-mailer.internal/send');
  inbox.push(JSON.parse(init.body));
  return new Response('',{status:200});
 }};
 async function recover(action,fields){
  const page=await request('/auth/recovery/'+action);
  assert.equal(page.status,200);
  assert.equal(page.headers.get('Referrer-Policy'),'no-referrer');
  const form=(await page.text()).match(/name="challenge" value="([a-f0-9]+)"/);
  return request('/auth/recovery/'+action,{method:'POST',headers:{Origin:origin,Cookie:sessionCookie(page),'Content-Type':'application/json'},body:JSON.stringify({challenge:form[1],...fields})});
 }
 const extractToken=message=>message.text.match(/#([a-f0-9]{64})/)[1];
 const session=sessionCookie(await login());
 assert.equal((await accountRequest(session,{action:'initialize',currentPassword:password})).status,200);
 const email='owner@example.com';
 const change={action:'recovery-email',currentPassword:password,email};
 assert.equal((await accountRequest(session,{...change,currentPassword:'incorrect'})).status,401);
 assert.equal((await accountRequest(session,change)).status,200);
 assert.equal(inbox.length,1);
 assert.equal((await (await accountRequest(session)).json()).recoveryEmail,null);
 const verification=extractToken(inbox[0]);
 const stored=db.prepare('SELECT digest FROM recovery_challenges WHERE purpose=?').get('verify').digest;
 assert.notEqual(verification,stored);
 const verified=await recover('verify',{token:verification});
 assert.equal(verified.status,200);
 assert.equal((await recover('verify',{token:verification})).status,400);
 assert.equal((await request('/auth/session',{headers:{Cookie:session}})).status,401);
 const afterVerify=sessionCookie(await login());
 assert.equal((await (await accountRequest(afterVerify)).json()).recoveryEmail,email);
 const unknown=await recover('forgot',{email:'unknown@example.com'});
 assert.equal(inbox.length,1);
 const known=await recover('forgot',{email});
 assert.equal(await unknown.text(),await known.text());
 assert.equal(inbox.length,2);
 const expiring=extractToken(inbox[1]);
 db.exec("UPDATE recovery_challenges SET expires=0 WHERE purpose='reset'");
 const next='fixture reset credential - long and unique';
 assert.equal((await recover('reset',{token:expiring,password:next,confirmation:next})).status,400);
 await recover('forgot',{email});
 const resetToken=extractToken(inbox[2]);
 assert.equal((await recover('reset',{token:resetToken,password:next,confirmation:'mismatch'})).status,400);
 assert.equal((await recover('reset',{token:resetToken,password:next,confirmation:next})).status,200);
 assert.equal((await recover('reset',{token:resetToken,password:next,confirmation:next})).status,400);
 assert.equal((await request('/auth/session',{headers:{Cookie:afterVerify}})).status,401);
 assert.equal((await login()).status,401);
 assert.equal((await login(next)).status,303);
 assert.equal(inbox[3].to,email);
 assert.doesNotMatch(JSON.stringify(inbox[3]),/#|password reset token/i);
});

test('hosted Google sign-in requires PKCE, signed claims and the provisioned owner subject',async()=>{
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const clientId='fixture.apps.googleusercontent.com',owner='fixture_owner';
 const kid='fixture-key';
 const jwk={...publicKey.export({format:'jwk'}),kid,alg:'RS256',use:'sig'};
 const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
 let authorization,claims={},exchangeCount=0;
 const {env,login,sessionCookie,request,accountRequest}=setup(async(url,init)=>{
  if(url==='https://www.googleapis.com/oauth2/v3/certs')return Response.json({keys:[jwk]});
  assert.equal(url,'https://oauth2.googleapis.com/token');
  assert.equal(init.redirect,'error');
  assert.equal(init.body.get('redirect_uri'),origin+'/auth/google/callback');
  assert.equal(init.body.get('client_id'),clientId);
  const bytes=new TextEncoder().encode(init.body.get('code_verifier'));
  const actual=Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('base64url');
  assert.equal(actual,authorization.get('code_challenge'));
  exchangeCount++;
  const now=Math.floor(Date.now()/1000);
  const header=encode({alg:'RS256',kid});
  const payload=encode({iss:'https://accounts.google.com',aud:clientId,sub:owner,nonce:authorization.get('nonce'),email_verified:true,exp:now+300,iat:now,...claims});
  return Response.json({id_token:header+'.'+payload+'.'+sign('sha256',Buffer.from(header+'.'+payload),privateKey).toString('base64url')});
 });
 assert.equal((await request('/auth/google')).status,404);
 assert.equal((await request('/auth/recovery/forgot')).status,404);
 const session=sessionCookie(await login());
 await accountRequest(session,{action:'initialize',currentPassword:password});
 Object.assign(env,{ADMIN_GOOGLE_CLIENT_ID:clientId,ADMIN_GOOGLE_CLIENT_SECRET:'fixture',ADMIN_GOOGLE_OWNER_SUB:owner});
 async function begin(){
  const res=await request('/auth/google');
  assert.equal(res.status,302);
  authorization=new URL(res.headers.get('Location')).searchParams;
  assert.equal(authorization.get('code_challenge_method'),'S256');
  assert.match(res.headers.get('Set-Cookie'),/^__Host-admin_google=.*Secure$/);
  const path='/auth/google/callback?'+new URLSearchParams({state:authorization.get('state'),code:'fixture-code'});
  return {path,Cookie:sessionCookie(res)};
 }
 for(const invalid of [{sub:'other'},{nonce:'wrong'},{aud:'another-client'},{iss:'https://example.com'},{exp:0}]){
  claims=invalid;
  const {path,Cookie}=await begin();
  assert.equal((await request(path,{headers:{Cookie}})).status,403);
 }
 claims={};
 const {path,Cookie}=await begin();
 assert.equal((await request(path)).status,400);
 const success=await request(path,{headers:{Cookie}});
 assert.equal(success.status,303);
 assert.equal(success.headers.get('Location'),'/admin');
 assert.equal((await request('/auth/session',{headers:{Cookie:sessionCookie(success)}})).status,200);
 assert.equal((await request(path,{headers:{Cookie}})).status,400);
 assert.equal(exchangeCount,6);
});

test('hosted audit records login and account outcomes without storing credentials or session data',async()=>{
 const {env,db,request,login,sessionCookie,accountRequest}=setup();
 env.ADMIN_AUDIT='enabled';
 assert.equal((await request('/api/audit')).status,401);
 assert.equal((await login('invalid-fixture-password')).status,401);
 const session=sessionCookie(await login());
 const sessionHeaders={Cookie:session};
 assert.equal((await accountRequest(session,{action:'initialize',currentPassword:password})).status,200);
 const result=await request('/api/audit',{headers:sessionHeaders});
 assert.equal(result.status,200);
 assert.equal(result.headers.get('Cache-Control'),'no-store');
 assert.equal(result.headers.get('Strict-Transport-Security'),'max-age=31536000');
 const raw=await result.text();
 const {events}=JSON.parse(raw);
 assert.deepEqual(events.map(({action,status})=>[action,status]),[['account:initialize',200],['login',303],['login',401]]);
 for(const value of [password,'invalid-fixture-password',session,env.ADMIN_PASSWORD_HASH])assert.ok(!raw.includes(value));
 assert.equal((await request('/api/audit',{method:'POST',headers:sessionHeaders})).status,405);
 assert.equal(db.prepare('SELECT COUNT(*) AS count FROM audit_events').get().count,3);
});
