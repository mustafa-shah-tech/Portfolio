import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createWorker } from '../admin-auth/worker.mjs';
import { catalog,validateDraft } from '../admin-auth/projects.mjs';
const origin='http://127.0.0.1:8787', session='b'.repeat(64);
const hash=x=>createHash('sha256').update(x).digest('hex');
const headers={Cookie:'admin_session='+session,Origin:origin,'X-CSRF-Token':hash('portfolio-admin-csrf:v1:'+session),'Content-Type':'application/json'};
const slug=catalog[0].slug,path='/api/projects/'+slug;
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const name of ['0001_auth.sql','0002_project_drafts.sql'])db.exec(readFileSync(new URL('../admin-auth/migrations/'+name,import.meta.url),'utf8'));
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(session),'owner',Math.floor(Date.now()/1000)+3600);
 const env={GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret',ADMIN_GOOGLE_SUB:'owner',DB:{prepare(q){return{bind(...args){return{first:async()=>db.prepare(q).get(...args),run:async()=>db.prepare(q).run(...args),all:async()=>({results:db.prepare(q).all(...args)})}}}}}};
 const worker=createWorker(async()=>{throw Error('No external calls expected')});
 const req=(p,h={},body)=>worker.fetch(new Request(origin+p,{headers:h,method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body)}),env);
 return {db,env,req};
}
test('project validation retains immutable identities and rejects unsafe fields',()=>{
 const p=catalog[0];assert.equal(validateDraft(p,{name:'Updated'}).slug,p.slug);
 for(const patch of [{slug:'new'},{repo:'other'},{liveUrl:'javascript:alert(1)'},{liveUrl:'https://user:pass@example.com'},{featured:'yes'},{stack:[]},{name:''},JSON.parse('{"__proto__":{"x":1}}')])assert.throws(()=>validateDraft(p,patch));
 assert.equal(validateDraft(p,{roadmap:null}).roadmap,undefined);
});
test('project drafts require owner session and CSRF, preview does not persist',async()=>{
 const {req,db}=setup();
 assert.equal((await req('/admin/projects')).status,401);
 assert.equal((await req(path)).status,401);
 assert.equal((await req(path+'/draft',{...headers,'X-CSRF-Token':'bad'},{patch:{name:'Draft'},revision:0})).status,403);
 assert.equal((await req(path+'/draft',{...headers,Origin:'https://evil.example'},{patch:{name:'Draft'},revision:0})).status,403);
 assert.equal((await req(path+'/draft',headers,{patch:{name:'x'.repeat(70000)},revision:0})).status,400);
 const preview=await req(path+'/preview',headers,{patch:{name:'<script>draft</script>'},revision:0});
 assert.equal(preview.status,200);assert.equal((await preview.json()).project.name,'<script>draft</script>');
 assert.equal(db.prepare('SELECT count(*) n FROM project_drafts').get().n,0);
 const list=await req('/api/projects',headers);assert.equal((await list.json()).projects.length,catalog.length);
 assert.equal((await req('/admin/projects',headers)).status,200);
 assert.equal((await req('/admin/projects.js',headers)).status,200);
});
test('draft storage is isolated, revision conflicts rejected and source catalog unchanged',async()=>{
 const {req,db,env}=setup();const original=catalog[0].name;
 const body={patch:{name:'Draft name'},revision:0};
 const responses=await Promise.all([req(path+'/draft',headers,body),req(path+'/draft',headers,body)]);
 assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
 const result=await (await req(path,headers)).json();assert.equal(result.project.name,'Draft name');assert.equal(result.revision,1);
 assert.equal(catalog[0].name,original);
 assert.equal((await req(path+'/draft',headers,{patch:{name:'Second'},revision:1})).status,200);
 assert.equal((await req(path+'/draft',headers,{patch:{name:'Stale'},revision:1})).status,409);
 env.ADMIN_GOOGLE_SUB='other';assert.equal((await req(path,headers)).status,401);
 assert.equal(db.prepare('SELECT count(*) n FROM project_drafts').get().n,1);
});

test('project workspace supports private creation, preview, archive, restore and confirmed removal',async()=>{
 const {req,db}=setup();
 const workspace='/api/project-workspace';
 const editor=workspace+'/fixture-new-project';
 const draft={action:'save',revision:0,project:{name:'Fixture project',category:'Web',description:'Fixture description',stack:['TypeScript'],features:[]},details:{order:1,repoUrl:'https://github.com/mustafa-shah-tech/fixture'}};
 assert.equal((await req(workspace)).status,401);
 assert.equal((await req(editor,{...headers,'X-CSRF-Token':'invalid'},draft)).status,403);
 for(const invalid of [{repoUrl:'https://github.example/owner/repo'},{order:-1},{started:'2026-02-30'},{started:'2026-11-01',completed:'2026-10-01'}]){
  assert.equal((await req(editor,headers,{...draft,details:{...draft.details,...invalid}})).status,400);
 }
 assert.equal((await req(editor,headers,{...draft,action:'preview'})).status,200);
 assert.equal((await req(editor,headers)).status,404);
 const created=await (await req(editor,headers,draft)).json();
 assert.equal(created.revision,1);
 assert.equal(created.project.slug,'fixture-new-project');
 assert.equal((await req(editor,headers,draft)).status,409);
 const listed=await (await req(workspace,headers)).json();
 assert.equal(listed.projects.find(item=>item.slug==='fixture-new-project').state,'draft');
 assert.equal((await req('/api/projects/fixture-new-project',headers)).status,404);
 assert.equal((await req(editor,headers,{action:'archive',revision:1})).status,200);
 assert.equal((await req(editor,headers,{...draft,revision:2})).status,409);
 assert.equal((await req(editor,headers,{action:'restore',revision:2})).status,200);
 assert.equal((await req(editor,headers,{action:'archive',revision:3})).status,200);
 assert.equal((await req(editor,headers,{action:'remove',revision:4,confirm:'wrong'})).status,409);
 assert.equal((await req(editor,headers,{action:'remove',revision:4,confirm:'fixture-new-project'})).status,200);
 assert.equal((await req(editor,headers)).status,404);
 assert.equal((await req(editor,headers,draft)).status,409,'Removed slugs cannot be reused by a stale editor');
 assert.equal(db.prepare('SELECT revision FROM project_drafts WHERE subject=? AND slug=?').get('owner','fixture-new-project').revision,5);
 const curated=workspace+'/'+slug;
 assert.equal((await req(curated,headers,{action:'archive',revision:0})).status,200);
 assert.equal((await req(curated,headers,{action:'remove',revision:1,confirm:slug})).status,409);
 assert.equal((await req(curated,headers,{action:'restore',revision:1})).status,200);
 assert.equal(catalog[0].slug,slug);
});
