import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createWorker } from '../admin-auth/worker.mjs';
const origin='http://127.0.0.1:8787';
function setup(subject='owner') {
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('../admin-auth/migrations/0001_auth.sql',import.meta.url),'utf8'));
 const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(q){return {bind(...args){return {run:async()=>db.prepare(q).run(...args),first:async()=>db.prepare(q).get(...args)}}}}}};
 let calls=0;
 const worker=createWorker(async (url,opts)=>{calls++;if(url.endsWith('/token')){assert.equal(opts.body.get('client_secret'),'secret');assert.equal(opts.body.get('code_verifier').length,64);return Response.json({access_token:'private'});}assert.equal(opts.headers.Authorization,'Bearer private');return Response.json({sub:subject,email_verified:true});});
 const req=(path,headers={},method='GET')=>worker.fetch(new Request(origin+path,{headers,method}),env);
 return {db,env,worker,req,calls:()=>calls};
}
async function login(req){
 const res=await req('/auth/login');
 assert.equal(res.status,302);
 const url=new URL(res.headers.get('location'));
 assert.equal(url.origin,'https://accounts.google.com');
 assert.equal(url.searchParams.get('code_challenge_method'),'S256');
 assert.equal(url.searchParams.get('redirect_uri'),origin+'/auth/callback');
 assert.match(res.headers.get('set-cookie'),/HttpOnly; SameSite=Lax/);
 const state=url.searchParams.get('state');
 return {path:'/auth/callback?code=example&state='+state,cookie:'oauth_state='+state};
}
test('unauthorized, missing configuration and non-loopback access fail closed',async()=>{
 const {req,worker,env}=setup();
 assert.equal((await req('/auth/session')).status,401);
 assert.equal((await worker.fetch(new Request('https://example.com/auth/login'),env)).status,403);
 assert.equal((await worker.fetch(new Request(origin+'/auth/login'),{})).status,503);
});
test('state binding, expiration, PKCE, replay and owner session',async()=>{
 const {req,db,calls}=setup();
 const expired=await login(req);
 db.exec('UPDATE oauth_state SET expires=0');
 assert.equal((await req(expired.path,{Cookie:expired.cookie})).status,400);
 const flow=await login(req);
 assert.equal((await req(flow.path)).status,400);
 assert.equal(calls(),0);
 const res=await req(flow.path,{Cookie:flow.cookie});
 assert.equal(res.status,303);
 assert.equal(res.headers.get('cache-control'),'no-store');
 const session=res.headers.getSetCookie().find(x=>x.startsWith('admin_session=')).split(';')[0];
 assert.equal((await req('/auth/session',{Cookie:session})).status,200);
 assert.notEqual(db.prepare('SELECT digest FROM sessions').get().digest,session.split('=')[1]);
 assert.equal((await req(flow.path,{Cookie:flow.cookie})).status,400);
 assert.equal(calls(),2);
 assert.equal((await req('/auth/logout',{Cookie:session},'POST')).status,403);
 assert.equal((await req('/auth/logout',{Cookie:session,Origin:origin},'POST')).status,200);
 assert.equal((await req('/auth/session',{Cookie:session})).status,401);
});
test('non-owner Google account is rejected',async()=>{
 const {req,db}=setup('other');
 const flow=await login(req);
 assert.equal((await req(flow.path,{Cookie:flow.cookie})).status,403);
 assert.equal(db.prepare('SELECT count(*) AS n FROM sessions').get().n,0);
});
test('expired sessions and duplicate cookies are rejected',async()=>{
 const {req,db}=setup();
 const flow=await login(req);
 const res=await req(flow.path,{Cookie:flow.cookie});
 const session=res.headers.getSetCookie().find(x=>x.startsWith('admin_session=')).split(';')[0];
 assert.equal((await req('/auth/session',{Cookie:session+'; '+session})).status,401);
 db.exec('UPDATE sessions SET expires=0');
 assert.equal((await req('/auth/session',{Cookie:session})).status,401);
});
