import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { createWorker } from '../admin-auth/worker.mjs';
import { validateMedia,mediaScript } from '../admin-auth/media.mjs';
const origin='http://127.0.0.1:8787',session='b'.repeat(64);
const hash=x=>createHash('sha256').update(x).digest('hex');
const headers={Cookie:'admin_session='+session,Origin:origin,'X-CSRF-Token':hash('portfolio-admin-csrf:v1:'+session),'Content-Type':'image/png','X-Media-Name':'sample.png'};
function chunk(type,data){const b=Buffer.concat([Buffer.from(type),data]);let c=0xffffffff;for(const n of b){c^=n;for(let i=0;i<8;i++)c=(c&1)?(0xedb88320^(c>>>1)):c>>>1;}const len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(data.length);crc.writeUInt32BE((c^0xffffffff)>>>0);return Buffer.concat([len,b,crc]);}
function png(extra=[],pixel=0){const h=Buffer.alloc(13);h.writeUInt32BE(1,0);h.writeUInt32BE(1,4);h[8]=8;h[9]=0;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),...extra,chunk('IDAT',deflateSync(Buffer.from([0,pixel]))),chunk('IEND',Buffer.alloc(0))]);}
const request=(h,body)=>new Request(origin+'/api/media',{method:'POST',headers:h,body});
function setup(){const db=new DatabaseSync(':memory:');for(const n of ['0001_auth.sql','0010_media.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+n,import.meta.url),'utf8'));db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(session),'owner',Math.floor(Date.now()/1000)+3600);const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(q){return{bind(...args){return{first:async()=>db.prepare(q).get(...args),all:async()=>({results:db.prepare(q).all(...args)}),run:async()=>db.prepare(q).run(...args)}}}}}};const worker=createWorker(async()=>{throw Error('Unexpected network')});return {db,env,fetch:req=>worker.fetch(req,env)};}
test('media validates PNG structure, dimensions, metadata, filenames and limits',async()=>{
 const good=await validateMedia(request(headers,png()));assert.equal(good.width,1);assert.equal(good.height,1);
 for(const [h,b] of [[{...headers,'X-Media-Name':'../file.png'},png()],[{...headers,'X-Media-Name':'a%2fb.png'},png()],[{...headers,'Content-Type':'image/svg+xml'},png()],[headers,Buffer.from('fake')],[headers,png([chunk('tEXt',Buffer.from('private metadata'))])],[headers,Buffer.concat([png(),Buffer.from('extra')])],[headers,Buffer.alloc(262145)]])await assert.rejects(()=>validateMedia(request(h,b)));
 assert.doesNotThrow(()=>new Function(mediaScript));
});
test('media upload and download require owner and CSRF; duplicate content rejected',async()=>{
 const {fetch,env,db}=setup();assert.equal((await fetch(new Request(origin+'/api/media'))).status,401);
 assert.equal((await fetch(request({...headers,'X-CSRF-Token':'bad'},png()))).status,403);
 const r=await fetch(request(headers,png()));assert.equal(r.status,201);const item=await r.json();
 assert.equal((await fetch(request(headers,png()))).status,409);
 const list=await (await fetch(new Request(origin+'/api/media',{headers}))).json();assert.equal(list.items.length,1);assert.ok(!('bytes' in list.items[0]));
 const d=await fetch(new Request(origin+'/api/media/'+item.id,{headers}));assert.equal(d.status,200);assert.equal(d.headers.get('cache-control'),'no-store');assert.deepEqual(Buffer.from(await d.arrayBuffer()),png());
 env.ADMIN_GOOGLE_SUB='other';assert.equal((await fetch(new Request(origin+'/api/media/'+item.id,{headers}))).status,401);assert.equal(db.prepare('SELECT count(*) n FROM media_drafts').get().n,1);
});
