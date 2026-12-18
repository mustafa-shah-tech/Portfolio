import { professionalIdentity } from '../src/data/profile.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createWorker } from '../admin-auth/worker.mjs';
import { originalContact,validateContact,restoreContactDraft,contactPreview,contactScript } from '../admin-auth/contact.mjs';
const origin='http://127.0.0.1:8787',session='a'.repeat(64);
const hash=x=>createHash('sha256').update(x).digest('hex');
const headers={Cookie:'admin_session='+session,Origin:origin,'X-CSRF-Token':hash('portfolio-admin-csrf:v1:'+session),'Content-Type':'application/json'};
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const n of ['0001_auth.sql','0008_contact_drafts.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+n,import.meta.url),'utf8'));
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(session),'owner',Math.floor(Date.now()/1000)+3600);
 const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(q){return{bind(...args){return{first:async()=>db.prepare(q).get(...args),run:async()=>db.prepare(q).run(...args)}}}}}};
 const worker=createWorker(async()=>{throw Error('Unexpected network')});
 const req=(p,h={},body)=>worker.fetch(new Request(origin+p,{headers:h,method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body)}),env);
 return {req,db,env};
}
test('contact schema validates original channels, platform URLs and privacy controls',()=>{
 assert.equal(validateContact(originalContact).length,11);
 const source=readFileSync(new URL('../src/data/contact.ts',import.meta.url),'utf8');
 for(const e of originalContact.filter(e=>['x','instagram','facebook','tiktok'].includes(e.id)))assert.ok(source.includes(e.value));
 assert.match(professionalIdentity.phone,/^\+[1-9]\d{7,14}$/);
 assert.equal(originalContact.find(e=>e.id==='whatsapp').value,'https://wa.me/'+professionalIdentity.phone.slice(1));
 assert.ok(source.includes('`https://wa.me/${professionalIdentity.phone.slice(1)}`'));
 for(const [id,value] of [['email','bad'],['location','123 Street'],['github','javascript:alert(1)'],['github','https://github.com.evil.example/user'],['linkedin','https://user:pass@linkedin.com/in/test'],['whatsapp','https://wa.me/123'],['instagram','https://instagram.com/test?tracking=1'],['facebook','https://facebook.com/profile.php?id=123&other=1'],['tiktok','https://tiktok.com/video/123']]){
 const d=structuredClone(originalContact);d.find(e=>e.id===id).value=value;assert.throws(()=>validateContact(d));
 }
 const d=structuredClone(originalContact);d[0].visible=false;d[0].value='hidden@example.org';
 assert.ok(!contactPreview(validateContact(d)).includes('hidden@example.org'));
 assert.match(contactPreview(validateContact(d)),/Hidden channels: email/);
 d[0].visible='false';assert.throws(()=>validateContact(d));
 assert.doesNotThrow(()=>new Function(contactScript));
});
test('contact previews require owner and CSRF and never persist',async()=>{
 const {req,db}=setup();const body={contact:originalContact,revision:0};
 assert.equal((await req('/admin/contact')).status,401);
 assert.equal((await req('/api/contact')).status,401);
 assert.equal((await req('/api/contact/preview',{...headers,'X-CSRF-Token':'bad'},body)).status,403);
 assert.equal((await req('/api/contact/preview',{...headers,Origin:'https://example.com'},body)).status,403);
 const r=await req('/api/contact/preview',headers,body);assert.equal(r.status,200);assert.match((await r.json()).preview,/Proposed public contact exposure/);
 assert.equal(db.prepare('SELECT count(*) n FROM contact_drafts').get().n,0);
 assert.equal((await req('/admin/contact',headers)).status,200);
});
test('contact drafts isolate proposals and reject stale revisions',async()=>{
 const {req,db,env}=setup();const contact=structuredClone(originalContact);contact[0].value='draft@example.org';contact[0].visible=false;
 const body={contact,revision:0};const results=await Promise.all([req('/api/contact/draft',headers,body),req('/api/contact/draft',headers,body)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 const d=await (await req('/api/contact',headers)).json();assert.equal(d.contact[0].visible,false);assert.equal(d.revision,1);
 assert.notEqual(originalContact[0].value,'draft@example.org');
 env.ADMIN_GOOGLE_SUB='other';assert.equal((await req('/api/contact',headers)).status,401);
 assert.equal(db.prepare('SELECT count(*) n FROM contact_drafts').get().n,1);
});

test('new profile URLs are validated and legacy drafts retain their original values',async()=>{
 const old=structuredClone(originalContact.filter(e=>!['wechat','discord'].includes(e.id)));
 old[0].visible=false;old[0].value='draft@example.org';
 const restored=restoreContactDraft(old);
 assert.equal(restored.length,11);
 assert.deepEqual(restored.slice(0,old.length),old);
 assert.throws(()=>validateContact(old));
 for(const [id,value] of [['wechat','https://u.wechat.com.evil.example/abcdefghijk?s=4'],['wechat','https://u.wechat.com/abcdefghijk?s=4&redirect=evil'],['discord','https://discord.com/invite/example'],['discord','https://discord.com/users/123'],['discord','http://discord.com/users/1426105703122210877']]){
  const bad=structuredClone(originalContact);bad.find(e=>e.id===id).value=value;assert.throws(()=>validateContact(bad));
 }
 for(const id of ['wechat','discord'])assert.equal(originalContact.find(e=>e.id===id).value,professionalIdentity[id]);
 const {req,db}=setup();
 try{
  db.prepare('INSERT INTO contact_drafts(subject,payload,revision,updated) VALUES(?,?,?,?)').run('owner',JSON.stringify(old),3,Math.floor(Date.now()/1000));
  const response=await req('/api/contact',headers);assert.equal(response.status,200);
  const data=await response.json();assert.equal(data.revision,3);assert.deepEqual(data.contact,restored);
  assert.deepEqual(JSON.parse(db.prepare('SELECT payload FROM contact_drafts').get().payload),old);
  const saved=await req('/api/contact/draft',headers,{contact:data.contact,revision:3});assert.equal(saved.status,200);
  assert.equal(db.prepare('SELECT revision FROM contact_drafts').get().revision,4);
 }finally{db.close()}
});
