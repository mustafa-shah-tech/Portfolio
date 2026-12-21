INSERT INTO owner_account (id, username, salt, password_hash, iterations, version, created, updated, password_algorithm)
SELECT 'portfolio-owner', ?, ?, ?, 600000, 1, unixepoch(), unixepoch(), 'scrypt-n16384-r8-p5-v1'
WHERE NOT EXISTS (SELECT 1 FROM owner_account WHERE id = 'portfolio-owner')
  AND NOT EXISTS (SELECT 1 FROM sessions WHERE subject = 'portfolio-owner' AND expires > unixepoch())
RETURNING version;
