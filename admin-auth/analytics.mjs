const endpoint='https://api.github.com/repos/mustafa-shah-tech/Portfolio';
export async function analytics(network=fetch,now=new Date().toISOString()){
 const unavailable={state:'unavailable',source:endpoint};
 let repository=unavailable;
 try{
  const response=await network(endpoint,{redirect:'error',headers:{Accept:'application/vnd.github+json','User-Agent':'Portfolio-local-admin'},signal:AbortSignal.timeout(5000)});
  if(response.ok){
   const data=await response.json();
   if(data.full_name==='mustafa-shah-tech/Portfolio'&&['stargazers_count','forks_count','subscribers_count'].every(k=>Number.isSafeInteger(data[k])&&data[k]>=0)){
    repository={state:'available',source:endpoint,stars:data.stargazers_count,forks:data.forks_count,watchers:data.subscribers_count,retrievedAt:now};
   }
  }
 }catch{}
 return {repository,websiteTraffic:{state:'unavailable',reason:'No connected traffic report'},searchPerformance:{state:'unavailable',reason:'No connected webmaster report'},privacy:{collection:'No new visitor tracking or cookies',consent:'Not collected by this dashboard; review before enabling any visitor analytics'},checkedAt:now};
}
