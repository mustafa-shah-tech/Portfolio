import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { contentPath, contentReview, contentStatus, contentSubmit, verifyContentPublication } from '../admin-auth/content-publications.mjs';
import { originalProfile } from '../admin-auth/profile.mjs';
import { catalog } from '../admin-auth/projects.mjs';
import { renderEditorialMarkdown } from '../src/lib/editorial-markdown.mjs';
import { originalContact } from '../admin-auth/contact.mjs';
import { originalHistory } from '../admin-auth/history.mjs';
import { publicBlogSlugs } from '../admin-auth/blog.mjs';

test('reviewed content keeps an exact allowlist and rejects replay and stale drafts',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const migrations=new URL('../admin-auth/migrations/',import.meta.url);
  for(const filename of readdirSync(migrations).filter(file=>file.endsWith('.sql')).sort())db.exec(readFileSync(new URL(filename,migrations),'utf8'));
  const owner='fixture-owner';
  const project=catalog[0];
  const image='e'.repeat(64);
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==','base64');
  const imageSha=createHash('sha256').update(png).digest('hex');
  db.prepare('INSERT INTO media_drafts VALUES (?,?,?,1,1,?,?,?,100)').run(owner,image,'private-fixture-file.png',png.length,imageSha,png);
  db.prepare('INSERT INTO media_metadata VALUES(?,?,?,?,1,100)').run(owner,image,'Reviewed media alt','Reviewed caption');
  db.prepare('INSERT INTO project_drafts VALUES (?,?,?,1,100)').run(owner,project.slug,JSON.stringify({
    ...project,name:'Fixture project title',workspace:{lifecycle:'active',order:1,images:[]},
  }));
  db.prepare('INSERT INTO project_drafts VALUES (?,?,?,1,100)').run(owner,'fixture-new-route',JSON.stringify({
    ...project,slug:'fixture-new-route',name:'Fixture new route',repo:'owner-private-repo',workspace:{lifecycle:'active',order:9,images:[image]},
  }));
  db.prepare('INSERT INTO profile_drafts VALUES(?,?,1,100)').run(owner,JSON.stringify({...originalProfile,intro:'Fixture biography',summary:'Private CV text'}));
  db.prepare('INSERT INTO seo_page_drafts VALUES(?,?,?,1,100)').run(owner,'home',JSON.stringify({
    title:'Fixture SEO',description:'Fixture description',socialTitle:'',socialDescription:'',socialImage:'',imageAlt:'',index:true,sitemap:true,
  }));
  db.prepare('INSERT INTO blog_drafts(subject,slug,markdown,revision,updated) VALUES(?,?,?,1,100)').run(owner,'fixture-article',
    '---\ntitle: Fixture article\ndescription: Fixture summary\ndate: "2026-12-21"\ncategory: Development\ntags: ["fixture"]\n---\n## Heading\n\n<custom>Plain text</custom>\n\n[Read](https://example.com/)\n\n![Reviewed image](/api/media/'+image+')');
  db.prepare('INSERT INTO contact_drafts VALUES (?,?,1,100)').run(owner,JSON.stringify(originalContact.map(channel=>
    channel.id==='email'?{...channel,value:'private-fixture@example.com',visible:false}:channel)));
  db.prepare('INSERT INTO history_drafts VALUES (?,?,1,100)').run(owner,JSON.stringify(originalHistory.map((entry,index)=>
    index===0?{...entry,note:'Fixture education detail',confirmed:true}:entry)));
  const sql=(statement,...args)=>({
    first:async()=>db.prepare(statement).get(...args),
    all:async()=>({results:db.prepare(statement).all(...args)}),
    run:async()=>db.prepare(statement).run(...args),
  });
  const base='a'.repeat(40),file='b'.repeat(40),head='c'.repeat(40),merged='d'.repeat(40);
  let branch='',written='',writes=0;
  const repo={full_name:'mustafa-shah-tech/Portfolio'};
  let landed=false,text='{}\n';
  const pr=()=>({number:7,state:landed?'closed':'open',merged:landed,merge_commit_sha:landed?merged:null,head:{ref:branch,repo,sha:head},base:{ref:'main',repo}});
  const digest=async value=>createHash('sha256').update(value).digest('hex');
  const network=async(url,init)=>{
    const path=new URL(url).pathname;
    const method=init.method||'GET';
    if(!url.startsWith('https://api.github.com/')){
      assert.ok(!init.headers?.Authorization);
      return new Response('<meta name="portfolio-content-release" content="'+await digest(JSON.stringify(JSON.parse(text)))+'">');
    }
    const body=init.body?JSON.parse(init.body):null;
    if(method!=='GET')writes++;
    if(path.endsWith('/git/ref/heads/main'))return Response.json({ref:'refs/heads/main',object:{type:'commit',sha:base}});
    if(path.endsWith('/git/refs')){branch=body.ref.slice(11);return Response.json({ref:body.ref,object:{sha:base}});}
    if(path.endsWith('/contents/'+contentPath)){
      if(method==='GET')return Response.json({path:contentPath,type:'file',encoding:'base64',sha:file,content:Buffer.from(text).toString('base64')});
      assert.equal(body.branch,branch);
      assert.equal(body.sha,file);
      written=Buffer.from(body.content,'base64').toString();
      return Response.json({commit:{sha:head},content:{path:contentPath}});
    }
    if(path.endsWith('/pulls')||path.endsWith('/pulls/7'))return Response.json(pr());
    if(path.endsWith('/runs'))return Response.json({workflow_runs:[{id:1,head_sha:merged,head_branch:'main',status:'completed',conclusion:'success'}]});
    assert.fail('Unexpected GitHub route '+path);
  };
  const context={sql,network,credential:'fixture',owner,digest,now:101};
  const body={targets:[{module:'profile'},{module:'seo',page:'home'},{module:'projects',page:project.slug},{module:'projects',page:'fixture-new-route'},
    {module:'articles',page:'fixture-article'},{module:'contact'},{module:'history'},{module:'media',page:image}]};
  const first='1'.repeat(64),second='2'.repeat(64),third='3'.repeat(64);
  await assert.rejects(contentReview({...context,id:first,body:{targets:[{module:'workflow'}]}}),/Unsupported/);
  await assert.rejects(contentReview({...context,id:first,body:{targets:[{module:'articles',page:'fixture-article'}]}}),/referenced image/);
  const reviewed=await contentReview({...context,id:first,body});
  assert.equal(reviewed.path,contentPath);
  assert.equal(JSON.parse(reviewed.after).profile.intro,'Fixture biography');
  assert.equal(JSON.parse(reviewed.after).projects[project.slug].name,'Fixture project title');
  assert.ok(!Object.hasOwn(JSON.parse(reviewed.after).projects[project.slug],'slug'));
  assert.equal(JSON.parse(reviewed.after).projects['fixture-new-route'].name,'Fixture new route');
  assert.doesNotMatch(reviewed.after,/owner-private-repo/);
  assert.doesNotMatch(reviewed.after,/private-fixture@example.com/);
  assert.ok(!JSON.parse(reviewed.after).contact.some(channel=>channel.id==='email'));
  assert.equal(JSON.parse(reviewed.after).history[originalHistory[0].id].note,'Fixture education detail');
  const article=JSON.parse(reviewed.after).articles['fixture-article'];
  assert.equal(article.article.title,'Fixture article');
  assert.equal(JSON.parse(reviewed.after).media[image].png,png.toString('base64'));
  assert.doesNotMatch(reviewed.after,/private-fixture-file/);
  const preview=renderEditorialMarkdown(article.body,id=>id===image?'/media/'+id+'.png':undefined);
  assert.match(preview.html,/&lt;custom&gt;Plain text/);
  assert.match(preview.html,/href="https:\/\/example.com\/"/);
  assert.match(preview.html,/<img loading="lazy" src="\/media\//);
  assert.deepEqual(preview.headings.map(heading=>heading.text),['Heading']);
  assert.doesNotMatch(reviewed.after,/Private CV text/);
  assert.equal((await contentSubmit({...context,body:{id:first,approved:false}})).status,400);
  db.exec('UPDATE profile_drafts SET revision=2');
  assert.equal((await contentSubmit({...context,body:{id:first,approved:true}})).status,409);
  assert.equal(writes,0);
  const latest=await contentReview({...context,id:second,body});
  assert.equal((await contentSubmit({...context,body:{id:second,approved:true}})).status,201);
  assert.equal(written,latest.after);
  assert.equal((await contentSubmit({...context,body:{id:second,approved:true}})).status,409);
  assert.equal(writes,3);
  landed=true;text=written;
  const state=await contentStatus({...context,id:second});
  assert.deepEqual(state.hosts.map(host=>host.status),['verified','verified']);
  assert.equal(db.prepare('SELECT verified FROM content_publications WHERE id=?').get(second).verified,null);
  assert.equal((await verifyContentPublication({...context,id:second})).verified,101);
  assert.equal((await verifyContentPublication({...context,id:second,now:200})).verified,101);
  const rollback=await contentReview({...context,id:third,body:{rollback:second}});
  assert.equal(rollback.before,latest.after);
  assert.equal(rollback.after,latest.before);
  const [articleA,articleB]=publicBlogSlugs;
  const retirement={module:'articleRetirements',page:articleA,redirect:articleB};
  const alias={module:'projectRedirects',page:'obsolete-project-url',redirect:project.slug};
  const cv={summary:'Reviewed CV summary',developmentNote:'Reviewed CV experience',sections:['skills','education']};
  db.prepare('INSERT INTO cv_drafts VALUES (?,?,1,100)').run(owner,JSON.stringify(cv));
  await assert.rejects(contentReview({...context,id:'4'.repeat(64),body:{targets:[{...retirement,redirect:'https://example.com/'}]}}),/different published slug/);
  await assert.rejects(contentReview({...context,id:'4'.repeat(64),body:{targets:[retirement,{module:'articleRetirements',page:articleB}]}}),/directly to a published article/);
  await assert.rejects(contentReview({...context,id:'4'.repeat(64),body:{targets:[{...alias,page:catalog[1].slug}]}}),/unused slug/);
  const retirementReview=await contentReview({...context,id:'4'.repeat(64),body:{targets:[retirement,alias,{module:'cv'}]}});
  const after=JSON.parse(retirementReview.after);
  assert.deepEqual(after.articleRetirements,{[articleA]:articleB});
  assert.deepEqual(after.projectRedirects,{'obsolete-project-url':project.slug});
  assert.deepEqual(after.cv,cv);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM blog_drafts').get().count,1);
});
