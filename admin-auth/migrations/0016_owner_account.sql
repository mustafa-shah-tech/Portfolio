CREATE TABLE owner_account (
  id TEXT PRIMARY KEY CHECK (id = 'portfolio-owner'),
  username TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  iterations INTEGER NOT NULL CHECK (iterations = 600000),
  version INTEGER NOT NULL CHECK (version > 0),
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
);

CREATE TABLE owner_attempt_windows (
  source TEXT NOT NULL,
  operation TEXT NOT NULL,
  bucket INTEGER NOT NULL,
  attempts INTEGER NOT NULL,
  PRIMARY KEY (source, operation)
);
CREATE INDEX owner_attempt_bucket ON owner_attempt_windows(bucket);
CREATE INDEX sessions_owner_expiry ON sessions(subject, expires);

CREATE TRIGGER revoke_owner_sessions_on_credential_change
AFTER UPDATE OF version ON owner_account
WHEN new.version <> old.version
BEGIN
  DELETE FROM sessions WHERE subject = new.id;
END;
