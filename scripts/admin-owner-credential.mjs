import { readFileSync } from 'node:fs';
import { acceptableNewPassword, matchesPassword, passwordRecord } from '../admin-auth/account.mjs';

// Only the private dialog reads this process's redirected input and output.
try {
  const { password, username, previous } = JSON.parse(readFileSync(0, 'utf8'));
  const matched = previous
    ? previous.password_algorithm === 'pbkdf2-sha256' && previous.iterations === 600000 &&
      await matchesPassword(password, previous)
    : acceptableNewPassword(password, password, username);
  process.stdout.write(JSON.stringify(matched ? { matched, ...passwordRecord(password) } : { matched }));
} catch {
  process.exitCode = 1;
}
