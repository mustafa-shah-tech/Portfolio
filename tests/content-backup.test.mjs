import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,symlinkSync,statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { backupContent,reviewRestore,restoreContent } from '../scripts/content-backup.mjs';
const files=['profile','projects','contact','skills','certificates','site'];
function setup(t){
 const base=mkdtempSync(join(tmpdir(),'portfolio-test-'));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 const root=join(base,'repo');mkdirSync(join(root,'src/data'),{recursive:true});
 const git=(...args)=>execFileSync('git',['-C',root,...args],{stdio:['ignore','pipe','pipe']}).toString().trim();
 git('init');git('config','user.email','fixture@example.invalid');git('config','user.name','Fixture');
 const file=n=>join(root,'src/data',n+'.ts');
 for(const n of files)writeFileSync(file(n),'original '+n);
 git('add','.');git('commit','-m','Original');
 const old=git('rev-parse','HEAD'),backup=backupContent(root,old,base);
 writeFileSync(file('profile'),'updated profile');writeFileSync(file('projects'),'updated projects');
 git('add','.');git('commit','-m','Update');
 return {base,root,git,file,backup};
}
test('review and restore historical content without modifying Git history',t=>{
 const {root,git,file,backup}=setup(t),head=git('rev-parse','HEAD');
 assert.equal(statSync(backup).mode&0o777,0o600);
 const review=reviewRestore(root,backup);assert.equal(review.files.filter(x=>x.changed).length,2);
 const result=restoreContent(root,backup,review.approval);t.after(()=>rmSync(join(result.rollback,'..'),{recursive:true,force:true}));
 assert.equal(result.changed,2);assert.equal(readFileSync(file('profile'),'utf8'),'original profile');assert.equal(readFileSync(file('projects'),'utf8'),'original projects');
 assert.equal(git('rev-parse','HEAD'),head);
 const rollback=JSON.parse(readFileSync(result.rollback,'utf8'));assert.equal(rollback.commit,head);
 assert.equal(Buffer.from(rollback.files[0].data,'base64').toString(),'updated profile');
});
test('tampered bytes and recomputed checksums fail against Git history',t=>{
 const {root,backup}=setup(t);
 const manifest=JSON.parse(readFileSync(backup,'utf8'));
 manifest.files[0].data=Buffer.from('tampered').toString('base64');writeFileSync(backup,JSON.stringify(manifest));
 assert.throws(()=>reviewRestore(root,backup),/Integrity/);
 manifest.files[0].sha256=createHash('sha256').update('tampered').digest('hex');writeFileSync(backup,JSON.stringify(manifest));
 assert.throws(()=>reviewRestore(root,backup),/Git history mismatch/);
});
test('stale approvals, dirty worktrees and unapproved paths fail closed',t=>{
 const {root,git,file,backup}=setup(t);
 const review=reviewRestore(root,backup);
 writeFileSync(file('profile'),'dirty');
 assert.throws(()=>restoreContent(root,backup,review.approval),/Clean working tree/);
 git('add','.');git('commit','-m','New content');
 assert.throws(()=>restoreContent(root,backup,review.approval),/Review approval mismatch/);
 assert.throws(()=>backupContent(root,'HEAD',root),/outside repository/);
 const manifest=JSON.parse(readFileSync(backup,'utf8'));manifest.files[0].path='../escape';writeFileSync(backup,JSON.stringify(manifest));
 assert.throws(()=>reviewRestore(root,backup),/Invalid backup entry/);
});
test('symlink restoration targets are rejected without touching external files',t=>{
 const {root,base,file,backup}=setup(t);
 const outside=join(base,'external');writeFileSync(outside,'preserve');
 rmSync(file('profile'));symlinkSync(outside,file('profile'));
 assert.throws(()=>reviewRestore(root,backup),/Unsafe target/);
 assert.equal(readFileSync(outside,'utf8'),'preserve');
});
