import { analytics } from './analytics.mjs';
import { searchConsole } from './search-console.mjs';

export const reportDays=[7,14,30];
const identifier=/^[a-f0-9]{32}$/;
const nonnegative=value=>Number.isSafeInteger(value)&&value>=0;
const isoDay=date=>date.toISOString().slice(0,10);
const DAY=86400000;
const query='query PortfolioTraffic($account:String!,$site:String!,$from:Time!,$to:Time!){viewer{accounts(filter:{accountTag:$account}){rumPageloadEventsAdaptiveGroups(filter:{siteTag:$site,datetime_geq:$from,datetime_lt:$to},limit:60,orderBy:[date_ASC]){count sum{visits} dimensions{date}}}}}';

async function languageDistribution(network){
  try{
    const response=await network('https://api.github.com/repos/mustafa-shah-tech/Portfolio/languages',{
      redirect:'error',signal:AbortSignal.timeout(4500),headers:{Accept:'application/vnd.github+json','User-Agent':'Portfolio-admin'},
    });
    if(!response.ok)return {state:'unavailable'};
    const data=await response.json();
    if(!data||typeof data!=='object'||Array.isArray(data))return {state:'unavailable'};
    const items=Object.entries(data);
    if(items.length>100||items.some(([name,count])=>!name||name.length>60||!nonnegative(count)))return {state:'unavailable'};
    return {state:items.length?'available':'empty',items:items.sort((a,b)=>b[1]-a[1]).map(([language,bytes])=>({language,bytes}))};
  }catch{return {state:'unavailable'};}
}

async function traffic(network,env,days,date){
  const account=env.CLOUDFLARE_ANALYTICS_ACCOUNT,site=env.CLOUDFLARE_ANALYTICS_SITE,token=env.CLOUDFLARE_ANALYTICS_TOKEN;
  if(!identifier.test(account||'')||!identifier.test(site||'')||typeof token!=='string'||!token)return {state:'unconfigured'};
  const fullDay=Date.parse(isoDay(date));
  const start=fullDay-days*DAY;
  const prior=start-days*DAY;
  const from=new Date(prior).toISOString(),to=new Date(fullDay).toISOString();
  try{
    const response=await network('https://api.cloudflare.com/client/v4/graphql',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
      body:JSON.stringify({query,variables:{account,site,from,to}}),
    });
    if(!response.ok)return {state:'unavailable',status:response.status};
    const data=await response.json();
    const groups=data.data?.viewer?.accounts?.[0]?.rumPageloadEventsAdaptiveGroups;
    if(data.errors?.length||!Array.isArray(groups)||groups.length>days*2)return {state:'unavailable'};
    const observed=new Set();
    const periods={current:[],previous:[]};
    for(const group of groups){
      const day=group.dimensions?.date,ts=Date.parse(day);
      if(typeof day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(day)||!Number.isFinite(ts)||isoDay(new Date(ts))!==day||
        ts<prior||ts>=fullDay||observed.has(day)||!nonnegative(group.count)||!nonnegative(group.sum?.visits))return {state:'unavailable'};
      observed.add(day);
      periods[ts>=start?'current':'previous'].push({date:day,pageViews:group.count,visits:group.sum.visits});
    }
    return {state:groups.length?'available':'empty',source:'Cloudflare Web Analytics',
      from:isoDay(new Date(start)),until:isoDay(new Date(fullDay-DAY)),
      previousFrom:isoDay(new Date(prior)),previousUntil:isoDay(new Date(start-DAY)),...periods};
  }catch{return {state:'unavailable'};}
}

export function createReports(network){
  const cached=new Map();
  return async function reports(env,days,now=new Date(),refresh=false){
    if(!reportDays.includes(days))return null;
    const key=[days,env.CLOUDFLARE_ANALYTICS_ACCOUNT,env.CLOUDFLARE_ANALYTICS_SITE,Boolean(env.CLOUDFLARE_ANALYTICS_TOKEN),
      env.SEARCH_CONSOLE_PROPERTY,Boolean(env.SEARCH_CONSOLE_REFRESH_TOKEN)].join(':');
    const current=cached.get(key);
    if(current&&(!current.done||(!refresh&&now.getTime()<current.expires)))return current.result;
    if(cached.size>=6)cached.clear();
    const entry={expires:now.getTime()+60000,done:false,result:null};
    entry.result=Promise.all([analytics(network,now.toISOString()),languageDistribution(network),traffic(network,env,days,now),searchConsole(network,env,days,now)])
      .then(([data,languages,website,search])=>({days,checkedAt:now.toISOString(),repository:data.repository,languages,website,search}))
      .finally(()=>{entry.done=true;});
    cached.set(key,entry);
    return entry.result;
  };
}
