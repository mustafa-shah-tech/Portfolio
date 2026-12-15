CREATE TABLE oauth_state (digest TEXT PRIMARY KEY, verifier TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE sessions (digest TEXT PRIMARY KEY, subject TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX oauth_expiry ON oauth_state(expires);
CREATE INDEX session_expiry ON sessions(expires);
