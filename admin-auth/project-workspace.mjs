import { catalog, findProject, validateDraft } from './projects.mjs';
import { ownsMediaSql } from './media-library.mjs';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const mediaId = /^[a-f0-9]{64}$/;
const maxDrafts = 150;
const textLimits = {
  summary: 400, seoTitle: 150, seoDescription: 400,
};
const metadataFields = ['summary', 'repoUrl', 'order', 'started', 'completed', 'images', 'featuredImage', 'seoTitle', 'seoDescription'];
const baseFields = [
  'name','category','description','stack','features','featured','mark','status',
  'context','architecture','decision','limitations','contribution','roadmap','liveUrl','releaseUrl',
  'license','operatingSystem','softwareRequirements',
];
export const projectWorkspacePath = /^\/api\/project-workspace(?:\/([a-z0-9-]{1,80}))?$/;
const draftRow = (sql, owner, slug) =>
  sql('SELECT payload,revision,updated FROM project_drafts WHERE subject=? AND slug=?', owner, slug).first();

function defaultMetadata(project, index) {
  return {
    summary:'', repoUrl: project.sourceAvailable ? 'https://github.com/mustafa-shah-tech/' + project.repo : '',
    order: index < 0 ? catalog.length : index, started:'', completed:'', images:[], featuredImage:'',
    seoTitle:'', seoDescription:'', lifecycle:'active',
  };
}

function view(slug, row) {
  const base = findProject(slug);
  if (!base && !row) return null;
  const saved = row ? JSON.parse(row.payload) : base;
  const { workspace, ...project } = saved;
  return {
    project, workspace:{ ...defaultMetadata(project, catalog.indexOf(base)), ...workspace },
    curated:Boolean(base), revision:row?.revision ?? 0, updated:row?.updated ?? null,
  };
}

export async function readWorkspaceProject(sql, owner, slug) {
  const result = view(slug, await draftRow(sql, owner, slug));
  return result?.workspace.lifecycle === 'removed' ? null : result;
}

export async function listWorkspaceProjects(sql, owner) {
  const { results } = await sql(
    "SELECT slug,revision,updated,json_extract(payload,'$.name') AS name,json_extract(payload,'$.category') AS category," +
    "json_extract(payload,'$.stack') AS stack,json_extract(payload,'$.featured') AS featured," +
    "json_extract(payload,'$.status') AS status,json_extract(payload,'$.sourceAvailable') AS sourceAvailable," +
    "json_extract(payload,'$.liveUrl') AS liveUrl,json_extract(payload,'$.workspace') AS workspace" +
    ' FROM project_drafts WHERE subject=? LIMIT ?', owner, maxDrafts,
  ).all();
  const drafts = new Map(results.map(row => [row.slug, row]));
  const sources = [...catalog, ...results.filter(row => !findProject(row.slug)).map(({ slug }) => ({ slug }))];
  return sources.flatMap((base, index) => {
    const row = drafts.get(base.slug);
    const workspace = row?.workspace ? JSON.parse(row.workspace) : null;
    if (workspace?.lifecycle === 'removed') return [];
    return [{
      slug:base.slug, name:row?.name ?? base.name, category:row?.category ?? base.category,
      stack:row?.stack ? JSON.parse(row.stack) : base.stack, featured:row ? Boolean(row.featured) : base.featured,
      status:row?.status ?? base.status, repository:Boolean(workspace?.repoUrl ?? (row?.sourceAvailable ?? base.sourceAvailable)),
      live:Boolean(row?.liveUrl ?? base.liveUrl), order:workspace?.order ?? index,
      published:Boolean(findProject(base.slug)),
      state:workspace?.lifecycle === 'archived' ? 'archived' : row ? 'draft' : 'published',
      updated:row?.updated ?? null,
    }];
  });
}

function dateValue(value) {
  if (value === '') return value;
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) throw Error('Use a valid project date.');
  const parsed = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0,10) !== value) throw Error('Use a valid project date.');
  return value;
}

function validateMetadata(input, current) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !metadataFields.includes(key))) throw Error('Unsupported project detail.');
  const details = { ...current };
  for (const [key, value] of Object.entries(input)) {
    if (Object.hasOwn(textLimits, key)) {
      if (typeof value !== 'string' || value.length > textLimits[key] || /[\x00-\x1f\x7f]/.test(value)) throw Error('Invalid short text.');
      details[key] = value.trim();
    } else if (key === 'repoUrl') {
      if (typeof value !== 'string' || (value !== '' && !/^https:\/\/github\.com\/[a-z\d-]+\/[a-z\d._-]+\/?$/i.test(value))) throw Error('Use an HTTPS GitHub repository URL.');
      details.repoUrl = value;
    } else if (key === 'order') {
      if (!Number.isInteger(value) || value < 0 || value > 10000) throw Error('Display order must be a whole number from 0 to 10000.');
      details.order = value;
    } else if (key === 'images') {
      if (!Array.isArray(value) || value.length > 8 || value.some(id => typeof id !== 'string' || !mediaId.test(id))) throw Error('Choose up to eight images from the media library.');
      details.images = [...new Set(value)];
    } else if (key === 'featuredImage') {
      if (typeof value !== 'string' || (value !== '' && !mediaId.test(value))) throw Error('Choose a media library image.');
      details.featuredImage = value;
    } else {
      details[key] = dateValue(value);
    }
  }
  if (details.started && details.completed && details.completed < details.started) throw Error('Completion must be on or after the start date.');
  if (details.featuredImage && !details.images.includes(details.featuredImage)) throw Error('The featured image must also be selected in project images.');
  return details;
}

const conflict = { status:409, error:'Project changed or the slug is already in use. Reload and retry.' };

export async function updateWorkspaceProject({ sql, owner, slug, body, now }) {
  if (!slugPattern.test(slug) || !body || !Number.isSafeInteger(body.revision) || body.revision < 0 ||
      !['save','preview','archive','restore','remove'].includes(body.action)) return { status:400, error:'Invalid project operation.' };
  const row = await draftRow(sql, owner, slug);
  const current = view(slug, row);
  if ((row?.revision ?? 0) !== body.revision || current?.workspace.lifecycle === 'removed') return conflict;
  const base = current?.project ?? { slug, sourceAvailable:false, repo:'', featured:false, mark:'', status:'Draft' };
  let project = base;
  let workspace = current?.workspace ?? defaultMetadata(base, -1);

  if (body.action === 'save' || body.action === 'preview') {
    if (workspace.lifecycle === 'archived') return { status:409, error:'Restore this draft before editing.' };
    try {
      if (!body.project || Object.keys(body.project).some(key => !baseFields.includes(key))) throw Error('Unsupported project field.');
      const patch = { ...body.project };
      const clearHighlights = Array.isArray(patch.features) && patch.features.length === 0;
      if (clearHighlights) delete patch.features;
      project = validateDraft(base, patch);
      if (clearHighlights) project.features = [];
      if (!project.name || !project.category || !project.description || !project.stack?.length) throw Error('Title, category, description and technologies are required.');
      workspace = validateMetadata(body.details, workspace);
    } catch (error) {
      return { status:400, error:error.message };
    }
    if (workspace.images.length) {
      const { results } = await sql('SELECT id FROM media_drafts WHERE subject=? LIMIT 20', owner).all();
      const owned = new Set(results.map(item => item.id));
      if (workspace.images.some(id => !owned.has(id))) return { status:400, error:'Select images belonging to this portfolio.' };
    }
    if (body.action === 'preview') return { status:200, data:{ project, workspace, revision:body.revision } };
  } else {
    if (body.action === 'archive' && workspace.lifecycle === 'active' && current) {
      workspace.lifecycle = 'archived';
    } else if (body.action === 'restore' && workspace.lifecycle === 'archived') {
      workspace.lifecycle = 'active';
    } else if (body.action === 'remove' && workspace.lifecycle === 'archived' && !current?.curated && body.confirm === slug) {
      workspace.lifecycle = 'removed';
    } else {
      return { status:409, error:'This lifecycle action is unavailable for the selected project.' };
    }
  }

  const payload = JSON.stringify({ ...project, workspace });
  const guard=workspace.images.length&&workspace.lifecycle!=='removed'?' AND '+ownsMediaSql:'';
  const mediaArgs=guard?[JSON.stringify(workspace.images),owner]:[];
  const saved = row ? await sql(
    'UPDATE project_drafts SET payload=?,revision=revision+1,updated=? WHERE subject=? AND slug=? AND revision=?'+guard+' RETURNING revision',
    payload, now, owner, slug, body.revision,...mediaArgs,
  ).first() : await sql(
    'INSERT INTO project_drafts(subject,slug,payload,revision,updated) SELECT ?,?,?,1,? WHERE' +
    ' (SELECT COUNT(*) FROM project_drafts WHERE subject=?)<?'+guard+' ON CONFLICT(subject,slug) DO NOTHING RETURNING revision',
    owner, slug, payload, now, owner, maxDrafts,...mediaArgs,
  ).first();
  if (!saved) return conflict;
  return { status:200, data:{ project, workspace, revision:saved.revision, updated:now, curated:Boolean(current?.curated) } };
}
