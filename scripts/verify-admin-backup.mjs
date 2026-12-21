import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const backupPath = process.argv[2];
if (!backupPath) {
  console.error('Usage: node scripts/verify-admin-backup.mjs <private D1 SQL export>');
  process.exit(2);
}

const restored = new DatabaseSync(':memory:');
const expected = new DatabaseSync(':memory:');
try {
  restored.exec(readFileSync(backupPath, 'utf8'));
  if (restored.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' ||
      restored.prepare('PRAGMA foreign_key_check').get()) {
    throw new Error('integrity');
  }
  const migrations = new URL('../admin-auth/migrations/', import.meta.url);
  const files = readdirSync(migrations).filter(name => /^\d{4}_.+\.sql$/.test(name)).sort();
  for (const file of files) expected.exec(readFileSync(new URL(file, migrations), 'utf8'));
  const tables = expected.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
  const columns = database => database.prepare('SELECT name, type, "notnull", pk, dflt_value FROM pragma_table_info(?) ORDER BY cid');
  const restoredColumns = columns(restored);
  const expectedColumns = columns(expected);
  const differences = tables.map(({ name }) => name).filter(name =>
    JSON.stringify(restoredColumns.all(name)) !== JSON.stringify(expectedColumns.all(name)));
  if (differences.length) {
    console.error('Schema differs for the following tables:', differences.join(', '));
    process.exitCode = 1;
  } else {
    console.log(JSON.stringify({ integrity: 'ok', foreignKeys: 'ok', tablesCompared: tables.length }));
  }
} catch {
  // A provider error or malformed export can contain values from a private SQL statement.
  console.error('Could not verify the private database export.');
  process.exitCode = 1;
} finally {
  expected.close();
  restored.close();
}
