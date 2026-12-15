CREATE TABLE blog_drafts (
 subject TEXT NOT NULL,
 slug TEXT NOT NULL,
 markdown TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision>0),
 updated INTEGER NOT NULL,
 PRIMARY KEY(subject,slug)
);
