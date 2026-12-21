import { blogSlugs, originalBlog, publicBlogSlugs, validateMarkdown } from './blog.mjs';
import { escapeHtml } from './projects.mjs';
import { ownsMediaSql } from './media-library.mjs';

export const articleWorkspacePath = /^\/api\/article-workspace(?:\/([a-z0-9-]{1,80})(?:\/(revisions)(?:\/([1-9]\d{0,8}))?)?)?$/;
const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const mediaId = /^[a-f0-9]{64}$/;
const draftLimit = 100;
const fields = ['title','description','date','category','tags'];
const defaults = { author:'', updatedDate:'', featuredImage:'', seoTitle:'', seoDescription:'', canonical:'', lifecycle:'active' };

function metadata(value, current) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => key==='lifecycle' || !Object.hasOwn(defaults,key))) throw Error('Unsupported article metadata.');
  const next = { ...current };
  for (const [key, text] of Object.entries(value)) {
    if (typeof text !== 'string' || text.length > 400 || /[\x00-\x1f\x7f]/.test(text)) throw Error('Invalid article metadata.');
    if (key==='featuredImage' && text && !mediaId.test(text)) throw Error('Choose a media library image.');
    if (key==='updatedDate' && text) {
      const date = new Date(text + 'T00:00:00Z');
      if (!/^\d{4}-\d\d-\d\d$/.test(text) || !Number.isFinite(date.valueOf()) || date.toISOString().slice(0,10)!==text) throw Error('Invalid updated date.');
    }
    if (key==='canonical' && text) {
      const url = new URL(text);
      if (url.protocol!=='https:' || url.username || url.password || url.hash) throw Error('Enter an HTTPS canonical URL without a fragment.');
    }
    next[key] = text.trim();
  }
  return next;
}

function markdownSource(article, previous) {
  if (!article || typeof article!=='object'||typeof article.body!=='string'||!Array.isArray(article.tags)||
      Object.keys(article).some(key => key!=='body'&&!fields.includes(key))) throw Error('Invalid article fields.');
  for (const key of ['title','description','date','category']) {
    if (typeof article[key]!=='string'||/[\r\n]/.test(article[key])) throw Error('Enter valid article metadata.');
  }
  const rows=fields.map(key=>key+': '+JSON.stringify(article[key]));
  const project=previous?.frontmatter.project;
  if(project) rows.push('project:','  label: '+JSON.stringify(project.label),'  path: '+JSON.stringify(project.path));
  return validateMarkdown('---\n'+rows.join('\n')+'\n---\n'+article.body);
}

function value(slug,row) {
  const original=originalBlog(slug);
  if(!row&&!original)return null;
  const parsed=validateMarkdown(row?.markdown??original);
  return {
    slug,article:{ ...Object.fromEntries(fields.map(key=>[key,parsed.frontmatter[key]])),body:parsed.body },
    workspace:{ ...defaults,...(row?JSON.parse(row.workspace):{}) },
    revision:row?.revision??0,updated:row?.updated??null,published:publicBlogSlugs.includes(slug),
  };
}

const lookup=(sql,owner,slug)=>sql('SELECT markdown,workspace,revision,updated FROM blog_drafts WHERE subject=? AND slug=?',owner,slug).first();
const conflict={ status:409,error:'Article changed or this slug already exists. Reload and retry.' };
const imageReferences=(body,featuredImage)=>Array.from(new Set([
  ...Array.from(body.matchAll(/!\[[^\]\n]*\]\(\/api\/media\/([a-f0-9]{64})\)/g),match=>match[1]),
  ...(featuredImage?[featuredImage]:[]),
]));

function frontmatterLine(markdown,key) {
  // The listing needs only short metadata, so it does not retrieve article bodies.
  const frontmatter=markdown.split(/\r?\n---(?:\r?\n|$)/,1)[0];
  const match=new RegExp('^'+key+':[ \\t]*(.+)$','m').exec(frontmatter);
  if(!match)return '';
  const raw=match[1].trim();
  if(raw.startsWith('"')) {
    try { return JSON.parse(raw); } catch { return ''; }
  }
  return raw.startsWith("'")?raw.slice(1,-1).replaceAll("''","'"):raw;
}

export async function listArticles(sql,owner) {
  const {results}=await sql('SELECT slug,substr(markdown,1,3600) AS metadata,workspace,revision,updated FROM blog_drafts WHERE subject=? LIMIT ?',owner,draftLimit).all();
  const drafts=new Map(results.map(row=>[row.slug,row]));
  const slugs=new Set([...blogSlugs,...drafts.keys()]);
  return Array.from(slugs,slug=>{
    const draft=drafts.get(slug);
    const source=draft?.metadata??originalBlog(slug);
    return {
      slug,title:frontmatterLine(source,'title')||slug,category:frontmatterLine(source,'category'),
      date:frontmatterLine(source,'date'),updated:draft?.updated??null,published:publicBlogSlugs.includes(slug),
      revision:draft?.revision??0,archived:draft?JSON.parse(draft.workspace).lifecycle==='archived':false,
    };
  });
}

export async function readArticle(sql,owner,slug) {
  return value(slug,await lookup(sql,owner,slug));
}

export async function articleRevisions(sql,owner,slug,revision,before) {
  if(revision){
    const row=await sql('SELECT markdown,workspace,revision,updated FROM article_revisions WHERE subject=? AND slug=? AND revision=?',owner,slug,revision).first();
    return row?value(slug,row):null;
  }
  const older=Number.isSafeInteger(before)&&before>0;
  const {results}=await sql(
    'SELECT revision,updated FROM article_revisions WHERE subject=? AND slug=?'+
    (older?' AND revision<?':'')+' ORDER BY revision DESC LIMIT 20',...(older?[owner,slug,before]:[owner,slug]),
  ).all();
  return results;
}

export async function writeArticle({sql,owner,slug,body,now}) {
  if(!validSlug.test(slug)||!body||!Number.isSafeInteger(body.revision)||body.revision<0||
    !['save','preview','archive','restore','restore-revision'].includes(body.action))return {status:400,error:'Invalid article operation.'};
  const row=await lookup(sql,owner,slug);
  if((row?.revision??0)!==body.revision)return conflict;
  const current=value(slug,row);
  let workspace=current?.workspace??{...defaults};
  let source=row?.markdown??originalBlog(slug);
  if(body.action==='save'||body.action==='preview'){
    if(workspace.lifecycle==='archived')return {status:409,error:'Restore the article before editing.'};
    let parsed;
    try {
      parsed=markdownSource(body.article,source?validateMarkdown(source):null);
      workspace=metadata(body.details,workspace);
      if(workspace.updatedDate&&workspace.updatedDate<parsed.frontmatter.date)throw Error('Updated date must be on or after publication date.');
    }catch(error){return {status:400,error:error.message};}
    const images=imageReferences(parsed.body,workspace.featuredImage);
    if(images.length){
      const {results}=await sql('SELECT id FROM media_drafts WHERE subject=? LIMIT 20',owner).all();
      const owned=new Set(results.map(item=>item.id));
      if(images.some(id=>!owned.has(id)))return {status:400,error:'Choose images belonging to this portfolio.'};
    }
    if(body.action==='preview')return {status:200,data:{preview:articlePreview(parsed),workspace}};
    source=parsed.markdown;
  }else if(body.action==='restore-revision'){
    if(workspace.lifecycle==='archived'||!Number.isSafeInteger(body.restoreRevision)||body.restoreRevision<=0)return {status:409,error:'Restore this article before editing a revision.'};
    const older=await sql('SELECT markdown,workspace FROM article_revisions WHERE subject=? AND slug=? AND revision=?',owner,slug,body.restoreRevision).first();
    if(!row||!older)return {status:404,error:'Revision not found.'};
    source=older.markdown;
    workspace={...defaults,...JSON.parse(older.workspace),lifecycle:'active'};
  }else if(current&&body.action==='archive'&&workspace.lifecycle==='active'){
    workspace.lifecycle='archived';
  }else if(current&&body.action==='restore'&&workspace.lifecycle==='archived'){
    workspace.lifecycle='active';
  }else{
    return {status:409,error:'This lifecycle action is unavailable.'};
  }
  const images=imageReferences(source,workspace.featuredImage);
  const guard=images.length?' AND '+ownsMediaSql:'';
  const mediaArgs=guard?[JSON.stringify(images),owner]:[];
  const saved=row?await sql(
    'UPDATE blog_drafts SET markdown=?,workspace=?,revision=revision+1,updated=? WHERE subject=? AND slug=? AND revision=?'+guard+' RETURNING revision',
    source,JSON.stringify(workspace),now,owner,slug,body.revision,...mediaArgs,
  ).first():await sql(
    'INSERT INTO blog_drafts(subject,slug,markdown,workspace,revision,updated) SELECT ?,?,?,?,1,? WHERE'+
    ' (SELECT COUNT(*) FROM blog_drafts WHERE subject=?)<?'+guard+' ON CONFLICT(subject,slug) DO NOTHING RETURNING revision',
    owner,slug,source,JSON.stringify(workspace),now,owner,draftLimit,...mediaArgs,
  ).first();
  if(!saved)return conflict;
  return {status:200,data:value(slug,{markdown:source,workspace:JSON.stringify(workspace),revision:saved.revision,updated:now})};
}

function inline(value) {
  let result='',cursor=0;
  for(const match of value.matchAll(/`([^`\n]+)`|(!?)\[([^\]\n]+)\]\(([^)\s]+)\)/g)){
    result+=escapeHtml(value.slice(cursor,match.index));
    if(match[1])result+='<code>'+escapeHtml(match[1])+'</code>';
    else if(match[2]){
      result+=/^\/api\/media\/[a-f0-9]{64}$/.test(match[4])
        ?'<img src="'+escapeHtml(match[4])+'" alt="'+escapeHtml(match[3])+'" loading="lazy">'
        :escapeHtml(match[0]);
    }else {
      let href='';
      try {
        const link=new URL(match[4]);
        if(link.protocol==='https:'&&!link.username&&!link.password)href=link.href;
      }catch{}
      result+=href?'<a href="'+escapeHtml(href)+'" rel="noopener noreferrer">'+escapeHtml(match[3])+'</a>':escapeHtml(match[0]);
    }
    cursor=match.index+match[0].length;
  }
  return result+escapeHtml(value.slice(cursor));
}

export function articlePreview({frontmatter,body}) {
  const blocks=[];
  let pending=[],code=null;
  const flush=()=>{if(pending.length)blocks.push('<p>'+inline(pending.join(' '))+'</p>');pending=[];};
  for(const line of body.split('\n')){
    if(/^```/.test(line)){
      if(code){blocks.push('<pre><code>'+escapeHtml(code.join('\n'))+'</code></pre>');code=null;}
      else{flush();code=[];}
    }else if(code)code.push(line);
    else{
      const heading=/^(#{1,6}) (.+)$/.exec(line);
      if(heading){flush();const level=Math.min(heading[1].length+1,6);blocks.push('<h'+level+'>'+inline(heading[2])+'</h'+level+'>');}
      else if(!line.trim())flush();
      else pending.push(line);
    }
  }
  if(code)blocks.push('<pre><code>'+escapeHtml(code.join('\n'))+'</code></pre>');
  flush();
  return '<article><h1>'+escapeHtml(frontmatter.title)+'</h1><p>'+escapeHtml(frontmatter.description)+'</p>'+blocks.join('')+'</article>';
}
