import { readdir,readFile,writeFile } from 'node:fs/promises';
const dir=new URL('../src/content/blog/',import.meta.url);
const sources=Object.create(null);
for(const entry of await readdir(dir,{withFileTypes:true})){
 if(entry.isFile()&&/^[a-z0-9-]+\.md$/.test(entry.name)){
  const source=await readFile(new URL(entry.name,dir),'utf8');
  sources[entry.name.slice(0,-3)]=source.replaceAll('\r\n','\n');
 }
}
await writeFile(new URL('./blog-source.mjs',import.meta.url),'export default '+JSON.stringify(sources,null,2)+';\n');
