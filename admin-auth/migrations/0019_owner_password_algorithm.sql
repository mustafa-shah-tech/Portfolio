ALTER TABLE owner_account ADD COLUMN password_algorithm TEXT NOT NULL DEFAULT 'pbkdf2-sha256'
  CHECK (password_algorithm IN ('pbkdf2-sha256', 'scrypt-n16384-r8-p5-v1'));
