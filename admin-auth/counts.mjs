import { projects } from '../src/data/projects.ts';
import { certificates } from '../src/data/certificates.ts';
import { skillGroups } from '../src/data/skills.ts';
import { education } from '../src/data/profile.ts';
export function contentCounts(articleCount) {
 return {projects:projects.length,featuredProjects:projects.filter(p=>p.featured).length,articles:Number.isSafeInteger(articleCount)&&articleCount>=0?articleCount:null,certificates:certificates.length,skills:skillGroups.reduce((n,g)=>n+g.entries.length,0),education:education.length};
}
