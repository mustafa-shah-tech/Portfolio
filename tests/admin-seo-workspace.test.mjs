import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { checkSeoPage, readSeoWorkspace, writeSeoWorkspace } from '../admin-auth/seo-workspace.mjs';
import { canonicalHome } from '../src/data/canonical.mjs';

test('owner SEO drafts protect canonical routes and identify duplicate titles',async t=>{
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 const folder=new URL('../admin-auth/migrations/',import.meta.url);
 for(const file of readdirSync(folder).filter(name=>name.endsWith('.sql')).sort())db.exec(readFileSync(new URL(file,folder),'utf8'));
 const sql=(query,...args)=>({
  first:async()=>db.prepare(query).get(...args),
  all:async()=>({results:db.prepare(query).all(...args)}),
 });
 const owner='fixture-owner',now=1790000000;
 const metadata={title:'Fixture metadata',description:'Owner draft',index:true,sitemap:true};
 const write=(id,body)=>writeSeoWorkspace({sql,owner,id,body,now});
 assert.equal((await write('custom-url',{metadata,revision:0})).status,400);
 assert.equal((await write('home',{metadata:{...metadata,canonical:'https://other.example/'},revision:0})).status,400);
 assert.equal((await write('home',{metadata:{...metadata,index:false},revision:0})).status,400);
 assert.equal((await write('home',{metadata,revision:0})).data.revision,1);
 assert.equal((await write('home',{metadata,revision:0})).status,409);
 assert.deepEqual((await write('about',{metadata,revision:0})).data.duplicates,['Home and defaults']);
 const saved=await readSeoWorkspace(sql,owner,'home');
 assert.equal(saved.page.canonical,canonicalHome);
 assert.equal(saved.metadata.title,'Fixture metadata');
 assert.equal((await readSeoWorkspace(sql,'other','home')).revision,0);
});

test('SEO live checks use fixed portfolio targets and report observed metadata',async()=>{
 const calls=[];
 const html='<title>Example &amp; Title</title><meta name="description" content="Sample description"><link rel="canonical" href="'+canonicalHome+'">'+
  '<img src="/Portfolio/photo.png"><img src="/Portfolio/decorative.png" alt=""><script type="application/ld+json">{"@context":"https://schema.org","@type":"Person"}</script>'+
  '<a href="https://unrelated.example/">External</a><a href="/Portfolio/about/">About</a>';
 const network=async(url,options)=>{
  calls.push([url,options.method??'GET',options.redirect]);
  return options.method==='HEAD'?new Response(null,{status:url.endsWith('about/')?404:200}):new Response(html);
 };
 const result=await checkSeoPage(network,'home');
 assert.equal(result.title,'Example & Title');
 assert.equal(result.canonicalMatches,true);
 assert.equal(result.missingAlt,1);
 assert.deepEqual(result.jsonLd,{found:1,parsed:1});
 assert.equal(result.robots.status,200);
 assert.deepEqual(result.links,[{url:canonicalHome+'about/',status:404}]);
 assert.equal(await checkSeoPage(network,'https://unrelated.example/'),null);
 assert.ok(calls.every(([url,,redirect])=>url.startsWith(canonicalHome)&&redirect==='manual'));
});
