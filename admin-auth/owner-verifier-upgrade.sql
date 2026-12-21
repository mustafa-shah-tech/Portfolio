UPDATE owner_account
SET salt = ?, password_hash = ?, password_algorithm = 'scrypt-n16384-r8-p5-v1',
    version = version + 1, updated = unixepoch()
WHERE id = 'portfolio-owner' AND version = ?
  AND password_algorithm = 'pbkdf2-sha256' AND iterations = 600000
  AND NOT EXISTS (SELECT 1 FROM sessions WHERE subject = 'portfolio-owner' AND expires > unixepoch())
RETURNING version;
