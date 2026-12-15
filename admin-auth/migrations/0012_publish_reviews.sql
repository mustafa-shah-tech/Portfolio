CREATE TABLE publish_reviews (subject TEXT PRIMARY KEY, id TEXT NOT NULL, revision INTEGER NOT NULL, payload TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE publish_history (subject TEXT PRIMARY KEY, commit_sha TEXT NOT NULL, file_sha TEXT NOT NULL, payload TEXT NOT NULL);
