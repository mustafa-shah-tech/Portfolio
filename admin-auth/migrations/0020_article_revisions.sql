ALTER TABLE blog_drafts ADD COLUMN workspace TEXT NOT NULL DEFAULT '{}';

CREATE TABLE article_revisions (
  subject TEXT NOT NULL,
  slug TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  markdown TEXT NOT NULL,
  workspace TEXT NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (subject, slug, revision)
);

INSERT INTO article_revisions (subject, slug, revision, markdown, workspace, updated)
SELECT subject, slug, revision, markdown, workspace, updated FROM blog_drafts;

CREATE TRIGGER article_revision_created
AFTER INSERT ON blog_drafts
BEGIN
  INSERT INTO article_revisions (subject, slug, revision, markdown, workspace, updated)
  VALUES (new.subject, new.slug, new.revision, new.markdown, new.workspace, new.updated);
END;

CREATE TRIGGER article_revision_updated
AFTER UPDATE OF revision ON blog_drafts
WHEN new.revision <> old.revision
BEGIN
  INSERT INTO article_revisions (subject, slug, revision, markdown, workspace, updated)
  VALUES (new.subject, new.slug, new.revision, new.markdown, new.workspace, new.updated);
END;
