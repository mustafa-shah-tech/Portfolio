CREATE TABLE seo_page_drafts (
  subject TEXT NOT NULL,
  page TEXT NOT NULL,
  payload TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  updated INTEGER NOT NULL,
  PRIMARY KEY (subject,page)
);
