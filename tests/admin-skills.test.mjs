import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createWorker } from '../admin-auth/worker.mjs';
import { originalSkills,validateSkills,skillsPreview,skillsScript } from '../admin-auth/skills.mjs';
const origin='http://127.0.0.1:8787',session='e'.repeat(64);
const hash=x=>createHash('sha256').update(x).digest('hex');
const headers={Cookie:'admin_session='+session,Origin:origin,'X-CSRF-Token':hash('portfolio-admin-csrf:v1:'+session),'Content-Type':'application/json'};
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const n of ['0001_auth.sql','0005_skills_drafts.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+n,import.meta.url),'utf8'));
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(session),'owner',Math.floor(Date.now()/1000)+3600);
 const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(q){return{bind(...args){return{first:async()=>db.prepare(q).get(...args),run:async()=>db.prepare(q).run(...args)}}}}}};
 const worker=createWorker(async()=>{throw Error('Unexpected network')});
 const req=(p,h={},body)=>worker.fetch(new Request(origin+p,{headers:h,method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body)}),env);
 return {req,db,env};
}
test('skills schema preserves original data and rejects invalid categories and project references',()=>{
 assert.deepEqual(validateSkills(originalSkills),originalSkills);
 for(const mutate of [d=>d.groups[0].id='unknown',d=>d.groups[0].icon='new',d=>d.groups[0].entries[0].projects=['missing'],d=>d.groups[0].entries[0].projects=['khaata','khaata'],d=>d.groups[0].entries[0].name='<script>',d=>d.groups[0].entries[0].name=d.groups[0].entries[1].name,d=>d.core.push('unknown'),d=>d.groups.pop()]){
  const d=structuredClone(originalSkills);mutate(d);assert.throws(()=>validateSkills(d));
 }
 assert.doesNotThrow(()=>new Function(skillsScript));
 assert.match(skillsPreview(originalSkills),/HTML &amp; CSS/);
});
test('skills preview is authenticated, CSRF protected and non-persistent',async()=>{
 const {req,db}=setup();const body={skills:originalSkills,revision:0};
 assert.equal((await req('/admin/skills')).status,401);
 assert.equal((await req('/api/skills')).status,401);
 assert.equal((await req('/api/skills/preview',{...headers,'X-CSRF-Token':'bad'},body)).status,403);
 assert.equal((await req('/api/skills/preview',{...headers,Origin:'https://example.com'},body)).status,403);
 const r=await req('/api/skills/preview',headers,body);assert.equal(r.status,200);assert.match((await r.json()).preview,/Skills draft/);
 assert.equal(db.prepare('SELECT count(*) n FROM skills_drafts').get().n,0);
 assert.equal((await req('/admin/skills',headers)).status,200);
});
test('skills draft saves are owner scoped and revision controlled',async()=>{
 const {req,db,env}=setup();const skills=structuredClone(originalSkills);skills.groups[0].entries[0].use='Draft description';
 const body={skills,revision:0};const results=await Promise.all([req('/api/skills/draft',headers,body),req('/api/skills/draft',headers,body)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 const d=await (await req('/api/skills',headers)).json();assert.equal(d.skills.groups[0].entries[0].use,'Draft description');assert.equal(d.revision,1);
 assert.notEqual(originalSkills.groups[0].entries[0].use,'Draft description');
 env.ADMIN_GOOGLE_SUB='other';assert.equal((await req('/api/skills',headers)).status,401);
 assert.equal(db.prepare('SELECT count(*) n FROM skills_drafts').get().n,1);
});
