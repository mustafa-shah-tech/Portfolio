import { MAX_MEDIA_COUNT } from './media.mjs';
import { mediaPath } from '../src/data/portfolio-content.mjs';

const mediaPattern=/^[a-f0-9]{64}$/;
export const mediaManagePath=/^\/api\/media\/([a-f0-9]{64})\/manage$/;
const references={
  projects:"SELECT 1 FROM project_drafts p WHERE p.subject=m.subject AND COALESCE(json_extract(p.payload,'$.workspace.lifecycle'),'active')<>'removed' "+
    "AND EXISTS(SELECT 1 FROM json_each(p.payload,'$.workspace.images') WHERE value=m.id)",
  articles:"SELECT 1 FROM blog_drafts b WHERE b.subject=m.subject AND (json_extract(b.workspace,'$.featuredImage')=m.id OR instr(b.markdown,'/api/media/'||m.id)>0)",
  revisions:"SELECT 1 FROM article_revisions r WHERE r.subject=m.subject AND (json_extract(r.workspace,'$.featuredImage')=m.id OR instr(r.markdown,'/api/media/'||m.id)>0)",
  seo:"SELECT 1 FROM seo_page_drafts s WHERE s.subject=m.subject AND json_extract(s.payload,'$.socialImage')=m.id",
};
const counts=Object.entries(references).map(([category,expression])=>'(SELECT COUNT(*) FROM ('+expression+')) AS '+category).join(',');
const unused=Object.values(references).map(expression=>'NOT EXISTS('+expression+')').join(' AND ');

export async function mediaLibrary(sql,owner) {
  const {results}=await sql(
    'SELECT m.id,m.name,m.width,m.height,m.size,m.created,COALESCE(a.alt,\'\') AS alt,COALESCE(a.caption,\'\') AS caption,'+
    'COALESCE(a.revision,0) AS revision,'+counts+' FROM media_drafts m LEFT JOIN media_metadata a ON a.subject=m.subject AND a.id=m.id'+
    ' WHERE m.subject=? ORDER BY m.created DESC,m.id LIMIT ?',owner,MAX_MEDIA_COUNT,
  ).all();
  return results.map(item=>({...item,published:Boolean(mediaPath(item.id))}));
}

const safeText=(value,limit)=>typeof value==='string'&&value.length<=limit&&!/[\x00-\x1f\x7f]/.test(value);

export async function manageMedia(sql,owner,id,body,now) {
  if(!mediaPattern.test(id)||!body||!Number.isSafeInteger(body.revision)||body.revision<0)return {status:400,error:'Invalid media operation.'};
  if(body.action==='remove'){
    if(body.confirm!==id)return {status:400,error:'Confirm the selected asset before removing it.'};
    if(mediaPath(id))return {status:409,error:'This asset has a public release. Review its removal before deleting the private copy.'};
    const removed=await sql(
      'DELETE FROM media_drafts AS m WHERE m.subject=? AND m.id=? AND COALESCE('+
      '(SELECT a.revision FROM media_metadata a WHERE a.subject=m.subject AND a.id=m.id),0)=? AND '+unused+' RETURNING id',
      owner,id,body.revision,
    ).first();
    return removed?{status:200,data:{removed:true}}:{status:409,error:'This asset is referenced, has changed, or is already removed.'};
  }
  if(body.action!=='save'||!safeText(body.alt,300)||!safeText(body.caption,600))return {status:400,error:'Enter valid alt text and caption.'};
  const metadata=[body.alt.trim(),body.caption.trim()];
  const saved=body.revision===0?await sql(
    'INSERT INTO media_metadata(subject,id,alt,caption,revision,updated) SELECT ?,?,?,?,1,?'+
    ' WHERE EXISTS(SELECT 1 FROM media_drafts WHERE subject=? AND id=?) ON CONFLICT(subject,id) DO NOTHING RETURNING revision',
    owner,id,...metadata,now,owner,id,
  ).first():await sql(
    'UPDATE media_metadata SET alt=?,caption=?,revision=revision+1,updated=? WHERE subject=? AND id=? AND revision=? RETURNING revision',
    ...metadata,now,owner,id,body.revision,
  ).first();
  return saved?{status:200,data:{revision:saved.revision}}:{status:409,error:'This asset changed or is unavailable. Refresh before editing.'};
}

// Check references in the same database statement that saves a draft.
export const ownsMediaSql='NOT EXISTS(SELECT 1 FROM json_each(?) images WHERE NOT EXISTS(SELECT 1 FROM media_drafts WHERE subject=? AND id=images.value))';
