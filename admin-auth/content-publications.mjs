import { Buffer } from 'node:buffer';
import { github, mainHead, pullRequest, readPullRequest } from './hosted-publish.mjs';
import { validateProfile } from './profile.mjs';
import { validateSkills } from './skills.mjs';
import { validateCertificates } from './certificates.mjs';
import { seoPages } from './seo-workspace.mjs';
import { findProject, optionalProjectFields, projectEditableFields, validateDraft } from './projects.mjs';
import { validateMarkdown } from './blog.mjs';
import originalArticles from './blog-source.mjs';
import { restoreContactDraft } from './contact.mjs';
import { validateHistory } from './history.mjs';
import { inspectPng } from './media.mjs';
import { validateCvWorkspace } from './cv.mjs';

export const contentPath='src/data/portfolio-content.json';
const file='/contents/'+contentPath;
const pointer=/^[a-f0-9]{40}$/;
const reviewId=/^[a-f0-9]{64}$/;
const mediaId=/^[a-f0-9]{64}$/;
const branchFor=id=>'portfolio-admin/content-'+id.slice(0,32);
const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
const slug=value=>typeof value==='string'&&value.length<=80&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const hasArticle=(manifest,page)=>Object.hasOwn(originalArticles,page)||Object.hasOwn(manifest.articles??{},page);
const articleImageIds=body=>Array.from(body.matchAll(/\/api\/media\/([a-f0-9]{64})/g),match=>match[1]);
function assertReleasedMedia(ids,manifest){
  if(ids.some(id=>!Object.hasOwn(manifest.media||{},id)))throw Error('Select each referenced image for publication or choose an already public image.');
}
const adapters={
  profile:{table:'profile_drafts',project(payload){
    const {intro,approach,priorities,careerDirection}=validateProfile(payload);
    return {intro,approach,priorities,careerDirection};
  }},
  skills:{table:'skills_drafts',project:validateSkills},
  certificates:{table:'certificates_drafts',project(payload){
    return validateCertificates(payload).map(({title,issuer,issued,verificationUrl})=>({title,issuer,...(issued?{issued}:{}),verificationUrl}));
  }},
  projects:{table:'project_drafts',key:'slug',project(value,slug,manifest){
    const base=findProject(slug);
    const workspace=value.workspace;
    if(value.slug!==slug||workspace?.lifecycle==='archived'||workspace?.lifecycle==='removed')throw Error('Restore the project draft before publishing.');
    const images=workspace?.images??[];
    assertReleasedMedia(images,manifest);
    const patch=Object.fromEntries(projectEditableFields.flatMap(key=>{
      if(Object.hasOwn(value,key))return [[key,value[key]]];
      return optionalProjectFields.includes(key)?[[key,null]]:[];
    }));
    if(Array.isArray(patch.features)&&!patch.features.length)throw Error('Add a project highlight before publication.');
    const project=validateDraft(base??{slug},patch);
    if(!base){
      for(const key of ['name','category','description','mark','status','context','architecture','decision','limitations','contribution']){
        if(!project[key])throw Error('Complete the project case study before publishing.');
      }
      if(!project.stack?.length||!project.features?.length)throw Error('Complete the technology and highlights fields before publishing.');
    }
    const order=workspace?.order;
    if(order!==undefined&&(!Number.isSafeInteger(order)||order<0||order>10000))throw Error('Invalid project display order.');
    return {...patch,...(order===undefined?{}:{order}),...(images.length?{images,featuredImage:workspace.featuredImage||''}:{})};
  }},
  articles:{table:'blog_drafts',key:'slug',payload:"json_object('markdown',markdown,'workspace',workspace)",project(value,_slug,manifest){
    const workspace=JSON.parse(value.workspace);
    const {frontmatter,body}=validateMarkdown(value.markdown);
    if(workspace.lifecycle==='archived')throw Error('Restore the article before publishing.');
    assertReleasedMedia([...articleImageIds(body),...(workspace.featuredImage?[workspace.featuredImage]:[])],manifest);
    return {article:{...frontmatter},body,...(workspace.featuredImage?{featuredImage:workspace.featuredImage}:{})};
  }},
  media:{table:'media_drafts',key:'id'},
  cv:{table:'cv_drafts',project:validateCvWorkspace},
  history:{table:'history_drafts',project(value){
    return Object.fromEntries(validateHistory(value).filter(item=>item.confirmed).map(({id,start,end,note})=>[id,{start,end,note}]));
  }},
  contact:{table:'contact_drafts',project(value){
    return restoreContactDraft(value).filter(channel=>channel.visible).map(({id,value})=>({id,value}));
  }},
  seo:{table:'seo_page_drafts',key:'page',project(value,_page,manifest){
    const {title,description,socialTitle,socialDescription,socialImage,imageAlt,index,sitemap}=value;
    if(socialImage)assertReleasedMedia([socialImage],manifest);
    for(const [text,max] of [[title,120],[description,320],[socialTitle,120],[socialDescription,320],[imageAlt,300]]){
      if(typeof text!=='string'||text.length>max||/[\x00-\x1f\x7f<>]/.test(text))throw Error('Invalid SEO draft.');
    }
    if(!title||!description||typeof index!=='boolean'||typeof sitemap!=='boolean'||(!index&&sitemap))throw Error('Invalid SEO draft.');
    return {title,description,socialTitle,socialDescription,imageAlt,index,sitemap,...(socialImage?{socialImage}:{})};
  }},
};

function selection(targets){
  if(!Array.isArray(targets)||!targets.length||targets.length>8)throw Error('Choose between one and eight saved drafts.');
  const seen=new Set();
  return targets.map(target=>{
    if(!object(target)||(!Object.hasOwn(adapters,target.module)&&!['articleRetirements','projectRedirects'].includes(target.module)))throw Error('Unsupported publication target.');
    const {module}=target;
    const page=target.page??'';
    const valid=module==='media'?typeof page==='string'&&mediaId.test(page):module==='seo'?seoPages.some(item=>item.id===page):
      ['projects','articles','articleRetirements','projectRedirects'].includes(module)?slug(page):page==='';
    if(!valid)throw Error('Invalid publication page.');
    const redirect=target.redirect??null;
    if((redirect!==null&&(!['articleRetirements','projectRedirects'].includes(module)||!slug(redirect)||redirect===page))||
      (module==='projectRedirects'&&redirect===null))throw Error('Choose a different published slug as the redirect.');
    const key=({articleRetirements:'articles',projectRedirects:'projects'}[module]??module)+':'+page;
    if(seen.has(key))throw Error('Choose each draft once.');
    seen.add(key);
    return {module,page,redirect};
  }).sort((a,b)=>Number(b.module==='media')-Number(a.module==='media')||(a.module+':'+a.page).localeCompare(b.module+':'+b.page));
}

async function mediaPublication(sql,owner,id){
  const row=await sql('SELECT m.bytes,m.sha,a.alt,a.caption,a.revision FROM media_drafts m JOIN media_metadata a ON m.subject=a.subject AND m.id=a.id WHERE m.subject=? AND m.id=?',owner,id).first();
  if(!row||!row.alt||!mediaId.test(row.sha))throw Error('Save the asset details and alt text before reviewing publication.');
  const bytes=Buffer.from(row.bytes);
  if(bytes.byteLength>32768)throw Error('Use an optimized PNG of at most 32 KiB for publication.');
  const {width,height}=inspectPng(bytes);
  return {value:{png:bytes.toString('base64'),width,height,alt:row.alt,caption:row.caption},revision:row.revision,sha:row.sha};
}

async function readContent(network,credential,ref){
  const response=await github(network,credential,file+'?ref='+ref);
  if(response.path!==contentPath||response.type!=='file'||response.encoding!=='base64'||!pointer.test(response.sha)||
    typeof response.content!=='string'||response.content.length>130000)throw Error('Invalid portfolio publication file.');
  const text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.from(response.content,'base64'));
  const manifest=JSON.parse(text);
  if(!object(manifest)||Object.keys(manifest).some(key=>!Object.hasOwn(adapters,key)&&!['articleRetirements','projectRedirects'].includes(key)))throw Error('Unknown portfolio publication fields.');
  return {sha:response.sha,text,manifest};
}

export async function contentReview({sql,network,credential,owner,body,id,now,digest}){
  const base=await mainHead(network,credential);
  const current=await readContent(network,credential,base);
  let after,versions=[],kind='publish';
  if(body.rollback){
    if(typeof body.rollback!=='string'||!reviewId.test(body.rollback))throw Error('Invalid rollback request.');
    const old=await sql("SELECT id,payload,pull_request FROM content_publications WHERE id=? AND subject=? AND state='submitted'",body.rollback,owner).first();
    if(!old)throw Error('Publication unavailable.');
    const pr=await readPullRequest(network,credential,old.pull_request,branchFor(old.id));
    const prior=JSON.parse(old.payload);
    if(!pr.merged||prior.after!==current.text)throw Error('Rollback requires the published content to still match the reviewed release.');
    after=prior.before;
    kind='rollback';
  }else{
    const chosen=selection(body.targets);
    const next={...current.manifest};
    for(const {module,page,redirect} of chosen){
      if(module==='projectRedirects'){
        next.projectRedirects={...next.projectRedirects,[page]:redirect};
        continue;
      }
      if(module==='articleRetirements'){
        if(!hasArticle(current.manifest,page)&&!Object.hasOwn(current.manifest.articleRetirements??{},page))throw Error('Choose an existing public article to unpublish.');
        if(Object.hasOwn(next.articles??{},page)){
          next.articles={...next.articles};
          delete next.articles[page];
        }
        next.articleRetirements={...next.articleRetirements,[page]:redirect};
        continue;
      }
      const adapter=adapters[module];
      if(module==='media'){
        const item=await mediaPublication(sql,owner,page);
        next.media={...next.media,[page]:item.value};
        versions.push({module,page,revision:item.revision,sha:item.sha});
        continue;
      }
      const row=await sql('SELECT '+(adapter.payload||'payload')+' AS payload,revision FROM '+adapter.table+' WHERE subject=?'+(adapter.key?' AND '+adapter.key+'=?':''),owner,...(adapter.key?[page]:[])).first();
      if(!row)throw Error('Save the '+module+(page?' / '+page:'')+' draft before requesting a review.');
      const projected=adapter.project(JSON.parse(row.payload),page,next);
      if(adapter.key)next[module]={...next[module],[page]:projected};
      else next[module]=projected;
      if(module==='articles'&&Object.hasOwn(next.articleRetirements??{},page)){
        next.articleRetirements={...next.articleRetirements};
        delete next.articleRetirements[page];
        if(!Object.keys(next.articleRetirements).length)delete next.articleRetirements;
      }
      versions.push({module,page,revision:row.revision});
    }
    for(const [page,redirect] of Object.entries(next.articleRetirements??{})){
      if(redirect!==null&&(!slug(page)||!slug(redirect)||!hasArticle(next,redirect)||Object.hasOwn(next.articleRetirements,redirect))){
        throw Error('Each redirect must go directly to a published article. Update any redirect pointing at an article you are unpublishing.');
      }
    }
    const hasProject=page=>Boolean(findProject(page))||Object.hasOwn(next.projects??{},page);
    for(const [page,redirect] of Object.entries(next.projectRedirects??{})){
      if(!slug(page)||!slug(redirect)||hasProject(page)||!hasProject(redirect)){
        throw Error('Project redirects must use an unused slug and lead directly to a published project.');
      }
    }
    if(JSON.stringify(current.manifest)===JSON.stringify(next))throw Error('No content changes to publish.');
    after=JSON.stringify(next,null,2)+'\n';
  }
  if(Buffer.byteLength(after,'utf8')>90000)throw Error('The reviewed portfolio data exceeds the publication size limit.');
  const review={base,sha:current.sha,before:current.text,after,versions};
  const fingerprint=await digest(JSON.stringify([kind,review.before,after,versions]));
  await sql("DELETE FROM content_publications WHERE subject=? AND state='review' AND expires<=?",owner,now).run();
  await sql("INSERT INTO content_publications(id,subject,kind,state,fingerprint,payload,created,expires) VALUES(?,?,?,'review',?,?,?,?)",
    id,owner,kind,fingerprint,JSON.stringify(review),now,now+300).run();
  return {id,kind,path:contentPath,before:review.before,after,expires:now+300};
}

export async function contentSubmit({sql,network,credential,owner,body,now}){
  if(!object(body)||body.approved!==true||typeof body.id!=='string'||!reviewId.test(body.id))return {status:400,message:'Explicit approval required.'};
  const row=await sql("SELECT kind,payload FROM content_publications WHERE id=? AND subject=? AND state='review' AND expires>?",body.id,owner,now).first();
  if(!row)return {status:409,message:'The review expired or was already used.'};
  const review=JSON.parse(row.payload);
  const args=[];
  const conditions=review.versions.map(({module,page,revision,sha})=>{
    const adapter=adapters[module];
    if(module==='media'){
      args.push(owner,page,revision,sha);
      return ' AND EXISTS(SELECT 1 FROM media_metadata a JOIN media_drafts m ON a.subject=m.subject AND a.id=m.id WHERE a.subject=? AND a.id=? AND a.revision=? AND m.sha=?)';
    }
    args.push(owner,revision,...(adapter.key?[page]:[]));
    return ' AND EXISTS(SELECT 1 FROM '+adapter.table+' WHERE subject=? AND revision=?'+(adapter.key?' AND '+adapter.key+'=?':'')+')';
  });
  const claimed=await sql("UPDATE OR IGNORE content_publications SET state='pending' WHERE id=? AND subject=? AND expires>? AND state='review'"+
    conditions.join('')+' RETURNING id',body.id,owner,now,...args).first();
  if(!claimed)return {status:409,message:'The reviewed drafts changed or a matching publication is already recorded.'};
  const branch=branchFor(body.id);
  let started=false;
  try{
    if(await mainHead(network,credential)!==review.base)throw Error('Main changed.');
    const current=await readContent(network,credential,review.base);
    if(current.sha!==review.sha||current.text!==review.before)throw Error('Reviewed content changed.');
    started=true;
    const ref=await github(network,credential,'/git/refs',{method:'POST',body:{ref:'refs/heads/'+branch,sha:review.base}});
    if(ref.ref!=='refs/heads/'+branch||ref.object?.sha!==review.base)throw Error('Branch could not be confirmed.');
    const commit=await github(network,credential,file,{method:'PUT',body:{
      branch,sha:review.sha,content:Buffer.from(review.after,'utf8').toString('base64'),
      message:row.kind==='rollback'?'Roll back reviewed portfolio content':'Publish reviewed portfolio content',
    }});
    if(!pointer.test(commit.commit?.sha)||commit.content?.path!==contentPath)throw Error('Commit could not be confirmed.');
    if(await mainHead(network,credential)!==review.base)throw Error('Main changed before opening the pull request.');
    const created=await github(network,credential,'/pulls',{method:'POST',body:{
      head:branch,base:'main',title:row.kind==='rollback'?'Roll back reviewed portfolio content':'Publish reviewed portfolio content',
      body:'The portfolio owner approved the reviewed data change. Merge through normal repository checks.',
    }});
    const pr=pullRequest(created,branch);
    if(pr.headSha!==commit.commit.sha||pr.state!=='open'||pr.merged)throw Error('Pull request could not be confirmed.');
    await sql("UPDATE content_publications SET state='submitted',pull_request=?,head_sha=? WHERE id=? AND subject=?",pr.number,pr.headSha,body.id,owner).run();
    return {status:201,pullRequestUrl:pr.url,message:'Pull request created. Merge and deployment are pending.'};
  }catch{
    await sql('UPDATE content_publications SET state=? WHERE id=? AND subject=?',started?'uncertain':'failed',body.id,owner).run();
    return {status:409,message:started?'GitHub confirmation is unavailable. Check the listed branch before retrying.':'The repository changed or could not be reached. Review the drafts again.'};
  }
}

export async function contentHistory(sql,owner){
  const {results}=await sql("SELECT id,kind,state,created,pull_request,head_sha,verified FROM content_publications WHERE subject=? AND state<>'review' ORDER BY created DESC LIMIT 25",owner).all();
  return results.map(({id,kind,state,created,pull_request,head_sha,verified})=>({
    id,kind,state,created,verified,commit:head_sha,branchUrl:'https://github.com/mustafa-shah-tech/Portfolio/tree/'+branchFor(id),
    url:pull_request?'https://github.com/mustafa-shah-tech/Portfolio/pull/'+pull_request:null,
  }));
}

export async function contentStatus({sql,network,credential,owner,id,digest}){
  if(typeof id!=='string'||!reviewId.test(id))return null;
  const row=await sql("SELECT state,payload,pull_request,head_sha FROM content_publications WHERE subject=? AND id=? AND state='submitted'",owner,id).first();
  if(!row||!credential)return null;
  const pr=await readPullRequest(network,credential,row.pull_request,branchFor(id));
  if(pr.headSha!==row.head_sha)throw Error('The pull request head is different from the reviewed commit.');
  const commit=pr.merged?pr.mergedSha:pr.headSha;
  const result={commit,pullRequest:pr.merged?'merged':pr.state,workflow:null,hosts:null};
  if(!commit)return result;
  const runs=await github(network,credential,'/actions/workflows/deploy.yml/runs?head_sha='+commit+'&per_page=5');
  const run=runs.workflow_runs?.find(item=>item.head_sha===commit&&item.head_branch===(pr.merged?'main':branchFor(id))&&Number.isSafeInteger(item.id)&&item.id>0);
  if(run)result.workflow={status:run.status,conclusion:run.conclusion,url:'https://github.com/mustafa-shah-tech/Portfolio/actions/runs/'+run.id};
  if(!pr.merged||run?.status!=='completed'||run.conclusion!=='success')return result;
  const expected=await digest(JSON.stringify(JSON.parse(JSON.parse(row.payload).after)));
  const hosts=['https://mustafa-shah-tech.github.io/Portfolio/','https://portfolio.musstafashah.workers.dev/'];
  result.hosts=await Promise.all(hosts.map(async url=>{
    try{
      const response=await network(url,{redirect:'error',signal:AbortSignal.timeout(5000)});
      if(!response.ok)return {url,status:'unavailable'};
      const reader=response.body?.getReader();
      if(!reader)return {url,status:'unavailable'};
      const decoder=new TextDecoder();
      let html='';
      try{
        while(html.length<6000){
          const {done,value}=await reader.read();
          if(done)break;
          html+=decoder.decode(value.subarray(0,6000-html.length),{stream:true});
        }
      } finally{await reader.cancel().catch(()=>{});}
      const observed=html.match(/<meta name="portfolio-content-release" content="([a-f0-9]{64})"/)?.[1];
      return {url,status:observed===expected?'verified':'pending'};
    }catch{return {url,status:'unavailable'};}
  }));
  return result;
}

export async function verifyContentPublication(context){
  const result=await contentStatus(context);
  if(!result)return null;
  if(result.hosts?.length===2&&result.hosts.every(host=>host.status==='verified')){
    const row=await context.sql("UPDATE content_publications SET verified=COALESCE(verified,?) WHERE id=? AND subject=? AND state='submitted' RETURNING verified",
      context.now,context.id,context.owner).first();
    if(row)result.verified=row.verified;
  }else if(result.pullRequest==='closed'){
    await context.sql("UPDATE content_publications SET state='failed' WHERE id=? AND subject=? AND state='submitted' AND verified IS NULL",context.id,context.owner).run();
  }
  return result;
}
