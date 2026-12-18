import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createWorker } from '../admin-auth/worker.mjs';
import { approvedCertificates,originalCertificates,validateCertificates,certificatesPreview,certificatesScript } from '../admin-auth/certificates.mjs';
const origin='http://127.0.0.1:8787',session='a'.repeat(64);
const hash=x=>createHash('sha256').update(x).digest('hex');
const headers={Cookie:'admin_session='+session,Origin:origin,'X-CSRF-Token':hash('portfolio-admin-csrf:v1:'+session),'Content-Type':'application/json'};
const example={title:'Synthetic test credential',issuer:'Test issuer',issued:'2020-01-01',verificationUrl:'https://example.org/verify',evidenceNote:'Synthetic evidence & review',approved:true};
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const n of ['0001_auth.sql','0007_certificates_drafts.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+n,import.meta.url),'utf8'));
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(session),'owner',Math.floor(Date.now()/1000)+3600);
 const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(q){return{bind(...args){return{first:async()=>db.prepare(q).get(...args),run:async()=>db.prepare(q).run(...args)}}}}}};
 const worker=createWorker(async()=>{throw Error('Unexpected network')});
 const req=(p,h={},body)=>worker.fetch(new Request(origin+p,{headers:h,method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body)}),env);
 return {req,db,env};
}
test('certificate proposals require explicit approval, issuer evidence and valid dates',()=>{
 assert.deepEqual(originalCertificates,[]);
 assert.equal(validateCertificates([example])[0].title,example.title);
 for(const patch of [{approved:false},{approved:'true'},{issuer:''},{evidenceNote:''},{verificationUrl:''},{verificationUrl:'http://example.org'},{verificationUrl:'javascript:alert(1)'},{verificationUrl:'https://user:pass@example.org'},{verificationUrl:'https://127.0.0.1'},{issued:'2026-02-30'},{issued:'2099-01-01'},{title:'<script>'},{image:'private.png'}])assert.throws(()=>validateCertificates([{...example,...patch}],'2026-12-15'));
 assert.throws(()=>validateCertificates([example,example]));
 assert.match(certificatesPreview(validateCertificates([example])),/Synthetic evidence &amp; review/);
 assert.doesNotThrow(()=>new Function(certificatesScript));
});
test('certificate previews require owner and CSRF and never persist',async()=>{
 const {req,db}=setup();const body={certificates:[example],revision:0};
 assert.equal((await req('/admin/certificates')).status,401);
 assert.equal((await req('/api/certificates')).status,401);
 assert.equal((await req('/api/certificates/preview',{...headers,'X-CSRF-Token':'bad'},body)).status,403);
 assert.equal((await req('/api/certificates/preview',{...headers,Origin:'https://example.com'},body)).status,403);
 const r=await req('/api/certificates/preview',headers,body);assert.equal(r.status,200);assert.match((await r.json()).preview,/not been independently verified/);
 assert.equal(db.prepare('SELECT count(*) n FROM certificates_drafts').get().n,0);
 assert.equal((await req('/admin/certificates',headers)).status,200);
});
test('certificate drafts isolate proposals, require approval and reject stale revisions',async()=>{
 const {req,db,env}=setup();const count=approvedCertificates.length;const body={certificates:[example],revision:0};
 assert.equal((await req('/api/certificates/draft',headers,{certificates:[{...example,approved:false}],revision:0})).status,400);
 const results=await Promise.all([req('/api/certificates/draft',headers,body),req('/api/certificates/draft',headers,body)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 const d=await (await req('/api/certificates',headers)).json();assert.equal(d.certificates[0].title,example.title);assert.equal(d.approvedCount,count);assert.equal(d.revision,1);
 assert.equal(approvedCertificates.length,count);assert.deepEqual(originalCertificates,[]);
 env.ADMIN_GOOGLE_SUB='other';assert.equal((await req('/api/certificates',headers)).status,401);
 assert.equal(db.prepare('SELECT count(*) n FROM certificates_drafts').get().n,1);
});

test('issuer evidence rejects special-use hosts and malformed URL syntax',()=>{
 for(const verificationUrl of ['https://issuer.internal/verify','https://issuer.local/verify','https://issuer.localhost/verify','https://issuer.test/verify','https://issuer.invalid/verify','https://issuer.onion/verify','https://[::1]/verify','https://2130706433/verify','https://example.org:8443/verify','https://example.org\\verify','https://example.org/verify\u0001']){
  assert.throws(()=>validateCertificates([{...example,verificationUrl}]),verificationUrl);
 }
 const valid=validateCertificates([{...example,verificationUrl:'https://example.org/verify?id=123'}]);
 assert.equal(valid[0].verificationUrl,'https://example.org/verify?id=123');
 assert.match(certificatesPreview(valid),/not been independently verified/);
});
test('unapproved certificate drafts never populate the public catalog',()=>{
 const before=JSON.stringify(approvedCertificates);
 validateCertificates([example]);
 assert.equal(JSON.stringify(approvedCertificates),before);
 assert.deepEqual(originalCertificates,[]);
});
