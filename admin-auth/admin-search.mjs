import { catalog } from './projects.mjs';
import { blogSlugs, originalBlog, validateMarkdown } from './blog.mjs';
import { visibleAdminGroups } from './shell.mjs';

function articleTitle(markdown, fallback) {
  try { return validateMarkdown(markdown).frontmatter.title; }
  catch { return fallback; }
}

const articleTitles = new Map(blogSlugs.map(slug => [slug, articleTitle(originalBlog(slug), slug)]));
const contentEntry = (path, slug, label, group) => ({ path: path + '?entry=' + encodeURIComponent(slug), label, group });

export async function adminSearch(sql, owner, options) {
  const [{ results: projects }, { results: articles }] = await Promise.all([
    sql("SELECT slug,json_extract(payload,'$.name') AS name FROM project_drafts WHERE subject=? AND COALESCE(json_extract(payload,'$.workspace.lifecycle'),'active')<>'removed' LIMIT 150", owner).all(),
    sql('SELECT slug,markdown FROM blog_drafts WHERE subject=? LIMIT 30', owner).all(),
  ]);
  const projectDrafts = new Map(projects.map(({ slug, name }) => [slug, name]));
  const articleDrafts = new Map(articles.map(({ slug, markdown }) => [slug, markdown]));
  const destinations = visibleAdminGroups(options).flatMap(([group, links]) => links.map(([path, label]) => ({ path, label, group })));
  const published = new Set(catalog.map(project => project.slug));
  return [
    ...destinations,
    ...catalog.map(({ slug, name }) => contentEntry('/admin/projects', slug, projectDrafts.get(slug) || name, 'Project')),
    ...projects.filter(({slug})=>!published.has(slug)).map(({slug,name})=>contentEntry('/admin/projects',slug,name||slug,'Project draft')),
    ...blogSlugs.map(slug => {
      const title = articleTitles.get(slug);
      const draft = articleDrafts.get(slug);
      return contentEntry('/admin/blog', slug, draft ? articleTitle(draft, title) : title, 'Article');
    }),
  ];
}
