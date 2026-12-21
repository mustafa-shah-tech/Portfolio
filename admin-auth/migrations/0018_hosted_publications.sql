CREATE TABLE hosted_publications (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  revision INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('publish','rollback')),
  state TEXT NOT NULL CHECK (state IN ('pending','submitted','failed','uncertain')),
  payload TEXT NOT NULL,
  pull_request INTEGER,
  head_sha TEXT,
  created INTEGER NOT NULL,
  verified INTEGER,
  verified_sha TEXT,
  outcome TEXT
);
CREATE UNIQUE INDEX hosted_publication_revision ON hosted_publications(subject,revision,kind) WHERE state<>'failed';
CREATE INDEX hosted_publications_owner ON hosted_publications(subject,created DESC);
