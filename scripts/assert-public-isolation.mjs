import { readdir,readFile,lstat } from 'node:fs/promises';
import { join,resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const forbiddenName=/(?:^|\/)(?:admin-auth|admin-preview|\.wrangler|\.dev\.vars(?:\..*)?|\.env(?:\..*)?|cv-draft\.json|media_drafts|[^/]+\.(?:sqlite3?|db)(?:-wal|-shm)?)(?:\/|$)/i;
const forbiddenContent=['PORTFOLIO_PRIVATE_DRAFT_SENTINEL_87','portfolio-admin-csrf:v1:','ADMIN_PASSWORD_HASH','ADMIN_GOOGLE_SUB','GOOGLE_CLIENT_SECRET','CREATE TABLE media_drafts','CREATE TABLE seo_drafts','CREATE TABLE owner_account','CREATE TABLE recovery_challenges'];
export async function assertPublicIsolation(root){
 let count=0;
 async function walk(dir,relative=''){
  for(const name of await readdir(dir)){
   const path=join(dir,name),rel=relative+name;
   if(forbiddenName.test(rel))throw Error('Private artifact in public build: '+rel);
   const stat=await lstat(path);
   if(stat.isSymbolicLink())throw Error('Symlink in public build: '+rel);
   if(stat.isDirectory()){await walk(path,rel+'/');continue;}
   if(!stat.isFile())throw Error('Unexpected public artifact: '+rel);
   const bytes=await readFile(path);
   if(forbiddenContent.some(marker=>bytes.includes(marker)))throw Error('Private marker in public build: '+rel);
   count++;
  }
 }
 await walk(root);
 if(!count)throw Error('Empty public build');
 return count;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 console.log('Public isolation passed:',await assertPublicIsolation(process.argv[2]||'dist'),'files');
}
