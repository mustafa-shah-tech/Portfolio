import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

test('admin backups restore in isolation and report schema drift without printing records', () => {
  const dir = mkdtempSync(join(tmpdir(), 'portfolio-backup-test-'));
  try {
    const path = join(dir, 'backup.sql');
    const script = fileURLToPath(new URL('../scripts/verify-admin-backup.mjs', import.meta.url));
    const migrations = new URL('../admin-auth/migrations/', import.meta.url);
    const schema = readdirSync(migrations).filter(file => file.endsWith('.sql')).sort()
      .map(file => readFileSync(new URL(file, migrations), 'utf8')).join('\n');
    const run = sql => {
      writeFileSync(path, sql);
      return spawnSync(process.execPath, [script, path], { encoding: 'utf8' });
    };
    const good = run(schema + "\nINSERT INTO sessions VALUES ('fixture-private-marker', 'test-owner', 1);");
    assert.equal(good.status, 0);
    assert.equal(JSON.parse(good.stdout).integrity, 'ok');
    assert.doesNotMatch(good.stdout + good.stderr, /fixture-private-marker/);
    const drift = run(schema + '\nDROP TABLE project_drafts;');
    assert.equal(drift.status, 1);
    assert.match(drift.stderr, /project_drafts/);
    const invalid = run('fixture-private-marker');
    assert.equal(invalid.status, 1);
    assert.doesNotMatch(invalid.stdout + invalid.stderr, /fixture-private-marker/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
