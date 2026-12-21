import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,rm,symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertPublicIsolation } from '../scripts/assert-public-isolation.mjs';
test('public isolation rejects private paths, draft markers and symlinks',async()=>{
 const root=await mkdtemp(join(tmpdir(),'portfolio-isolation-'));
 try{
  await writeFile(join(root,'index.html'),'Public content');
  assert.equal(await assertPublicIsolation(root),1);
  for(const name of ['.dev.vars','draft.sqlite','cv-draft.json','admin-preview']){
   await writeFile(join(root,name),'private');
   await assert.rejects(()=>assertPublicIsolation(root),/Private artifact/);
   await rm(join(root,name));
  }
  await writeFile(join(root,'index.html'),'PORTFOLIO_PRIVATE_DRAFT_SENTINEL_87');
  await assert.rejects(()=>assertPublicIsolation(root),/Private marker/);
  await writeFile(join(root,'index.html'),'Public content');
  if(process.platform==='win32'){
   const target=join(root,'assets');
   await mkdir(target);
   await symlink(target,join(root,'copy-assets'),'junction');
  }else await symlink(join(root,'index.html'),join(root,'copy.html'));
  await assert.rejects(()=>assertPublicIsolation(root),/Symlink/);
 }finally{await rm(root,{recursive:true,force:true});}
});
