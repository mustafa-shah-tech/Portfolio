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
 for(const f of ['0001_auth.sql','0013_password_attempts.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+f,import.meta.url),'utf8'));
 const env={ADMIN_MODE:'password',ADMIN_GOOGLE_SUB:'portfolio-owner',ADMIN_PASSWORD_HASH:salt+':'+pbkdf2Sync(password,Buffer.from(salt,'hex'),100000,32,'sha256').toString('hex'),DB:{prepare(q){return{bind(...a){return{first:async()=>db.prepare(q).get(...a),run:async()=>db.prepare(q).run(...a)}}}}}};
 const worker=createWorker(async()=>{throw Error('External access forbidden in test')});
 const request=(path,init={})=>worker.fetch(new Request(origin+path,init),env);
 const login=(p=password,from=origin)=>request('/auth/login',{method:'POST',headers:{Origin:from,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({username:'admin',password:p})});
 return {env,db,request,worker,login};
}
test('hosted password authentication requires HTTPS, credentials and exact origin',async()=>{
 const {env,worker,request,login}=setup();
 assert.equal((await worker.fetch(new Request('http://portfolio-admin.musstafashah.workers.dev/'),env)).status,403);
 assert.equal((await request('/admin')).status,401);
 assert.equal((await request('/auth/callback')).status,404);
 assert.equal((await login(password,'https://example.com')).status,403);
 const res=await login();assert.equal(res.status,303);
 const cookie=res.headers.get('set-cookie');assert.match(cookie,/^__Host-admin_session=/);assert.match(cookie,/; Secure/);assert.match(cookie,/HttpOnly/);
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
