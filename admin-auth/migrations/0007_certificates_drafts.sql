CREATE TABLE certificates_drafts (
 subject TEXT PRIMARY KEY,
 payload TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision>0),
 updated INTEGER NOT NULL
);
