CREATE TABLE login_challenges (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE INDEX login_challenge_expiry ON login_challenges(expires);
