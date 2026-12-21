import { catalog } from './projects.mjs';
import { listArticles } from './article-workspace.mjs';
import { visibleAdminGroups } from './shell.mjs';

const contentEntry = (path, slug, label, group) => ({ path: path + '?entry=' + encodeURIComponent(slug), label, group });

export async function adminSearch(sql, owner, options) {
  const [{ results: projects }, articles] = await Promise.all([
    sql("SELECT slug,json_extract(payload,'$.name') AS name FROM project_drafts WHERE subject=? AND COALESCE(json_extract(payload,'$.workspace.lifecycle'),'active')<>'removed' LIMIT 150", owner).all(),
    listArticles(sql,owner),
  ]);
  const projectDrafts = new Map(projects.map(({ slug, name }) => [slug, name]));
  const destinations = visibleAdminGroups(options).flatMap(([group, links]) => links.map(([path, label]) => ({ path, label, group })));
  const published = new Set(catalog.map(project => project.slug));
  return [
    ...destinations,
    ...catalog.map(({ slug, name }) => contentEntry('/admin/projects', slug, projectDrafts.get(slug) || name, 'Project')),
    ...projects.filter(({slug})=>!published.has(slug)).map(({slug,name})=>contentEntry('/admin/projects',slug,name||slug,'Project draft')),
    ...articles.map(({slug,title,published})=>contentEntry('/admin/blog',slug,title,published?'Article':'Article draft')),
  ];
}
