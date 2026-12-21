INSERT INTO owner_account (id, username, salt, password_hash, iterations, version, created, updated)
SELECT 'portfolio-owner', ?, ?, ?, ?, 1, unixepoch(), unixepoch()
WHERE NOT EXISTS (SELECT 1 FROM owner_account WHERE id = 'portfolio-owner')
  AND NOT EXISTS (SELECT 1 FROM sessions WHERE subject = 'portfolio-owner' AND expires > unixepoch())
RETURNING version;
