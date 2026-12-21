CREATE TABLE content_publications (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('publish','rollback')),
  state TEXT NOT NULL CHECK(state IN ('review','pending','submitted','failed','uncertain')),
  fingerprint TEXT NOT NULL,
  payload TEXT NOT NULL,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  pull_request INTEGER,
  head_sha TEXT
);
CREATE INDEX content_publications_owner ON content_publications(subject,created DESC);
CREATE UNIQUE INDEX content_publications_once ON content_publications(subject,fingerprint)
  WHERE state IN ('pending','submitted','uncertain');
