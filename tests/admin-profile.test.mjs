import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createWorker } from '../admin-auth/worker.mjs';
import { identity,originalProfile,validateProfile,profilePreview,profileScript } from '../admin-auth/profile.mjs';
import { siteMetadata } from '../src/data/site.ts';
import { professionalIdentity } from '../src/data/profile.ts';
const origin='http://127.0.0.1:8787',session='d'.repeat(64);
const hash=x=>createHash('sha256').update(x).digest('hex');
const headers={Cookie:'admin_session='+session,Origin:origin,'X-CSRF-Token':hash('portfolio-admin-csrf:v1:'+session),'Content-Type':'application/json'};
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const n of ['0001_auth.sql','0002_project_drafts.sql','0003_blog_drafts.sql','0004_profile_drafts.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+n,import.meta.url),'utf8'));
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(session),'owner',Math.floor(Date.now()/1000)+3600);
 const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(q){return{bind(...args){return{first:async()=>db.prepare(q).get(...args),run:async()=>db.prepare(q).run(...args)}}}}}};
 const worker=createWorker(async()=>{throw Error('Unexpected network')});
 const req=(p,h={},body)=>worker.fetch(new Request(origin+p,{headers:h,method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body)}),env);
 return {req,db,env};
}
test('profile uses shared immutable identity and validates biography only',()=>{
 assert.equal(identity.name,siteMetadata.name);assert.equal(identity.location,professionalIdentity.location);
 assert.deepEqual(validateProfile(originalProfile),originalProfile);
 const about=readFileSync(new URL('../src/pages/about.astro',import.meta.url),'utf8');
 for(const k of ['approach','priorities','careerDirection'])assert.ok(about.includes(originalProfile[k]));
 for(const bad of [{...originalProfile,name:'Other'},{...originalProfile,intro:''},{...originalProfile,intro:'<script>'},{...originalProfile,summary:'x'.repeat(4001)},{...originalProfile,developmentNote:null}])assert.throws(()=>validateProfile(bad));
 assert.doesNotThrow(()=>new Function(profileScript));
 assert.match(profilePreview({...originalProfile,intro:'A & B'}),/A &amp; B/);
});
test('profile preview requires owner and CSRF and does not persist',async()=>{
 const {req,db}=setup();const body={profile:{...originalProfile,intro:'Draft introduction'},revision:0};
 assert.equal((await req('/admin/profile')).status,401);
 assert.equal((await req('/api/profile')).status,401);
 assert.equal((await req('/api/profile/preview',{...headers,'X-CSRF-Token':'bad'},body)).status,403);
 assert.equal((await req('/api/profile/preview',{...headers,Origin:'https://example.com'},body)).status,403);
 assert.equal((await req('/api/profile/preview',headers,{...body,identity:{name:'Other'}})).status,400);
 const r=await req('/api/profile/preview',headers,body);assert.equal(r.status,200);assert.match((await r.json()).preview,/Draft introduction/);
 assert.equal(db.prepare('SELECT count(*) n FROM profile_drafts').get().n,0);
 assert.equal((await req('/admin/profile',headers)).status,200);
});
test('profile drafts are isolated and revision conflicts rejected',async()=>{
 const {req,db,env}=setup();const body={profile:{...originalProfile,intro:'Local draft'},revision:0};
 const results=await Promise.all([req('/api/profile/draft',headers,body),req('/api/profile/draft',headers,body)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 const d=await (await req('/api/profile',headers)).json();assert.equal(d.profile.intro,'Local draft');assert.deepEqual(d.identity,identity);assert.equal(d.revision,1);
 assert.notEqual(originalProfile.intro,'Local draft');
 env.ADMIN_GOOGLE_SUB='other';assert.equal((await req('/api/profile',headers)).status,401);
 assert.equal(db.prepare('SELECT count(*) n FROM profile_drafts').get().n,1);
});
