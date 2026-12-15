import { readdir, writeFile } from 'node:fs/promises';
import { contentCounts } from './counts.mjs';
const root=new URL('../src/content/blog/',import.meta.url);
const entries=await readdir(root,{withFileTypes:true});
const articles=entries.filter(e=>e.isFile()&&e.name.endsWith('.md')).length;
await writeFile(new URL('./article-count.mjs',import.meta.url),'export default '+articles+';\n');
console.log(JSON.stringify(contentCounts(articles)));
