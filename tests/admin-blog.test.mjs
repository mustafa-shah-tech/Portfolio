import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createWorker } from '../admin-auth/worker.mjs';
import { blogSlugs,originalBlog,validateMarkdown,blogScript } from '../admin-auth/blog.mjs';
const slug=blogSlugs[0],source=originalBlog(slug),origin='http://127.0.0.1:8787',session='c'.repeat(64);
const hash=x=>createHash('sha256').update(x).digest('hex');
const headers={Cookie:'admin_session='+session,Origin:origin,'X-CSRF-Token':hash('portfolio-admin-csrf:v1:'+session),'Content-Type':'application/json'};
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const n of ['0001_auth.sql','0002_project_drafts.sql','0003_blog_drafts.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+n,import.meta.url),'utf8'));
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(session),'owner',Math.floor(Date.now()/1000)+3600);
 const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(q){return{bind(...args){return{first:async()=>db.prepare(q).get(...args),run:async()=>db.prepare(q).run(...args)}}}}}};
 const worker=createWorker(async()=>{throw Error('Unexpected network')});
 const req=(p,h={},body)=>worker.fetch(new Request(origin+p,{headers:h,method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body)}),env);
 return {req,db,env};
}
test('existing Markdown passes constrained frontmatter validation and snapshot matches files',()=>{
 for(const s of blogSlugs){
  const original=originalBlog(s);
  assert.equal(original,readFileSync(new URL('../src/content/blog/'+s+'.md',import.meta.url),'utf8').replaceAll('\r\n','\n'));
  assert.ok(validateMarkdown(original).frontmatter.title);
 }
 assert.doesNotThrow(()=>new Function(blogScript));
 for(const invalid of [source.replace(/date: .*/, 'date: 2026-02-30'),source.replace(/tags: .*/,'tags: []'),source.replace(/title: .*/,'title: &alias'),source.replace(/title: .*/,'title: First\ntitle: Second'),source.replace(/path: .*/,'path: //evil.example/'),source.replace(/category: .*/,'unknown: no')])assert.throws(()=>validateMarkdown(invalid));
});
test('preview escapes hostile markup and never saves',async()=>{
 const {req,db}=setup();const p='/api/blog/'+slug;
 assert.equal((await req('/admin/blog')).status,401);
 assert.equal((await req(p)).status,401);
 const data={markdown:source+'\n\n<script>alert(1)</script>',revision:0};
 assert.equal((await req(p+'/preview',{...headers,'X-CSRF-Token':'bad'},data)).status,403);
 const r=await req(p+'/preview',headers,data);assert.equal(r.status,200);
 const preview=(await r.json()).preview;
 assert.ok(preview.includes('&lt;script&gt;'));assert.ok(!preview.includes('<script>'));
 assert.equal(db.prepare('SELECT count(*) n FROM blog_drafts').get().n,0);
 assert.equal((await req('/admin/blog',headers)).status,200);
});
test('blog drafts are owner scoped, revision controlled and isolated from published files',async()=>{
 const {req,db,env}=setup();const p='/api/blog/'+slug;
 const data={markdown:source+'\n\nLocal draft',revision:0};
 const results=await Promise.all([req(p+'/draft',headers,data),req(p+'/draft',headers,data)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 assert.equal((await (await req(p,headers)).json()).markdown,data.markdown);
 assert.equal(originalBlog(slug),source);
 assert.equal((await req(p+'/draft',headers,{...data,markdown:'bad',revision:1})).status,400);
 env.ADMIN_GOOGLE_SUB='other';assert.equal((await req(p,headers)).status,401);
 assert.equal(db.prepare('SELECT count(*) n FROM blog_drafts').get().n,1);
});
