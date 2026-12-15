CREATE TABLE project_drafts (
 subject TEXT NOT NULL,
 slug TEXT NOT NULL,
 payload TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision > 0),
 updated INTEGER NOT NULL,
 PRIMARY KEY(subject,slug)
);
