// Only match explicitly public source or an explicitly declared public release repository.
/** @template {{name:string,description:string|null,fork:boolean,archived:boolean}} T
 * @param {T} repository
 * @param {readonly import('../data/projects').Project[]} projects
 * @param {Readonly<Record<string,string>>} repositoryTypes */
export function describeRepository(repository,projects,repositoryTypes){
 const key=repository.name.toLowerCase();
 const project=projects.find(p=>{
  if(p.sourceAvailable&&p.repo.toLowerCase()===key)return true;
  if(!p.releaseUrl)return false;
  try{
   const url=new URL(p.releaseUrl);
   return url.origin==='https://github.com'&&url.pathname.toLowerCase()=== '/mustafa-shah-tech/'+key+'/releases';
  }catch{return false}
 });
 const label=Object.hasOwn(repositoryTypes,key)?repositoryTypes[key]:undefined;
 return {...repository,project,kind:repository.fork?'Fork':label??project?.category,type:repository.archived?'Archived':repository.fork?'Fork':label??(project?'Case study':'Other public repository'),summary:repository.description||project?.description||null};
}
