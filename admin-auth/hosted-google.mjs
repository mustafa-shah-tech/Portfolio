const authorizationEndpoint='https://accounts.google.com/o/oauth2/v2/auth';
const tokenEndpoint='https://oauth2.googleapis.com/token';
const keysEndpoint='https://www.googleapis.com/oauth2/v3/certs';
const tokenShape=/^[a-f0-9]{64}$/;
export const googleCookie='__Host-admin_google';
export const googleLifetime=300;

export function googleSettings(env,origin) {
  if(!env.ADMIN_GOOGLE_CLIENT_ID||!env.ADMIN_GOOGLE_CLIENT_SECRET||!/^[A-Za-z0-9_-]{1,128}$/.test(env.ADMIN_GOOGLE_OWNER_SUB||''))return null;
  return {clientId:env.ADMIN_GOOGLE_CLIENT_ID,secret:env.ADMIN_GOOGLE_CLIENT_SECRET,subject:env.ADMIN_GOOGLE_OWNER_SUB,redirect:origin+'/auth/google/callback'};
}

export async function startGoogle({settings,sql,random,digest,challenge,version,now}) {
  const state=random(),verifier=random(),nonce=random();
  await sql('DELETE FROM hosted_oauth_state WHERE expires<=?',now).run();
  await sql('INSERT INTO hosted_oauth_state VALUES(?,?,?,?,?)',await digest(state),verifier,nonce,version,now+googleLifetime).run();
  const url=new URL(authorizationEndpoint);
  url.search=new URLSearchParams({
    client_id:settings.clientId,redirect_uri:settings.redirect,response_type:'code',scope:'openid email',
    state,nonce,code_challenge:await challenge(verifier),code_challenge_method:'S256',prompt:'select_account',
  });
  return {state,location:url.href};
}

function decodeBase64Url(value) {
  if(!/^[A-Za-z0-9_-]+$/.test(value))throw Error('Invalid encoding');
  return Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
}

async function verifiedIdentity(network,idToken,settings,nonce,now) {
  if(typeof idToken!=='string'||idToken.length>16000)return false;
  const parts=idToken.split('.');
  if(parts.length!==3)return false;
  try {
    const decoder=new TextDecoder('utf-8',{fatal:true});
    const header=JSON.parse(decoder.decode(decodeBase64Url(parts[0])));
    if(header.alg!=='RS256'||typeof header.kid!=='string'||header.kid.length>128||'crit' in header)return false;
    const payload=JSON.parse(decoder.decode(decodeBase64Url(parts[1])));
    if(!['https://accounts.google.com','accounts.google.com'].includes(payload.iss)||payload.aud!==settings.clientId||
      (payload.azp!==undefined&&payload.azp!==settings.clientId)||payload.nonce!==nonce||payload.sub!==settings.subject||payload.email_verified!==true||
      !Number.isSafeInteger(payload.exp)||payload.exp<=now||!Number.isSafeInteger(payload.iat)||payload.iat<now-600||payload.iat>now+60)return false;
    const keys=await network(keysEndpoint,{redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!keys.ok)return false;
    const jwks=await keys.json();
    const eligible=Array.isArray(jwks.keys)?jwks.keys.filter(key=>key.kid===header.kid&&key.kty==='RSA'&&key.alg==='RS256'&&key.use==='sig'):[];
    if(eligible.length!==1)return false;
    const algorithm={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
    const key=await crypto.subtle.importKey('jwk',eligible[0],algorithm,false,['verify']);
    return await crypto.subtle.verify(algorithm,key,decodeBase64Url(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1]));
  }catch{return false;}
}

export async function completeGoogle({settings,sql,digest,network,params,browserState,now}) {
  const state=params.get('state')||'',code=params.get('code')||'';
  if(!tokenShape.test(state)||state!==browserState||!code||code.length>2048||params.has('error')||params.getAll('state').length!==1||params.getAll('code').length!==1)return {status:400};
  const flow=await sql('DELETE FROM hosted_oauth_state WHERE digest=? AND expires>? RETURNING verifier,nonce,version',await digest(state),now).first();
  if(!flow)return {status:400};
  try {
    const response=await network(tokenEndpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),body:new URLSearchParams({
      client_id:settings.clientId,client_secret:settings.secret,code,code_verifier:flow.verifier,redirect_uri:settings.redirect,grant_type:'authorization_code',
    })});
    if(!response.ok)return {status:401,attempted:true};
    const credentials=await response.json();
    if(!await verifiedIdentity(network,credentials.id_token,settings,flow.nonce,now))return {status:403,attempted:true};
    return {status:303,version:flow.version,attempted:true};
  }catch{return {status:503,attempted:true};}
}
