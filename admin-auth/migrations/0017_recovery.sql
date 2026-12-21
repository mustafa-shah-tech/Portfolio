ALTER TABLE owner_account ADD COLUMN recovery_email TEXT;
ALTER TABLE owner_account ADD COLUMN recovery_verified INTEGER;

CREATE TABLE recovery_challenges (
  purpose TEXT PRIMARY KEY CHECK (purpose IN ('verify','reset')),
  digest TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  version INTEGER NOT NULL,
  expires INTEGER NOT NULL
);

CREATE TABLE hosted_oauth_state (
  digest TEXT PRIMARY KEY,
  verifier TEXT NOT NULL,
  nonce TEXT NOT NULL,
  version INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX hosted_oauth_expiry ON hosted_oauth_state(expires);

CREATE TRIGGER invalidate_recovery_on_owner_change
AFTER UPDATE OF version ON owner_account
WHEN new.version <> old.version
BEGIN
  DELETE FROM recovery_challenges;
  DELETE FROM hosted_oauth_state;
END;
