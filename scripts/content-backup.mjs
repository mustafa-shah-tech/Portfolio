import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync,writeFileSync,mkdtempSync,realpathSync,lstatSync,renameSync,unlinkSync } from 'node:fs';
import { dirname,join,resolve,relative,isAbsolute } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const allowed=['src/data/profile.ts','src/data/projects.ts','src/data/contact.ts','src/data/skills.ts','src/data/certificates.ts','src/data/site.ts'];
const sha=b=>createHash('sha256').update(b).digest('hex');
const git=(root,...args)=>execFileSync('git',['-C',root,...args],{maxBuffer:4*1024*1024});
const inside=(root,p)=>{const r=relative(root,p);return r===''||(!r.startsWith('..')&&!isAbsolute(r));};
function rootOf(root){return realpathSync(git(root,'rev-parse','--show-toplevel').toString().trim());}
function source(root,commit,path){
 const entry=git(root,'ls-tree',commit,'--',path).toString();
 if(!/^100(644|755) blob [a-f0-9]+\t/.test(entry))throw Error('Not a regular tracked file: '+path);
 return git(root,'show',commit+':'+path);
}
function target(root,path){
 const p=join(root,path);
 if(realpathSync(p)!==p||!lstatSync(p).isFile()||lstatSync(p).isSymbolicLink())throw Error('Unsafe target: '+path);
 return p;
}
function verified(root,backup){
 if(backup?.version!==1||!(/^[a-f0-9]{40}$/).test(backup.commit)||!Array.isArray(backup.files)||backup.files.length!==allowed.length)throw Error('Invalid manifest');
 return allowed.map((path,i)=>{
  const f=backup.files[i];
  if(f?.path!==path||typeof f.data!=='string'||f.data.length>4*1024*1024)throw Error('Invalid backup entry');
  const bytes=Buffer.from(f.data,'base64');
  if(bytes.toString('base64')!==f.data||sha(bytes)!==f.sha256||!bytes.equals(source(root,backup.commit,path)))throw Error('Integrity or Git history mismatch: '+path);
  return {path,bytes};
 });
}
export function backupContent(root,ref='HEAD',parent=tmpdir()){
 root=rootOf(root);parent=realpathSync(parent);
 if(inside(root,parent))throw Error('Backup must be outside repository');
 const commit=git(root,'rev-parse','--verify','--end-of-options',ref+'^{commit}').toString().trim();
 const files=allowed.map(path=>{const bytes=source(root,commit,path);return {path,sha256:sha(bytes),data:bytes.toString('base64')};});
 const folder=mkdtempSync(join(parent,'portfolio-backup-'));
 const path=join(folder,'content.json');
 writeFileSync(path,JSON.stringify({version:1,commit,files},null,2),{mode:0o600,flag:'wx'});
 return path;
}
function load(root,path){
 const real=realpathSync(path);
 if(inside(root,real)||!lstatSync(real).isFile()||lstatSync(real).size>20*1024*1024)throw Error('Unsafe backup file');
 return verified(root,JSON.parse(readFileSync(real,'utf8')));
}
export function reviewRestore(root,path){
 root=rootOf(root);
 const files=load(root,path).map(f=>({path:f.path,before:sha(readFileSync(target(root,f.path))),after:sha(f.bytes),changed:!readFileSync(target(root,f.path)).equals(f.bytes)}));
 return {files,approval:sha(JSON.stringify(files))};
}
export function restoreContent(root,path,approval){
 root=rootOf(root);
 if(git(root,'status','--porcelain','--untracked-files=normal').length)throw Error('Clean working tree required');
 const review=reviewRestore(root,path);
 if(approval!==review.approval)throw Error('Review approval mismatch');
 const files=load(root,path);
 // Preserve current tracked content before any writes.
 const rollback=backupContent(root);
 const staged=[], applied=[];
 try{
  for(const f of files){
   const p=target(root,f.path);
   if(sha(readFileSync(p))!==review.files.find(x=>x.path===f.path).before)throw Error('Target changed');
   if(sha(f.bytes)===sha(readFileSync(p)))continue;
   const temp=p+'.restore-'+process.pid;
   writeFileSync(temp,f.bytes,{flag:'wx',mode:lstatSync(p).mode&0o777});
   staged.push({temp,p,original:readFileSync(p),mode:lstatSync(p).mode&0o777});
  }
  for(const f of staged){
   if(sha(readFileSync(target(root,relative(root,f.p))))!==sha(f.original))throw Error('Target changed during restoration');
   renameSync(f.temp,f.p);applied.push(f);
  }
 }catch(error){
  const failed=[];
  for(const f of applied.reverse()){
   try{
    const p=target(root,relative(root,f.p));
    const recovery=p+'.recovery-'+process.pid;
    writeFileSync(recovery,f.original,{flag:'wx',mode:f.mode});
    renameSync(recovery,p);
   }catch{failed.push(relative(root,f.p));}
  }
  throw Error('Restore failed: '+error.message+'; '+(failed.length?'manual recovery required for '+failed.join(', '):'applied changes rolled back')+'; pre-restore backup: '+rollback);
 }finally{for(const f of staged){try{unlinkSync(f.temp)}catch(e){if(e.code!=='ENOENT')throw e;}}}
 return {rollback,changed:staged.length};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [command,arg,approval]=process.argv.slice(2);
 try{
  if(command==='backup')console.log(backupContent(process.cwd(),arg||'HEAD'));
  else if(command==='review'&&arg)console.log(JSON.stringify(reviewRestore(process.cwd(),arg),null,2));
  else if(command==='restore'&&arg&&approval)console.log(JSON.stringify(restoreContent(process.cwd(),arg,approval)));
  else throw Error('Usage: backup [commit] | review <backup> | restore <backup> <approval>');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
