const origin = 'http://127.0.0.1:8787';
const redirect = origin + '/auth/callback';
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), x => x.toString(16).padStart(2,'0')).join('');
const hash = async x => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)));
const digest = async x => Array.from(await hash(x), n => n.toString(16).padStart(2,'0')).join('');
const challenge = async x => btoa(String.fromCharCode(...await hash(x))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const token = /^[a-f0-9]{64}$/;
function cookie(req,name) {
  const values = (req.headers.get('Cookie') || '').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
  return values.length===1 ? values[0].slice(name.length+1) : '';
}
function response(status,body='',headers={}) {
  return new Response(body,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'Content-Type':'text/plain; charset=utf-8',...headers}});
}
// Loopback HTTP only; never deploy this configuration. Secure cookies are supported on loopback by modern browsers, but HTTP 127.0.0.1 support varies.
const setCookie = (name,value,age) => name+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age;
export function createWorker(network=fetch) {
return {async fetch(req,env) {
  const url=new URL(req.url);
  if(url.origin!==origin) return response(403,'Local access only');
  if(!env.DB || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.ADMIN_GOOGLE_SUB) return response(503,'Authentication not configured');
  const now=Math.floor(Date.now()/1000);
  const sql=(q,...args)=>env.DB.prepare(q).bind(...args);
  try {
    if(url.pathname==='/auth/login' && req.method==='GET') {
      const state=random(), verifier=random();
      await sql('DELETE FROM oauth_state WHERE expires <= ?',now).run();
      await sql('INSERT INTO oauth_state VALUES (?, ?, ?)',await digest(state),verifier,now+300).run();
      const target=new URL('https://accounts.google.com/o/oauth2/v2/auth');
      target.search=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:redirect,response_type:'code',scope:'openid email',state,code_challenge:await challenge(verifier),code_challenge_method:'S256',prompt:'select_account'}).toString();
      return response(302,'',{'Location':target.href,'Set-Cookie':setCookie('oauth_state',state,300)});
    }
    if(url.pathname==='/auth/callback' && req.method==='GET') {
      const state=url.searchParams.get('state')||'', code=url.searchParams.get('code');
      if(!token.test(state)||state!==cookie(req,'oauth_state')||!code||url.searchParams.has('error')||url.searchParams.getAll('state').length!==1||url.searchParams.getAll('code').length!==1) return response(400,'Invalid OAuth callback');
      const row=await sql('DELETE FROM oauth_state WHERE digest = ? AND expires > ? RETURNING verifier',await digest(state),now).first();
      if(!row) return response(400,'Invalid or expired state');
      const exchange=await network('https://oauth2.googleapis.com/token',{method:'POST',redirect:'error',body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,code,code_verifier:row.verifier,redirect_uri:redirect,grant_type:'authorization_code'})});
      if(!exchange.ok) return response(401,'Authentication failed');
      const credentials=await exchange.json();
      if(typeof credentials.access_token!=='string'||!credentials.access_token) return response(401,'Authentication failed');
      const profile=await network('https://openidconnect.googleapis.com/v1/userinfo',{redirect:'error',headers:{Authorization:'Bearer '+credentials.access_token}});
      if(!profile.ok) return response(401,'Authentication failed');
      const user=await profile.json();
      if(user.sub!==env.ADMIN_GOOGLE_SUB||user.email_verified!==true) return response(403,'Access denied');
      const session=random();
      await sql('DELETE FROM sessions WHERE expires <= ?',now).run();
      const old=cookie(req,'admin_session');
      if(token.test(old)) await sql('DELETE FROM sessions WHERE digest = ?',await digest(old)).run();
      await sql('INSERT INTO sessions VALUES (?, ?, ?)',await digest(session),user.sub,now+3600).run();
      const res=response(303,'',{Location:'/auth/session'});
      res.headers.append('Set-Cookie',setCookie('oauth_state','',0));
      res.headers.append('Set-Cookie',setCookie('admin_session',session,3600));
      return res;
    }
    if(url.pathname==='/auth/session' && req.method==='GET') {
      const session=cookie(req,'admin_session');
      if(!token.test(session)) return response(401,'Unauthorized');
      const row=await sql('SELECT subject FROM sessions WHERE digest = ? AND expires > ?',await digest(session),now).first();
      return row?.subject===env.ADMIN_GOOGLE_SUB ? response(200,'Authenticated admin') : response(401,'Unauthorized');
    }
    if(url.pathname==='/auth/logout' && req.method==='POST') {
      if(req.headers.get('Origin')!==origin) return response(403,'Invalid origin');
      const session=cookie(req,'admin_session');
      if(token.test(session)) await sql('DELETE FROM sessions WHERE digest = ?',await digest(session)).run();
      return response(200,'Signed out',{'Set-Cookie':setCookie('admin_session','',0)});
    }
    return response(404,'Not found');
  } catch {return response(503,'Authentication unavailable');}
}};
}
export default createWorker();
