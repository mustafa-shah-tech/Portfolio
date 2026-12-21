import { canonicalHome } from '../src/data/canonical.mjs';

const properties = new Set([canonicalHome,'https://portfolio.musstafashah.workers.dev/']);
const pacific = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
const day = 86400000;
const isoDate = time => new Date(time).toISOString().slice(0,10);
const unavailable = status => ({state:'unavailable',...(status?{status}:{})});
const count = value => Number.isSafeInteger(value)&&value>=0;

export async function searchConsole(network,env,days,now){
  const {SEARCH_CONSOLE_PROPERTY:property,SEARCH_CONSOLE_CLIENT_ID:clientId,
    SEARCH_CONSOLE_CLIENT_SECRET:clientSecret,SEARCH_CONSOLE_REFRESH_TOKEN:refreshToken}=env;
  if(!properties.has(property)||!clientId||!clientSecret||!refreshToken)return {state:'unconfigured'};
  const tomorrow=Date.parse(pacific.format(now));
  const startDate=isoDate(tomorrow-2*days*day);
  const endDate=isoDate(tomorrow-day);
  const currentStart=isoDate(tomorrow-days*day);
  const options={method:'POST',redirect:'error',signal:AbortSignal.timeout(5000)};
  try{
    const auth=await network('https://oauth2.googleapis.com/token',{
      ...options,body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken,grant_type:'refresh_token'}),
    });
    if(!auth.ok){await auth.body?.cancel();return unavailable(auth.status);}
    const credentials=await auth.json();
    if(typeof credentials.access_token!=='string'||!credentials.access_token||credentials.token_type?.toLowerCase()!=='bearer')return unavailable();
    const response=await network('https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(property)+'/searchAnalytics/query',{
      ...options,headers:{Authorization:'Bearer '+credentials.access_token,'Content-Type':'application/json'},
      body:JSON.stringify({startDate,endDate,dimensions:['date'],type:'web',dataState:'final',rowLimit:days*2}),
    });
    if(!response.ok){await response.body?.cancel();return unavailable(response.status);}
    const data=await response.json();
    if(!data||typeof data!=='object'||Array.isArray(data)||data.error)return unavailable();
    const rows=data.rows??[];
    if(!Array.isArray(rows)||rows.length>days*2)return unavailable();
    const current=[],previous=[],seen=new Set();
    for(const row of rows){
      const date=row?.keys?.[0];
      if(!Array.isArray(row?.keys)||row.keys.length!==1||typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||
        date<startDate||date>endDate||isoDate(Date.parse(date))!==date||seen.has(date)||!count(row.clicks)||!count(row.impressions)||
        row.clicks>row.impressions||!Number.isFinite(row.ctr)||row.ctr<0||row.ctr>1||!Number.isFinite(row.position)||row.position<0)return unavailable();
      seen.add(date);
      (date>=currentStart?current:previous).push({date,clicks:row.clicks,impressions:row.impressions,ctr:row.ctr,position:row.position});
    }
    current.sort((left,right)=>left.date.localeCompare(right.date));
    previous.sort((left,right)=>left.date.localeCompare(right.date));
    return {state:rows.length?'available':'empty',source:'Google Search Console',timeZone:'America/Los_Angeles',
      startDate,endDate,currentStart,current,previous};
  }catch{return unavailable();}
}
