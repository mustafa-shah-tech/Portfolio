import test from 'node:test';
import assert from 'node:assert/strict';
import { projects,repositoryTypes,githubOwnerUrl } from '../src/data/projects.ts';
import { resume } from '../src/data/profile.ts';
import { skillGroups } from '../src/data/skills.ts';
import { describeRepository } from '../src/lib/project-inventory.mjs';
import { loadPublicRepositories,GITHUB_OWNER } from '../src/lib/github-repositories.mjs';

const repo=(name,extra={})=>({name,description:null,fork:false,archived:false,...extra});
test('curated repository names and route slugs are unique and valid',()=>{
 for(const field of ['repo','slug']){
  const keys=projects.map(p=>p[field].toLowerCase());
  assert.equal(new Set(keys).size,keys.length);
  assert.ok(keys.every(x=>/^[a-z0-9._-]+$/.test(x)));
 }
 assert.ok(projects.every(p=>typeof p.sourceAvailable==='boolean'));
});
test('verified inventory snapshot matches curated source availability without publishing other private names',()=>{
 // Verified against the owner repository inventory on 2026-12-19.
 const publicNames=['khaata','Pixel-Inspector-Pro','LOVCUS','alfaisal-perfumes','devtoolbox','LanDrop','student-finance-and-scholarship','BazUp-Media','chess-mini','Portfolio','madrasa-madinatul-ilm'];
 const privateNames=['LabTech-Pro','savemedia'];
 for(const name of publicNames)assert.equal(projects.find(p=>p.repo===name)?.sourceAvailable,true,name);
 for(const name of privateNames)assert.equal(projects.find(p=>p.repo===name)?.sourceAvailable,false,name);
 assert.equal(projects.length,publicNames.length+privateNames.length,'Reconcile newly curated projects with actual repository visibility');
});
test('release aliases match declared public release repositories, not private source names',()=>{
 const lab=projects.find(p=>p.slug==='labtech-pro');
 assert.equal(lab.releaseUrl,githubOwnerUrl+'labtech-pro-releases/releases');
 assert.equal(describeRepository(repo('LABTECH-PRO-RELEASES'),projects,repositoryTypes).project,lab);
 assert.equal(describeRepository(repo('labtech-pro-releases'),projects,repositoryTypes).type,'Release repository');
 assert.equal(describeRepository(repo('LabTech-Pro'),projects,repositoryTypes).project,undefined);
 const inspector=projects.find(p=>p.repo==='Pixel-Inspector-Pro');
 assert.equal(inspector.releaseUrl,githubOwnerUrl+'Pixel-Inspector-Pro/releases');
 assert.equal(describeRepository(repo('pixel-inspector-pro'),projects,repositoryTypes).project,inspector);
});
test('directory keeps repository descriptions and classification priority',()=>{
 const p=projects.find(p=>p.repo==='khaata');
 assert.equal(describeRepository(repo('KHAATA'),projects,repositoryTypes).project,p);
 assert.equal(describeRepository(repo('khaata'),projects,repositoryTypes).summary,p.description);
 assert.equal(describeRepository(repo('khaata',{description:'GitHub description'}),projects,repositoryTypes).summary,'GitHub description');
 assert.equal(describeRepository(repo('khaata',{fork:true}),projects,repositoryTypes).type,'Fork');
 assert.equal(describeRepository(repo('khaata',{fork:true,archived:true}),projects,repositoryTypes).type,'Archived');
 assert.equal(describeRepository(repo('mustafa-shah-tech'),projects,repositoryTypes).type,'Other public repository');
 assert.equal(describeRepository(repo('constructor'),projects,repositoryTypes).type,'Other public repository');
});
test('public inventory fetch and curated mapping preserve privacy and deduplicate IDs',async()=>{
 const raw=(id,name,privateFlag=false)=>({id,name,private:privateFlag,visibility:privateFlag?'private':'public',owner:{login:GITHUB_OWNER}});
 const result=await loadPublicRepositories({fetchImpl:async()=>Response.json([raw(1,'khaata'),raw(1,'khaata'),raw(2,'LabTech-Pro',true),raw(3,'labtech-pro-releases'),raw(4,'unclassified')])});
 assert.equal(result.status,'available');
 const rows=result.repositories.map(r=>describeRepository(r,projects,repositoryTypes));
 assert.equal(rows.length,3);
 assert.ok(!rows.some(r=>r.name==='LabTech-Pro'));
 assert.equal(rows.find(r=>r.name==='labtech-pro-releases').project.slug,'labtech-pro');
 assert.equal(rows.find(r=>r.name==='unclassified').project,undefined);
});
test('portfolio case study reflects actual private draft administration',()=>{
 const p=projects.find(p=>p.slug==='portfolio');
 assert.match(p.limitations,/authenticated administration interface/);
 assert.match(p.limitations,/owner acceptance is pending/);
 assert.doesNotMatch(p.limitations,/not yet implemented/);
});

test('all CV and skill project references resolve to the remaining case studies',()=>{
 const slugs=new Set(projects.map(p=>p.slug));
 for(const slug of [...resume.projectSlugs,...resume.extendedProjectSlugs,...skillGroups.flatMap(g=>g.entries.flatMap(e=>e.projects))])assert.ok(slugs.has(slug),slug);
 assert.deepEqual(Object.keys(repositoryTypes),['labtech-pro-releases']);
});
