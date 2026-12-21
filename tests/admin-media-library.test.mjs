import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { manageMedia, mediaLibrary } from '../admin-auth/media-library.mjs';
import { updateWorkspaceProject } from '../admin-auth/project-workspace.mjs';
import { writeArticle } from '../admin-auth/article-workspace.mjs';

test('media metadata and deletion are owner scoped and preserve draft and revision references',async t=>{
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 const migrations=new URL('../admin-auth/migrations/',import.meta.url);
 for(const file of readdirSync(migrations).filter(file=>file.endsWith('.sql')).sort())db.exec(readFileSync(new URL(file,migrations),'utf8'));
 const sql=(query,...args)=>({
  first:async()=>db.prepare(query).get(...args),
  all:async()=>({results:db.prepare(query).all(...args)}),
 });
 const owner='fixture-owner', keep='a'.repeat(64), unused='b'.repeat(64), foreign='c'.repeat(64);
 const insert=db.prepare('INSERT INTO media_drafts VALUES(?,?,?,1,1,1,?,?,100)');
 for(const [subject,id] of [[owner,keep],[owner,unused],['other-owner',foreign]])insert.run(subject,id,'fixture.png',id,Buffer.of(0));
 const metadata={action:'save',revision:0,alt:'Fixture alt',caption:'Fixture caption'};
 assert.equal((await manageMedia(sql,owner,foreign,metadata,101)).status,409);
 assert.equal((await manageMedia(sql,owner,keep,metadata,101)).data.revision,1);
 assert.equal((await manageMedia(sql,owner,keep,metadata,101)).status,409);
 const project={action:'save',revision:0,project:{name:'Fixture',category:'Web',description:'Fixture',stack:['TypeScript']},details:{images:[keep],featuredImage:keep}};
 assert.equal((await updateWorkspaceProject({sql,owner,slug:'fixture-project',now:101,body:project})).status,200);
 const article={action:'save',revision:0,article:{title:'Fixture article',description:'Fixture',category:'Web',tags:['fixture'],date:'2026-12-21',body:'Fixture body'},details:{featuredImage:keep}};
 assert.equal((await writeArticle({sql,owner,slug:'fixture-article',now:101,body:article})).status,200);
 assert.equal((await writeArticle({sql,owner,slug:'fixture-article',now:102,body:{...article,revision:1,details:{featuredImage:''}}})).status,200);
 const assets=await mediaLibrary(sql,owner);
 assert.equal(assets.length,2);
 const used=assets.find(item=>item.id===keep);
 assert.deepEqual([used.alt,used.projects,used.articles,used.revisions],['Fixture alt',1,0,1]);
 assert.equal((await manageMedia(sql,owner,keep,{action:'remove',revision:1,confirm:keep},103)).status,409);
 assert.equal((await manageMedia(sql,owner,unused,{action:'remove',revision:0,confirm:''},103)).status,400);
 assert.equal((await manageMedia(sql,owner,unused,{action:'remove',revision:0,confirm:unused},103)).status,200);
 assert.equal((await mediaLibrary(sql,owner)).length,1);
 assert.equal((await updateWorkspaceProject({sql,owner,slug:'invalid-reference',now:104,body:{...project,details:{images:[foreign]}}})).status,400);
});
