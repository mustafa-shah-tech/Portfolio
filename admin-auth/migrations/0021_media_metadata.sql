CREATE TABLE media_metadata (
  subject TEXT NOT NULL,
  id TEXT NOT NULL,
  alt TEXT NOT NULL,
  caption TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  updated INTEGER NOT NULL,
  PRIMARY KEY (subject,id),
  FOREIGN KEY (subject,id) REFERENCES media_drafts(subject,id) ON DELETE CASCADE
);
