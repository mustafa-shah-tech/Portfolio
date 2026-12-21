import { canonicalHome } from '../src/data/canonical.mjs';

const sites=[
  {name:'GitHub Pages',url:canonicalHome},
  {name:'Cloudflare portfolio',url:'https://portfolio.musstafashah.workers.dev/'},
];
const workers=['portfolio','portfolio-admin'];
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const timestamp=value=>typeof value==='string'&&Number.isFinite(Date.parse(value));

async function checkHealth(network,site,checkedAt){
  try{
    const response=await network(site.url,{redirect:'error',signal:AbortSignal.timeout(4500)});
    const reader=response.body?.getReader();
    const bound=response.ok?8000:512;
    let html='';
    if(reader){
      const decoder=new TextDecoder();
      try{
        while(html.length<bound){
          const {value,done}=await reader.read();
          if(done)break;
          html+=decoder.decode(value.subarray(0,bound-html.length),{stream:true});
        }
      }finally{await reader.cancel().catch(()=>{});}
    }
    if(response.status===404&&/(?:error code:|error\s+)\s*1042\b/i.test(html)){
      return {...site,checkedAt,state:'unavailable',status:null,reason:'worker-routing',canonicalVerified:false,release:null};
    }
    const canonical=html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/)?.[1];
    return {...site,checkedAt,state:response.ok?'available':'failed',status:response.status,
      canonicalVerified:canonical===canonicalHome,release:html.match(/<meta name="portfolio-content-release" content="([a-f0-9]{64})"/)?.[1]??null};
  }catch{return {...site,checkedAt,state:'unavailable',status:null,canonicalVerified:false,release:null};}
}

export const publicSiteHealth=(network,checkedAt)=>Promise.all(sites.map(site=>checkHealth(network,site,checkedAt)));

async function externalHealth(network,checkedAt){
  try{
    const res=await network(new URL('portfolio-health.json',canonicalHome).href,{redirect:'error',signal:AbortSignal.timeout(3500)});
    if(!res.ok||!res.headers.get('content-type')?.includes('application/json')){
      await res.body?.cancel();
      return null;
    }
    const data=await res.json();
    const age=Date.parse(checkedAt)-Date.parse(data.checkedAt);
    if(!timestamp(data.checkedAt)||age<0||age>48*3600000||!Array.isArray(data.health)||data.health.length!==sites.length)return null;
    const report=new Map();
    for(const item of data.health){
      if(!sites.some(site=>site.url===item?.url)||report.has(item.url)||typeof item.canonicalVerified!=='boolean'||
        (item.status!==null&&(!Number.isInteger(item.status)||item.status<100||item.status>599)))return null;
      report.set(item.url,{source:'GitHub Actions',checkedAt:data.checkedAt,status:item.status,canonicalVerified:item.canonicalVerified});
    }
    return report;
  }catch{return null;}
}

async function cloudflareDeployment(network,name,account,token){
  const fallback={name,state:'unavailable'};
  try{
    const response=await network('https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/scripts/'+name+'/deployments',{
      headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(4500),
    });
    if(!response.ok)return {...fallback,status:response.status};
    const data=await response.json();
    const record=data.result?.deployments?.[0];
    if(!data.success||!record||!uuid.test(record.id)||!timestamp(record.created_on)||!Array.isArray(record.versions)||
      !record.versions.length||record.versions.length>2)return fallback;
    const versions=record.versions.map(({version_id,percentage})=>({id:version_id,traffic:percentage}));
    if(versions.some(version=>!uuid.test(version.id)||!Number.isFinite(version.traffic)||version.traffic<0||version.traffic>100)||
      versions.reduce((sum,version)=>sum+version.traffic,0)!==100)return fallback;
    const tag=record.annotations?.['workers/tag'];
    return {name,state:'available',deployedAt:record.created_on,id:record.id,
      commitTag:typeof tag==='string'&&/^git-[a-f0-9]{7,40}$/.test(tag)?tag:null,versions};
  }catch{return fallback;}
}

export function createLiveMonitor(network){
  let last=null,expires=0,inFlight;
  const previousSuccess=new Map();
  return async function liveMonitor(env,time=Date.now(),refresh=false){
    const account=env.CLOUDFLARE_MONITOR_ACCOUNT;
    const token=env.CLOUDFLARE_MONITOR_TOKEN;
    const configured=typeof token==='string'&&token.length>0&&/^[a-f0-9]{32}$/.test(account||'');
    const key=configured?account:'unconfigured';
    if(inFlight?.key===key)return inFlight.promise;
    if(!refresh&&last?.key===key&&time<expires)return last.data;
    const checkedAt=new Date(time).toISOString();
    const pending={key,promise:Promise.all([
      publicSiteHealth(network,checkedAt),
      configured?Promise.all(workers.map(name=>cloudflareDeployment(network,name,account,token))):
        Promise.resolve(workers.map(name=>({name,state:'unconfigured'}))),
    ]).then(async ([health,deployments])=>{
      const external=health.some(site=>site.state==='unavailable')?await externalHealth(network,checkedAt):null;
      for(const site of health){
        if(site.state==='available'&&site.canonicalVerified)previousSuccess.set(site.url,checkedAt);
        site.lastSuccessfulCheck=previousSuccess.get(site.url)??null;
        if(site.state==='unavailable'&&external?.has(site.url))site.external=external.get(site.url);
      }
      const data={checkedAt,health,deployments};
      last={key,data};expires=time+60000;
      return data;
    }).finally(()=>{if(inFlight===pending)inFlight=null;})};
    inFlight=pending;
    return pending.promise;
  };
}

export const monitorScript=String.raw`
(() => {
  const q=id=>document.getElementById('monitor-'+id);
  const row=(name,value)=>{
    const p=document.createElement('p');
    const b=document.createElement('strong');
    b.textContent=name;
    p.append(b,' · '+value);
    return p;
  };
  const when=value=>value?new Date(value).toLocaleString():'Unavailable';
  async function refresh(){
    q('refresh').disabled=true;q('status').textContent='Checking deployment sources…';
    try{
      const response=await fetch('/api/live-monitor');
      if(!response.ok)throw Error('Unavailable');
      const data=await response.json();
      const health=data.health.map(site=>row(site.name,[
        site.status?'HTTP '+site.status:site.reason==='worker-routing'?'Direct Worker probe unavailable':site.state,site.canonicalVerified?'Canonical verified':'Canonical unverified',
        site.release?'Release '+site.release.slice(0,12):'Release marker unavailable',
        'Last successful check '+when(site.lastSuccessfulCheck),
        ...(site.external?[site.external.source+' '+(site.external.status?'HTTP '+site.external.status:'unavailable')+' at '+when(site.external.checkedAt)]:[]),
      ].join(' · ')));
      q('sites').replaceChildren(...health);
      const deployments=data.deployments.map(worker=>row(worker.name,worker.state==='available'?
        [when(worker.deployedAt),...worker.versions.map(version=>version.id+' at '+version.traffic+'%'),worker.commitTag||'Commit tag unavailable'].join(' · '):
        worker.state==='unconfigured'?'Requires a read-only Cloudflare token':'Unavailable'+(worker.status?' (HTTP '+worker.status+')':'')));
      q('workers').replaceChildren(...deployments);
      q('status').textContent='Checked '+when(data.checkedAt)+'. Results are cached for up to one minute.';
    }catch{q('status').textContent='Live deployment checks are unavailable.';}
    finally{q('refresh').disabled=false;}
  }
  q('refresh').addEventListener('click',refresh);
  refresh();
})();
`;
