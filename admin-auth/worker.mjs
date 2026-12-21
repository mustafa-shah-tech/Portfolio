import { responsiveHtml } from './responsive.mjs';
import { appearancePage, wrapAdminPage, shellScript } from './shell.mjs';
import { adminSearch } from './admin-search.mjs';
import { auditAction, recordAudit, auditRows, allowMutation } from './audit.mjs';
import { auditPage, auditScript } from './audit-page.mjs';
import { deploymentStatus, deploymentsPage } from './deployments.mjs';
import { createLiveMonitor, monitorScript } from './live-monitor.mjs';
import { reviewPublish, commitPublish, readSource, publishPage, publishScript } from './publish.mjs';
import { analytics } from './analytics.mjs';
import { createReports } from './reporting.mjs';
import { reportingPage, reportingScript } from './reporting-page.mjs';
import { originalSeo, validateSeo, seoPreview, seoScript } from './seo.mjs';
import { checkSeoPage, readSeoWorkspace, seoPages, seoWorkspacePath, writeSeoWorkspace } from './seo-workspace.mjs';
import { seoWorkspacePage, seoWorkspaceScript } from './seo-workspace-page.mjs';
import { validateMedia, mediaScript, MAX_MEDIA_COUNT } from './media.mjs';
import { manageMedia, mediaLibrary, mediaManagePath } from './media-library.mjs';
import { mediaLibraryPage, mediaLibraryScript } from './media-library-page.mjs';
import { originalCv, validateCvWorkspace, cvPreview, cvPrintPage, cvPrintScript, cvScript } from './cv.mjs';
import { originalContact, validateContact, restoreContactDraft, contactPreview, contactScript } from './contact.mjs';
import { approvedCertificates, originalCertificates, validateCertificates, certificatesPreview, certificatesScript } from './certificates.mjs';
import { originalHistory, validateHistory, historyPreview, historyScript } from './history.mjs';
import { projectRefs, originalSkills, validateSkills, skillsPreview, skillsScript } from './skills.mjs';
import { identity, originalProfile, validateProfile, profilePreview, profileScript } from './profile.mjs';
import { blogSlugs, originalBlog, validateMarkdown, blogPreview, blogScript } from './blog.mjs';
import { articleRevisions, articleWorkspacePath, listArticles, readArticle, writeArticle } from './article-workspace.mjs';
import { articleWorkspacePage, articleWorkspaceScript } from './article-workspace-page.mjs';
import { catalog, findProject, validateDraft, readBody, editorScript } from './projects.mjs';
import { listWorkspaceProjects, projectWorkspacePath, readWorkspaceProject, updateWorkspaceProject } from './project-workspace.mjs';
import { workspaceProjectsPage, projectWorkspaceScript } from './project-workspace-page.mjs';
import { createOverview, overviewCounts } from './overview.mjs';
import { dashboardActivity, dashboardPage, dashboardScript } from './dashboard.mjs';
import { professionalPage, professionalScript } from './professional-editor.mjs';
import { ownerId, legacyOwner, readOwner, normalizedUsername, matchesPassword, needsPasswordUpgrade, allowAccountAttempt, listOwnerSessions, updateOwner, accountPage, accountScript } from './account.mjs';
import { recoveryActions, recoveryAvailable, requestRecoveryEmail, sendPasswordReset, redeemRecovery, recoveryPage, recoveryScript, notifyCredentialChange } from './recovery.mjs';
import { googleSettings, googleCookie, googleLifetime, startGoogle, completeGoogle } from './hosted-google.mjs';
import { reviewHostedPublish, submitHostedPublish, hostedPublicationStatus } from './hosted-publish.mjs';
import { contentHistory, contentReview, contentStatus, contentSubmit, verifyContentPublication } from './content-publications.mjs';
import { contentPublishingScript } from './content-publishing-page.mjs';
const localOrigin = 'http://127.0.0.1:8787';
const hostedOrigin = 'https://portfolio-admin.musstafashah.workers.dev';
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), x => x.toString(16).padStart(2,'0')).join('');
const hash = async x => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)));
const digest = async x => Array.from(await hash(x), n => n.toString(16).padStart(2,'0')).join('');
const challenge = async x => btoa(String.fromCharCode(...await hash(x))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const token = /^[a-f0-9]{64}$/;
const csrf = session => digest('portfolio-admin-csrf:v1:'+session);
const loginLifetime = 300;
const loginCookie = '__Host-admin_login';
const formDigest = (kind, browser, challenge) => digest(`portfolio-admin-${kind}:v1:${browser}:${challenge}`);
const loginHeaders = {
  'Content-Type':'text/html; charset=utf-8',
  'Referrer-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'Strict-Transport-Security':'max-age=31536000',
};
function loginPage(challenge, message, {legacy,recovery,google}) {
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Portfolio Admin</title>
<style>
body{margin:0;padding:var(--admin-space)}
main{max-width:27rem;margin:clamp(1rem,11vh,7rem) auto}
main h1{margin:.25rem 0 1.5rem}
form{display:grid;gap:1rem}
label,input,button{display:block;width:100%}
label{font-size:.9rem}
input{margin-top:.4rem}
form button{margin-top:.6rem}
.signin-mark{display:grid;width:2.55rem;height:2.55rem;place-items:center;border-radius:var(--admin-radius);background:var(--admin-primary);color:var(--admin-primary-text);font-family:var(--admin-mono);font-weight:750;margin-bottom:1rem}
</style>
<main class="admin-card">
  <span class="signin-mark" aria-hidden="true">MS</span>
  <h1>Portfolio Admin</h1>
  ${message?`<p role="alert">${message}</p>`:''}
  <form method="post" action="/auth/login"><input type="hidden" name="login_token" value="${challenge}">
    <label>Username<input type="text" name="username"${legacy?' value="admin"':''} autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required maxlength="80"></label>
    <label>Password<input type="password" name="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required maxlength="256"></label>
    <button type="submit">Sign in</button>
  </form>
  ${google?'<p><a href="/auth/google">Sign in with Google</a></p>':''}
  ${recovery?'<p><a href="/auth/recovery/forgot">Forgot your password?</a></p>':''}
</main>
</html>`;
}
const accountFields={initialize:[],username:['username'],password:['password','confirmation'],revoke:['sessionId'],'signout-all':[],'recovery-email':['email']};
function cookie(req,name) {
  const values = (req.headers.get('Cookie') || '').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
  return values.length===1 ? values[0].slice(name.length+1) : '';
}
function renderResponse(status,body='',headers={}) {
  if(typeof body==='string'&&headers['Content-Type']?.startsWith('text/html'))body=responsiveHtml(body);
  return new Response(body,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'Content-Type':'text/plain; charset=utf-8',...headers}});
}
export function createWorker(network=fetch) {
const liveMonitor=createLiveMonitor(network);
const overview=createOverview(network);
const reports=createReports(network);
return {async fetch(req,env,ctx) {
  const url=new URL(req.url);
  const hosted=env.ADMIN_MODE==='password';
  const publishCredential=(!hosted||env.ADMIN_PUBLISHING==='enabled')&&env.GITHUB_PUBLISH_TOKEN;
  const origin=hosted?hostedOrigin:localOrigin;
  const shellOptions={hosted,audit:env.ADMIN_AUDIT==='enabled'};
  const response=(status,body='',headers={})=>{
    if(status===200&&typeof body==='string'&&headers['Content-Type']?.startsWith('text/html')&&
      (url.pathname==='/admin'||url.pathname.startsWith('/admin/'))){
      const wrapped=wrapAdminPage(body,url.pathname,shellOptions);
      if(wrapped!==body){
        body=wrapped;
        const directives=headers['Content-Security-Policy'].split(';').map(value=>value.trim()).filter(Boolean);
        if(!directives.some(value=>value.startsWith('script-src ')))directives.push("script-src 'self'");
        if(!directives.some(value=>value.startsWith('connect-src ')))directives.push("connect-src 'self'");
        headers={...headers,'Content-Security-Policy':directives.join('; ')};
      }
    }
    return renderResponse(status,body,{
      ...(hosted&&url.origin===hostedOrigin?{'Strict-Transport-Security':'max-age=31536000'}:{}),...headers,
    });
  };
  const redirect=origin+'/auth/callback';
  const foreignSite=['cross-site','same-site'].includes(req.headers.get('Sec-Fetch-Site'));
  const sameOrigin=req=>req.headers.get('Origin')===origin&&!foreignSite;
  const documentNavigation=req.method==='GET'&&req.headers.get('Sec-Fetch-Mode')==='navigate'&&req.headers.get('Sec-Fetch-Dest')==='document';
  const adminNavigation=documentNavigation&&(url.pathname==='/admin'||url.pathname.startsWith('/admin/'))&&!url.pathname.endsWith('.js');
  const rejectForeignSite=foreignSite&&!adminNavigation;
  const sessionName=hosted?'__Host-admin_session':'admin_session';
  const setCookie=(name,value,age)=>name+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(hosted?'; Secure':'');
  if(url.origin!==origin)return response(403,'Invalid host');
  if(hosted){
    if(!env.DB||env.ADMIN_GOOGLE_SUB!==ownerId)return response(503,'Admin setup required');
  }else if(!env.DB||!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET||!env.ADMIN_GOOGLE_SUB)return response(503,'Authentication not configured');
  const now=Math.floor(Date.now()/1000);
  const sql=(q,...args)=>env.DB.prepare(q).bind(...args);
  try {
    async function readSession() {
      const session=cookie(req,sessionName);
      if(!token.test(session)) return null;
      const key=await digest(session);
      const row=await sql('SELECT subject, expires FROM sessions WHERE digest = ? AND expires > ?',key,now).first();
      return row?.subject===env.ADMIN_GOOGLE_SUB ? {session,key,expires:row.expires} : null;
    }
    let authorization;
    const authorize=()=>authorization??=readSession();
    let account;
    const credentials=()=>account??=(async()=>await readOwner(sql)||legacyOwner(env.ADMIN_PASSWORD_HASH))();
    const mailEnabled=hosted&&recoveryAvailable(env);
    const google=hosted&&googleSettings(env,origin);
    async function issueFormChallenge(kind) {
      const previous=cookie(req,loginCookie);
      const browser=token.test(previous)?previous:random();
      const challenge=random();
      await sql('DELETE FROM login_challenges WHERE expires <= ?',now).run();
      await sql('INSERT INTO login_challenges VALUES (?, ?)',await formDigest(kind,browser,challenge),now+loginLifetime).run();
      return {challenge,header:setCookie(loginCookie,browser,loginLifetime)};
    }
    async function consumeFormChallenge(kind,challenge) {
      const browser=cookie(req,loginCookie);
      if(!token.test(browser)||typeof challenge!=='string'||!token.test(challenge))return false;
      return Boolean(await sql('DELETE FROM login_challenges WHERE digest=? AND expires>? RETURNING expires',await formDigest(kind,browser,challenge),now).first());
    }
    async function renderLogin(status=200,message='') {
      const owner=await credentials();
      if(!owner)return response(503,'Admin setup required');
      const {challenge,header}=await issueFormChallenge('login');
      return response(status,loginPage(challenge,message,{legacy:owner.version===0,recovery:mailEnabled,google:google&&owner.version>0}),{...loginHeaders,'Set-Cookie':header});
    }
    async function startHostedSession(version) {
      const session=random();await sql('DELETE FROM sessions WHERE expires <= ?',now).run();
      const created=await sql(`INSERT INTO sessions SELECT ?,?,? WHERE COALESCE((SELECT version FROM owner_account WHERE id=?),0)=? RETURNING expires`,
        await digest(session),ownerId,now+3600,ownerId,version).first();
      if(!created)return null;
      const old=cookie(req,sessionName);if(token.test(old))await sql('DELETE FROM sessions WHERE digest = ?',await digest(old)).run();
      const result=response(303,'',{'Location':'/admin','Set-Cookie':setCookie(sessionName,session,3600),'Strict-Transport-Security':'max-age=31536000'});
      result.headers.append('Set-Cookie',setCookie(loginCookie,'',0));
      return result;
    }
    if(hosted&&adminNavigation&&!await authorize())return response(303,'',{Location:'/auth/login?session=expired'});
    const auditEnabled=env.ADMIN_AUDIT==='enabled';
    const action=auditAction(req.method,url.pathname);
    const callback=!hosted&&req.method==='GET'&&url.pathname==='/auth/callback';
    let publicAudit=null,ownerAction=null;
    if(['/admin/audit','/api/audit','/admin/audit.js'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      if(!await authorize())return response(401,'Unauthorized');
      if(req.method!=='GET')return response(405,'Method not allowed',{Allow:'GET'});
      if(!auditEnabled)return response(503,'Audit unavailable');
      if(url.pathname.endsWith('.js'))return response(200,auditScript,{'Content-Type':'text/javascript; charset=utf-8'});
      const rows=await auditRows(env.DB,env.ADMIN_GOOGLE_SUB);
      return url.pathname==='/api/audit'?response(200,JSON.stringify({events:rows}),{'Content-Type':'application/json; charset=utf-8'}):response(200,auditPage(rows),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
    }
    const auditOwner=auditEnabled&&action?await authorize():null;
    if(auditOwner&&sameOrigin(req)&&req.headers.get('X-CSRF-Token')===await csrf(auditOwner.session)&&!await allowMutation(env.DB,env.ADMIN_GOOGLE_SUB,now)){
      return response(429,'Too many requests',{'Retry-After':String(60-now%60)});
    }
    async function route(){
    if(['/api/reporting','/admin/reporting.js'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      if(!await authorize())return response(401,'Unauthorized');
      if(req.method!=='GET')return response(405,'Method not allowed',{Allow:'GET'});
      if(url.pathname.endsWith('.js'))return response(200,reportingScript,{'Content-Type':'text/javascript; charset=utf-8'});
      const data=await reports(env,Number(url.searchParams.get('days')??7),new Date(),url.searchParams.get('retry')==='1');
      return data?response(200,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'}):response(400,'Invalid reporting period');
    }
    if(['/api/live-monitor','/admin/live-monitor.js'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      if(!await authorize())return response(401,'Unauthorized');
      if(req.method!=='GET')return response(405,'Method not allowed',{Allow:'GET'});
      if(url.pathname.endsWith('.js'))return response(200,monitorScript,{'Content-Type':'text/javascript; charset=utf-8'});
      return response(200,JSON.stringify(await liveMonitor(env,Date.now(),url.searchParams.get('retry')==='1')),{'Content-Type':'application/json; charset=utf-8'});
    }
    if(['/api/content-publish/history','/api/content-publish/status','/api/content-publish/review','/api/content-publish/submit','/api/content-publish/verify','/admin/content-publishing.js'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      if(!hosted)return response(404,'Not found');
      const owner=env.ADMIN_GOOGLE_SUB;
      const operation=url.pathname.split('/').at(-1);
      if(['history','status','content-publishing.js'].includes(operation)){
        if(req.method!=='GET')return response(405,'Method not allowed',{Allow:'GET'});
        if(operation==='content-publishing.js')return response(200,contentPublishingScript,{'Content-Type':'text/javascript; charset=utf-8'});
        if(operation==='history')return json(200,{items:await contentHistory(sql,owner)});
        try{
          const result=await contentStatus({sql,network,credential:publishCredential,owner,id:url.searchParams.get('id')||'',digest});
          return result?json(200,result):json(404,{message:'Publication status unavailable.'});
        }catch{return json(503,{message:'GitHub or live status is unavailable.'});}
      }
      if(req.method!=='POST')return response(405,'Method not allowed',{Allow:'POST'});
      if(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session))return response(403,'Invalid CSRF or origin');
      if(!publishCredential)return response(503,'Publishing disabled');
      let body;
      try{body=await readBody(req);}catch{return response(400,'Invalid request');}
      if(!body||typeof body!=='object'||Array.isArray(body))return response(400,'Invalid request');
      if(operation==='verify'){
        ownerAction='deployment:check';
        try{
          const result=await verifyContentPublication({sql,network,credential:publishCredential,owner,id:body.id,now,digest});
          if(result?.verified)ownerAction='deployment:verified';
          return result?json(200,result):json(404,{message:'Publication status unavailable.'});
        }catch{return json(503,{message:'GitHub or live status is unavailable.'});}
      }
      ownerAction=operation==='submit'?'publication:submit':body.rollback?'publication:rollback-review':'publication:review';
      try{
        if(operation==='review')return json(200,await contentReview({sql,network,credential:publishCredential,owner,body,id:random(),now,digest}));
        const result=await contentSubmit({sql,network,credential:publishCredential,owner,body,now});
        return json(result.status,result);
      }catch(error){return json(409,{message:operation==='review'&&error.message.startsWith('Save the ')?error.message:'Publication could not be confirmed. Check the selected drafts and repository status.'});}
    }
    const workspaceSeo=seoWorkspacePath.exec(url.pathname);
    if(workspaceSeo||url.pathname==='/admin/seo-workspace.js'){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      const [,id,check]=workspaceSeo??[];
      if(req.method==='GET'){
        if(!workspaceSeo)return response(200,seoWorkspaceScript,{'Content-Type':'text/javascript; charset=utf-8'});
        if(!id)return json(200,{pages:seoPages});
        const data=check?await checkSeoPage(network,id):await readSeoWorkspace(sql,env.ADMIN_GOOGLE_SUB,id);
        return data?json(200,data):json(404,{error:'Page not found.'});
      }
      if(req.method!=='POST'||!id||check)return response(405,'Method not allowed',{Allow:id&&!check?'GET, POST':'GET'});
      if(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session))return response(403,'Invalid CSRF or origin');
      let body;
      try{body=await readBody(req);}catch{return json(400,{error:'Invalid metadata request.'});}
      const result=await writeSeoWorkspace({sql,owner:env.ADMIN_GOOGLE_SUB,id,body,now});
      return json(result.status,result.data??{error:result.error});
    }
    const managedMedia=mediaManagePath.exec(url.pathname);
    if(managedMedia||['/api/media/library','/admin/media-library.js'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      if(req.method!==(managedMedia?'POST':'GET'))return response(405,'Method not allowed',{Allow:managedMedia?'POST':'GET'});
      if(url.pathname==='/admin/media-library.js')return response(200,mediaLibraryScript,{'Content-Type':'text/javascript; charset=utf-8'});
      if(!managedMedia)return json(200,{items:await mediaLibrary(sql,env.ADMIN_GOOGLE_SUB)});
      if(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session))return response(403,'Invalid CSRF or origin');
      let body;
      try{body=await readBody(req);}catch{return json(400,{error:'Invalid media request.'});}
      const result=await manageMedia(sql,env.ADMIN_GOOGLE_SUB,managedMedia[1],body,now);
      return json(result.status,result.data??{error:result.error});
    }
    const workspaceArticle=articleWorkspacePath.exec(url.pathname);
    if(workspaceArticle||url.pathname==='/admin/article-workspace.js'){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      const [,slug,revisions,revision]=workspaceArticle??[];
      if(req.method==='GET'){
        if(!workspaceArticle)return response(200,articleWorkspaceScript,{'Content-Type':'text/javascript; charset=utf-8'});
        if(!slug)return json(200,{articles:await listArticles(sql,env.ADMIN_GOOGLE_SUB)});
        if(revisions){
          const result=await articleRevisions(sql,env.ADMIN_GOOGLE_SUB,slug,Number(revision),Number(url.searchParams.get('before')));
          return result?json(200,revision?result:{revisions:result}):json(404,{error:'Revision not found.'});
        }
        const record=await readArticle(sql,env.ADMIN_GOOGLE_SUB,slug);
        return record?json(200,record):json(404,{error:'Article not found.'});
      }
      if(req.method!=='POST'||!slug||revisions)return response(405,'Method not allowed',{Allow:slug&&!revisions?'GET, POST':'GET'});
      if(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session))return response(403,'Invalid CSRF or origin');
      let body;
      try{body=await readBody(req);}catch{return json(400,{error:'Invalid article request.'});}
      const result=await writeArticle({sql,owner:env.ADMIN_GOOGLE_SUB,slug,body,now});
      return json(result.status,result.data??{error:result.error});
    }
    const workspaceProject=projectWorkspacePath.exec(url.pathname);
    if(workspaceProject||url.pathname==='/admin/project-workspace.js'){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      const slug=workspaceProject?.[1];
      if(req.method==='GET'){
        if(!workspaceProject)return response(200,projectWorkspaceScript,{'Content-Type':'text/javascript; charset=utf-8'});
        if(!slug)return json(200,{projects:await listWorkspaceProjects(sql,env.ADMIN_GOOGLE_SUB)});
        const record=await readWorkspaceProject(sql,env.ADMIN_GOOGLE_SUB,slug);
        return record?json(200,record):json(404,{error:'Project not found.'});
      }
      if(req.method!=='POST'||!slug)return response(405,'Method not allowed',{Allow:slug?'GET, POST':'GET'});
      if(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session))return response(403,'Invalid CSRF or origin');
      let body;
      try{body=await readBody(req);}catch{return json(400,{error:'Invalid project request.'});}
      const result=await updateWorkspaceProject({sql,owner:env.ADMIN_GOOGLE_SUB,slug,body,now});
      return json(result.status,result.data??{error:result.error});
    }
    if(['/admin/appearance','/admin/shell.js','/admin/professional-editor.js','/api/admin-search'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      if(!await authorize())return response(401,'Unauthorized');
      if(req.method!=='GET')return response(405,'Method not allowed',{Allow:'GET'});
      if(url.pathname==='/admin/shell.js')return response(200,shellScript,{'Content-Type':'text/javascript; charset=utf-8'});
      if(url.pathname==='/admin/professional-editor.js')return response(200,professionalScript,{'Content-Type':'text/javascript; charset=utf-8'});
      if(url.pathname==='/api/admin-search'){
        const entries=await adminSearch(sql,env.ADMIN_GOOGLE_SUB,shellOptions);
        return response(200,JSON.stringify({entries}),{'Content-Type':'application/json; charset=utf-8'});
      }
      return response(200,appearancePage(),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
    }
    if(hosted&&(url.pathname==='/'||url.pathname==='/auth/login')&&req.method==='GET'){
      return renderLogin(200,url.searchParams.get('session')==='expired'?'Sign in to continue. Your previous session may have expired.':'');
    }
    if(hosted&&url.pathname==='/auth/login'&&req.method==='POST'){
      const source=req.headers.get('Origin');
      let referrerOrigin;
      try{referrerOrigin=new URL(req.headers.get('Referer')).origin;}catch{}
      if(foreignSite||(source===null?referrerOrigin!==origin:source!==origin))return response(403,'Invalid origin');
      if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/x-www-form-urlencoded')return response(415,'Invalid request');
      const reader=req.body?.getReader();if(!reader)return response(400,'Invalid request');
      let bytes=0;const decoder=new TextDecoder('utf-8',{fatal:true});let body='';
      try{
        for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>4096){await reader.cancel();return response(413,'Request too large');}body+=decoder.decode(value,{stream:true});}
        body+=decoder.decode();
        decodeURIComponent(body);
      }catch{return response(400,'Invalid request');}
      const form=new URLSearchParams(body),password=form.get('password')||'',username=form.get('username')||'';
      if(form.getAll('username').length!==1||form.getAll('password').length!==1||!username||username.length>80||!password||password.length>256||form.getAll('login_token').length>1)return response(400,'Invalid request');
      if(!await consumeFormChallenge('login',form.get('login_token')))return renderLogin(403,'This sign-in form has expired. Try again.');
      publicAudit='login';
      const owner=await credentials();
      if(!owner)return response(503,'Admin setup required');
      if(needsPasswordUpgrade(owner))return renderLogin(503,'Sign-in needs a one-time private password upgrade. Use the recovery window with your current password.');
      const quota=owner.version===0?'sign-in':`sign-in:${owner.version}`;
      if(!await allowAccountAttempt(sql,digest,req,quota,now))return response(429,'Too many attempts; retry later',{'Retry-After':String(900-now%900)});
      const valid=await matchesPassword(password,owner);
      if(!valid||normalizedUsername(username)!==owner.username)return renderLogin(401,'Invalid username or password.');
      return await startHostedSession(owner.version)||renderLogin(409,'The account changed. Sign in again.');
    }
    if(hosted&&['/auth/google','/auth/google/callback'].includes(url.pathname)){
      if(!google)return response(404,'Not found');
      if(req.method!=='GET')return response(405,'Method not allowed',{Allow:'GET'});
      if(url.pathname==='/auth/google'){
        if(foreignSite)return response(403,'Invalid origin');
        const owner=await credentials();
        if(!owner?.version)return response(404,'Not found');
        const start=await startGoogle({settings:google,sql,random,digest,challenge,version:owner.version,now});
        return response(302,'',{Location:start.location,'Set-Cookie':setCookie(googleCookie,start.state,googleLifetime)});
      }
      const result=await completeGoogle({settings:google,sql,digest,network,params:url.searchParams,browserState:cookie(req,googleCookie),now});
      if(result.attempted)publicAudit='google:callback';
      const signedIn=result.status===303?await startHostedSession(result.version):null;
      const callbackResult=signedIn||response(result.status===303?409:result.status,'Google sign-in could not be completed. Open the sign-in page and try again.');
      callbackResult.headers.append('Set-Cookie',setCookie(googleCookie,'',0));
      return callbackResult;
    }
    const recoveryAction=url.pathname.startsWith('/auth/recovery/')?url.pathname.slice('/auth/recovery/'.length):'';
    if(hosted&&mailEnabled&&url.pathname==='/auth/recovery.js'&&req.method==='GET')return response(200,recoveryScript,{'Content-Type':'text/javascript; charset=utf-8'});
    if(hosted&&mailEnabled&&Object.hasOwn(recoveryActions,recoveryAction)){
      const kind='recovery-'+recoveryAction;
      if(req.method==='GET'){
        const {challenge,header}=await issueFormChallenge(kind);
        return response(200,recoveryPage(recoveryAction,challenge),{...loginHeaders,'Set-Cookie':header,'Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
      }
      const json=(status,body,headers={})=>response(status,JSON.stringify(body),{'Content-Type':'application/json; charset=utf-8',...headers});
      if(req.method!=='POST')return response(405,'Method not allowed',{Allow:'GET, POST'});
      if(!sameOrigin(req))return json(403,{message:'Invalid origin. Reload the recovery page to try again.'});
      let body;try{body=await readBody(req);}catch{return json(400,{message:'Invalid recovery request.'});}
      const fields=['challenge',...recoveryActions[recoveryAction]];
      if(!body||Object.keys(body).length!==fields.length||!fields.every(field=>typeof body[field]==='string'&&body[field].length<=256))return json(400,{message:'Invalid recovery request.'});
      if(!await consumeFormChallenge(kind,body.challenge))return json(403,{message:'This form expired. Reload the recovery page to try again.'});
      const permitted=await allowAccountAttempt(sql,digest,req,kind,now);
      if(permitted)publicAudit='recovery:'+recoveryAction;
      if(recoveryAction==='forgot'){
        if(permitted){
          const deliver=async()=>sendPasswordReset({sql,digest,random,env,origin,owner:await credentials(),now},body.email);
          const pending=deliver().catch(()=>{});
          if(ctx?.waitUntil)ctx.waitUntil(pending);else await pending;
        }
        return json(200,{message:'If the address is verified, a reset link will be sent.'});
      }
      if(!permitted)return json(429,{message:'Too many attempts. Try again later.'},{'Retry-After':String(900-now%900)});
      const result=await redeemRecovery({sql,digest,env,owner:await credentials(),now},recoveryAction,body);
      if(result.retry){
        const {challenge,header}=await issueFormChallenge(kind);
        return json(result.status,{message:result.message,challenge},{'Set-Cookie':header});
      }
      return json(result.status,{message:result.message},result.signIn?{'Set-Cookie':setCookie(sessionName,'',0)}:{});
    }
    if(hosted&&['/admin/account','/admin/account.js','/api/account'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      if(url.pathname!=='/api/account'){
        if(req.method!=='GET')return response(405,'Method not allowed',{Allow:'GET'});
        return url.pathname.endsWith('.js')?response(200,accountScript,{'Content-Type':'text/javascript; charset=utf-8'}):response(200,accountPage(auditEnabled),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
      }
      const json=(status,body,headers={})=>response(status,JSON.stringify(body),{'Content-Type':'application/json; charset=utf-8',...headers});
      if(req.method==='GET'){
        const owner=await credentials();
        if(!owner)return json(503,{message:'Account credentials unavailable.'});
        const sessions=await listOwnerSessions(sql,digest,auth,now);
        return json(200,{username:owner.username,initialized:owner.version!==0,updated:owner.updated||null,sessions,recoveryEmail:owner.recovery_email||null,recoveryAvailable:mailEnabled,googleConfigured:Boolean(google&&owner.version)},{'X-CSRF-Token':await csrf(auth.session)});
      }
      if(req.method!=='POST')return response(405,'Method not allowed',{Allow:'GET, POST'});
      if(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session))return json(403,{message:'Invalid CSRF or origin.'});
      let body;try{body=await readBody(req);}catch{return json(400,{message:'Invalid request.'});}
      const action=body?.action;
      if(!Object.hasOwn(accountFields,action))return json(400,{message:'Unknown account action.'});
      const fields=['action','currentPassword',...accountFields[action]];
      if(Object.keys(body).length!==fields.length||!fields.every(field=>typeof body[field]==='string')||body.currentPassword.length>256)return json(400,{message:'Invalid request.'});
      ownerAction='account:'+action;
      if(!await allowAccountAttempt(sql,digest,req,'account-settings',now))return json(429,{message:'Too many attempts. Try again later.'},{'Retry-After':String(900-now%900)});
      const owner=await credentials();
      if(!owner)return json(503,{message:'Account credentials unavailable.'});
      if(action==='recovery-email'){
        if(!mailEnabled)return json(503,{message:'Recovery email delivery is unavailable.'});
        if(!owner.version)return json(409,{message:'Initialize the owner account first.'});
        if(!await matchesPassword(body.currentPassword,owner))return json(401,{message:'Current password is incorrect.'});
        try{
          const result=await requestRecoveryEmail({sql,digest,random,env,origin,owner,now},body.email);
          return json(result.status,{message:result.message});
        }catch{return json(503,{message:'Could not send the verification email.'});}
      }
      const result=await updateOwner({sql,digest,auth,account:owner,body,now});
      if(result.signIn&&mailEnabled&&owner.recovery_verified){
        const notification=notifyCredentialChange(env,owner.recovery_email,action).catch(()=>{});
        if(ctx?.waitUntil)ctx.waitUntil(notification);else await notification;
      }
      return json(result.status,{message:result.message,signIn:result.signIn===true},result.signIn?{'Set-Cookie':setCookie(sessionName,'',0)}:{});
    }
    if(hosted&&url.pathname.startsWith('/auth/')&&!['/auth/session','/auth/logout','/auth/rotate'].includes(url.pathname))return response(404,'Not found');
    if(url.pathname==='/auth/login' && req.method==='GET') {
      if(rejectForeignSite) return response(403,'Invalid origin');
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
      const old=cookie(req,sessionName);
      if(token.test(old)) await sql('DELETE FROM sessions WHERE digest = ?',await digest(old)).run();
      await sql('INSERT INTO sessions VALUES (?, ?, ?)',await digest(session),user.sub,now+3600).run();
      const res=response(303,'',{Location:'/auth/session'});
      res.headers.append('Set-Cookie',setCookie('oauth_state','',0));
      res.headers.append('Set-Cookie',setCookie(sessionName,session,3600));
      return res;
    }
    if(['/admin/publish','/admin/publish.js'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      if(req.method!=='GET')return response(405,'Method not allowed',{Allow:'GET'});
      return url.pathname.endsWith('.js')?response(200,publishScript,{'Content-Type':'text/javascript; charset=utf-8'}):response(200,publishPage(Boolean(publishCredential),hosted),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
    }
    if(['/api/publish/review','/api/publish/commit','/api/publish/rollback-review'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      if(req.method!=='POST')return response(405,'Method not allowed');
      if(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session))return response(403,'Invalid CSRF or origin');
      if(!publishCredential)return response(503,'Publishing disabled');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      let body;try{body=await readBody(req);}catch{return response(400,'Invalid request');}
      if(!body||typeof body!=='object'||Array.isArray(body))return response(400,'Invalid request');
      const subject=env.ADMIN_GOOGLE_SUB;
      const draft=await sql('SELECT payload,revision FROM cv_drafts WHERE subject=?',subject).first();
      if(!draft)return response(404,'Save a CV draft first');
      if(!url.pathname.endsWith('/commit')){
        if(Object.keys(body).length!==0)return response(400,'Invalid review request');
        let review;
        try{
          const rollback=url.pathname.endsWith('/rollback-review');
          if(hosted)ownerAction=rollback?'publication:rollback-review':'publication:review';
          if(hosted){
            const previous=rollback?await sql("SELECT id,pull_request,payload FROM hosted_publications WHERE subject=? AND kind='publish' AND state='submitted' ORDER BY created DESC,rowid DESC LIMIT 1",subject).first():null;
            if(rollback&&!previous)return response(404,'No recorded publication');
            const {summary,developmentNote}=validateCvWorkspace(JSON.parse(draft.payload));
            review=await reviewHostedPublish({network,credential:publishCredential,draft:{summary,developmentNote},previous});
          }else if(rollback){
            const history=await sql('SELECT file_sha,payload FROM publish_history WHERE subject=?',subject).first();
            if(!history)return response(404,'No recorded publication');
            const old=JSON.parse(history.payload);
            const current=await readSource(network,publishCredential);
            if(current.sha!==history.file_sha||current.source!==old.after)return response(409,'Remote changed; manual review required');
            review={sha:current.sha,before:current.source,after:old.before};
          }else review=await reviewPublish(network,publishCredential,JSON.parse(draft.payload));
        }catch{return response(409,'Cannot review current repository source');}
        const id=random();
        await sql('INSERT INTO publish_reviews VALUES(?,?,?,?,?) ON CONFLICT(subject) DO UPDATE SET id=excluded.id,revision=excluded.revision,payload=excluded.payload,expires=excluded.expires',subject,id,draft.revision,JSON.stringify(review),now+300).run();
        return json(200,{id,sha:review.sha,before:review.before,after:review.after});
      }
      if(Object.keys(body).length!==2||body.approved!==true||typeof body.id!=='string'||!token.test(body.id))return response(400,'Explicit approval required');
      const row=await sql(`DELETE FROM publish_reviews WHERE subject=? AND id=? AND revision=? AND expires>?
        AND EXISTS(SELECT 1 FROM cv_drafts WHERE subject=? AND revision=?) RETURNING payload`,subject,body.id,draft.revision,now,subject,draft.revision).first();
      if(!row)return response(409,'Review expired, used or changed');
      try{
        const review=JSON.parse(row.payload);
        if(hosted){
          ownerAction=review.kind==='rollback'?'publication:rollback':'publication:submit';
          const result=await submitHostedPublish({sql,network,credential:publishCredential,subject,id:body.id,revision:draft.revision,review,now});
          return json(result.status,result);
        }
        const result=await commitPublish(network,publishCredential,review);
        await sql('INSERT INTO publish_history VALUES(?,?,?,?) ON CONFLICT(subject) DO UPDATE SET commit_sha=excluded.commit_sha,file_sha=excluded.file_sha,payload=excluded.payload',subject,result.commit,result.fileSha,row.payload).run();
        return json(200,result);
      }catch{return response(409,'Publish not confirmed; inspect repository before retrying');}
    }
    if(['/admin/deployments','/api/deployments'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      if(req.method!=='GET')return response(405,'Method not allowed',{Allow:'GET'});
      const data=await deploymentStatus(network);
      if(hosted)data.publication=await hostedPublicationStatus({sql,network,credential:publishCredential,subject:ownerId,now,
        audit:auditEnabled?(event,status)=>recordAudit(env.DB,ownerId,event,status,now):null});
      return url.pathname==='/api/deployments'?response(200,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'}):response(200,deploymentsPage(data),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
    }
    if(['/admin/analytics','/api/analytics'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      if(req.method!=='GET')return response(405,'Method not allowed',{Allow:'GET'});
      return url.pathname==='/api/analytics'?response(200,JSON.stringify(await analytics(network)),{'Content-Type':'application/json; charset=utf-8'}):response(200,reportingPage(),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
    }
    if(url.pathname==='/admin/media'||url.pathname==='/admin/media.js'||url.pathname==='/api/media'||url.pathname.startsWith('/api/media/')){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      if(req.method==='GET'){
        if(url.pathname==='/admin/media')return response(200,mediaLibraryPage(),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
        if(url.pathname==='/admin/media.js')return response(200,mediaScript,{'Content-Type':'text/javascript; charset=utf-8'});
        if(url.pathname==='/api/media'){
          const rows=await sql('SELECT id,name,width,height,size,sha,created FROM media_drafts WHERE subject=? ORDER BY created DESC,id',env.ADMIN_GOOGLE_SUB).all();
          return json(200,{items:rows.results});
        }
        const match=/^\/api\/media\/([a-f0-9]{64})$/.exec(url.pathname);
        if(!match)return response(404,'Not found');
        const row=await sql('SELECT name,bytes FROM media_drafts WHERE subject=? AND id=?',env.ADMIN_GOOGLE_SUB,match[1]).first();
        return row?response(200,new Uint8Array(row.bytes),{'Content-Type':'image/png','Content-Disposition':'attachment; filename="'+row.name+'"'}):response(404,'Not found');
      }
      if(req.method!=='POST'||url.pathname!=='/api/media')return response(405,'Method not allowed',{Allow:'GET'});
      if(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session))return response(403,'Invalid CSRF or origin');
      let file;try{file=await validateMedia(req);}catch(e){return response(400,e.message);}
      const id=random();
      const saved=await sql('INSERT INTO media_drafts(subject,id,name,width,height,size,sha,bytes,created) SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM media_drafts WHERE subject=?) < ? ON CONFLICT(subject,sha) DO NOTHING RETURNING id',env.ADMIN_GOOGLE_SUB,id,file.name,file.width,file.height,file.size,file.sha,file.bytes.buffer,now,env.ADMIN_GOOGLE_SUB,MAX_MEDIA_COUNT).first();
      return saved?json(201,{id,name:file.name,width:file.width,height:file.height,size:file.size,sha:file.sha}):response(409,'Duplicate file or storage quota reached');
    }
    if(['/admin/cv','/admin/cv.js','/admin/cv-print.js','/api/cv','/api/cv/preview','/api/cv/draft','/api/cv/export','/api/cv/print'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      const action=url.pathname.endsWith('/preview')||url.pathname.endsWith('/draft');
      if(req.method!==(action?'POST':'GET'))return response(405,'Method not allowed',{Allow:action?'POST':'GET'});
      if(url.pathname==='/admin/cv')return response(200,professionalPage('cv'),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-src 'self' about:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
      if(url.pathname==='/admin/cv.js')return response(200,cvScript,{'Content-Type':'text/javascript; charset=utf-8'});
      if(url.pathname==='/admin/cv-print.js')return response(200,cvPrintScript,{'Content-Type':'text/javascript; charset=utf-8'});
      if(action&&(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session)))return response(403,'Invalid CSRF or origin');
      const row=await sql('SELECT payload,revision FROM cv_drafts WHERE subject=?',env.ADMIN_GOOGLE_SUB).first();
      const revision=row?.revision??0;
      if(url.pathname==='/api/cv/export')return row?response(200,JSON.stringify(validateCvWorkspace(JSON.parse(row.payload))),{'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="cv-draft.json"'}):response(404,'Save a draft first');
      if(url.pathname==='/api/cv/print'){
        const contact=await sql('SELECT payload FROM contact_drafts WHERE subject=?',env.ADMIN_GOOGLE_SUB).first();
        const channels=contact?restoreContactDraft(JSON.parse(contact.payload)):originalContact;
        const cv=row?validateCvWorkspace(JSON.parse(row.payload)):originalCv;
        return response(200,cvPrintPage(cv,channels),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
      }
      if(!action)return json(200,{cv:row?validateCvWorkspace(JSON.parse(row.payload)):originalCv,revision});
      let body,cv;
      try{body=await readBody(req);if(!body||Object.keys(body).length!==2||!Number.isSafeInteger(body.revision)||body.revision<0)throw Error('Invalid revision or request');cv=validateCvWorkspace(body.cv);}catch(e){return json(400,{error:e.message});}
      if(body.revision!==revision)return json(409,{error:'Draft changed; reload'});
      const preview=cvPreview(cv);
      if(url.pathname.endsWith('/preview'))return json(200,{preview,revision});
      const saved=revision===0?
        await sql('INSERT INTO cv_drafts(subject,payload,revision,updated) VALUES(?,?,1,?) ON CONFLICT(subject) DO NOTHING RETURNING revision',env.ADMIN_GOOGLE_SUB,JSON.stringify(cv),now).first():
        await sql('UPDATE cv_drafts SET payload=?,revision=revision+1,updated=? WHERE subject=? AND revision=? RETURNING revision',JSON.stringify(cv),now,env.ADMIN_GOOGLE_SUB,revision).first();
      return saved?json(200,{preview,revision:saved.revision}):json(409,{error:'Draft changed; reload'});
    }
    if(['/admin/seo','/admin/seo.js','/api/seo','/api/seo/preview','/api/seo/draft'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      const action=url.pathname.endsWith('/preview')||url.pathname.endsWith('/draft');
      if(req.method!==(action?'POST':'GET'))return response(405,'Method not allowed',{Allow:action?'POST':'GET'});
      if(url.pathname==='/admin/seo')return response(200,seoWorkspacePage(),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; img-src 'self' https://mustafa-shah-tech.github.io; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
      if(url.pathname==='/admin/seo.js')return response(200,seoScript,{'Content-Type':'text/javascript; charset=utf-8'});
      if(action&&(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session)))return response(403,'Invalid CSRF or origin');
      const row=await sql('SELECT payload,revision FROM seo_drafts WHERE subject=?',env.ADMIN_GOOGLE_SUB).first();
      const revision=row?.revision??0;
      if(!action)return json(200,{seo:row?validateSeo(JSON.parse(row.payload)):originalSeo,revision});
      let body,seo;
      try{body=await readBody(req);if(!body||Object.keys(body).length!==2||!Number.isSafeInteger(body.revision)||body.revision<0)throw Error('Invalid revision or request');seo=validateSeo(body.seo);}catch(e){return json(400,{error:e.message});}
      if(body.revision!==revision)return json(409,{error:'Draft changed; reload'});
      const preview=seoPreview(seo);
      if(url.pathname.endsWith('/preview'))return json(200,{preview,revision});
      const saved=revision===0?
        await sql('INSERT INTO seo_drafts(subject,payload,revision,updated) VALUES(?,?,1,?) ON CONFLICT(subject) DO NOTHING RETURNING revision',env.ADMIN_GOOGLE_SUB,JSON.stringify(seo),now).first():
        await sql('UPDATE seo_drafts SET payload=?,revision=revision+1,updated=? WHERE subject=? AND revision=? RETURNING revision',JSON.stringify(seo),now,env.ADMIN_GOOGLE_SUB,revision).first();
      return saved?json(200,{preview,revision:saved.revision}):json(409,{error:'Draft changed; reload'});
    }
    if(['/admin/contact','/admin/contact.js','/api/contact','/api/contact/preview','/api/contact/draft'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      const action=url.pathname.endsWith('/preview')||url.pathname.endsWith('/draft');
      if(req.method!==(action?'POST':'GET'))return response(405,'Method not allowed',{Allow:action?'POST':'GET'});
      if(url.pathname==='/admin/contact')return response(200,professionalPage('contact'),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-src 'self' about:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
      if(url.pathname==='/admin/contact.js')return response(200,contactScript,{'Content-Type':'text/javascript; charset=utf-8'});
      if(action&&(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session)))return response(403,'Invalid CSRF or origin');
      const row=await sql('SELECT payload,revision FROM contact_drafts WHERE subject=?',env.ADMIN_GOOGLE_SUB).first();
      const revision=row?.revision??0;
      if(!action)return json(200,{contact:row?restoreContactDraft(JSON.parse(row.payload)):originalContact,revision});
      let body,contact;
      try{body=await readBody(req);if(!body||Object.keys(body).length!==2||!Number.isSafeInteger(body.revision)||body.revision<0)throw Error('Invalid revision or request');contact=validateContact(body.contact);}catch(e){return json(400,{error:e.message});}
      if(body.revision!==revision)return json(409,{error:'Draft changed; reload'});
      const preview=contactPreview(contact);
      if(url.pathname.endsWith('/preview'))return json(200,{preview,revision});
      const saved=revision===0?
        await sql('INSERT INTO contact_drafts(subject,payload,revision,updated) VALUES(?,?,1,?) ON CONFLICT(subject) DO NOTHING RETURNING revision',env.ADMIN_GOOGLE_SUB,JSON.stringify(contact),now).first():
        await sql('UPDATE contact_drafts SET payload=?,revision=revision+1,updated=? WHERE subject=? AND revision=? RETURNING revision',JSON.stringify(contact),now,env.ADMIN_GOOGLE_SUB,revision).first();
      return saved?json(200,{preview,revision:saved.revision}):json(409,{error:'Draft changed; reload'});
    }
    if(['/admin/certificates','/admin/certificates.js','/api/certificates','/api/certificates/preview','/api/certificates/draft'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      const action=url.pathname.endsWith('/preview')||url.pathname.endsWith('/draft');
      if(req.method!==(action?'POST':'GET'))return response(405,'Method not allowed',{Allow:action?'POST':'GET'});
      if(url.pathname==='/admin/certificates')return response(200,professionalPage('certificates'),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-src 'self' about:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
      if(url.pathname==='/admin/certificates.js')return response(200,certificatesScript,{'Content-Type':'text/javascript; charset=utf-8'});
      if(action&&(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session)))return response(403,'Invalid CSRF or origin');
      const row=await sql('SELECT payload,revision FROM certificates_drafts WHERE subject=?',env.ADMIN_GOOGLE_SUB).first();
      const revision=row?.revision??0;
      if(!action)return json(200,{approvedCount:approvedCertificates.length,certificates:row?validateCertificates(JSON.parse(row.payload)):originalCertificates,revision});
      let body,certificates;
      try{body=await readBody(req);if(!body||Object.keys(body).length!==2||!Number.isSafeInteger(body.revision)||body.revision<0)throw Error('Invalid revision or request');certificates=validateCertificates(body.certificates);}catch(e){return json(400,{error:e.message});}
      if(body.revision!==revision)return json(409,{error:'Draft changed; reload'});
      const preview=certificatesPreview(certificates);
      if(url.pathname.endsWith('/preview'))return json(200,{preview,revision});
      const saved=revision===0?
        await sql('INSERT INTO certificates_drafts(subject,payload,revision,updated) VALUES(?,?,1,?) ON CONFLICT(subject) DO NOTHING RETURNING revision',env.ADMIN_GOOGLE_SUB,JSON.stringify(certificates),now).first():
        await sql('UPDATE certificates_drafts SET payload=?,revision=revision+1,updated=? WHERE subject=? AND revision=? RETURNING revision',JSON.stringify(certificates),now,env.ADMIN_GOOGLE_SUB,revision).first();
      return saved?json(200,{preview,revision:saved.revision}):json(409,{error:'Draft changed; reload'});
    }
    if(['/admin/history','/admin/history.js','/api/history','/api/history/preview','/api/history/draft'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      const action=url.pathname.endsWith('/preview')||url.pathname.endsWith('/draft');
      if(req.method!==(action?'POST':'GET'))return response(405,'Method not allowed',{Allow:action?'POST':'GET'});
      if(url.pathname==='/admin/history')return response(200,professionalPage('history'),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-src 'self' about:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
      if(url.pathname==='/admin/history.js')return response(200,historyScript,{'Content-Type':'text/javascript; charset=utf-8'});
      if(action&&(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session)))return response(403,'Invalid CSRF or origin');
      const row=await sql('SELECT payload,revision FROM history_drafts WHERE subject=?',env.ADMIN_GOOGLE_SUB).first();
      const revision=row?.revision??0;
      if(!action)return json(200,{history:row?validateHistory(JSON.parse(row.payload)):originalHistory,revision});
      let body,history;
      try{body=await readBody(req);if(!body||Object.keys(body).length!==2||!Number.isSafeInteger(body.revision)||body.revision<0)throw Error('Invalid revision or request');history=validateHistory(body.history);}catch(e){return json(400,{error:e.message});}
      if(body.revision!==revision)return json(409,{error:'Draft changed; reload'});
      const preview=historyPreview(history);
      if(url.pathname.endsWith('/preview'))return json(200,{preview,revision});
      const saved=revision===0?
        await sql('INSERT INTO history_drafts(subject,payload,revision,updated) VALUES(?,?,1,?) ON CONFLICT(subject) DO NOTHING RETURNING revision',env.ADMIN_GOOGLE_SUB,JSON.stringify(history),now).first():
        await sql('UPDATE history_drafts SET payload=?,revision=revision+1,updated=? WHERE subject=? AND revision=? RETURNING revision',JSON.stringify(history),now,env.ADMIN_GOOGLE_SUB,revision).first();
      return saved?json(200,{preview,revision:saved.revision}):json(409,{error:'Draft changed; reload'});
    }
    if(['/admin/skills','/admin/skills.js','/api/skills','/api/skills/preview','/api/skills/draft'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      const action=url.pathname.endsWith('/preview')||url.pathname.endsWith('/draft');
      if(req.method!==(action?'POST':'GET'))return response(405,'Method not allowed',{Allow:action?'POST':'GET'});
      if(url.pathname==='/admin/skills')return response(200,professionalPage('skills'),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-src 'self' about:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
      if(url.pathname==='/admin/skills.js')return response(200,skillsScript,{'Content-Type':'text/javascript; charset=utf-8'});
      if(action&&(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session)))return response(403,'Invalid CSRF or origin');
      const row=await sql('SELECT payload,revision FROM skills_drafts WHERE subject=?',env.ADMIN_GOOGLE_SUB).first();
      const revision=row?.revision??0;
      if(!action)return json(200,{projectRefs,skills:row?validateSkills(JSON.parse(row.payload)):originalSkills,revision});
      let body,skills;
      try{body=await readBody(req);if(!body||Object.keys(body).length!==2||!Number.isSafeInteger(body.revision)||body.revision<0)throw Error('Invalid revision or request');skills=validateSkills(body.skills);}catch(e){return json(400,{error:e.message});}
      if(body.revision!==revision)return json(409,{error:'Draft changed; reload'});
      const preview=skillsPreview(skills);
      if(url.pathname.endsWith('/preview'))return json(200,{preview,revision});
      const saved=revision===0?
        await sql('INSERT INTO skills_drafts(subject,payload,revision,updated) VALUES(?,?,1,?) ON CONFLICT(subject) DO NOTHING RETURNING revision',env.ADMIN_GOOGLE_SUB,JSON.stringify(skills),now).first():
        await sql('UPDATE skills_drafts SET payload=?,revision=revision+1,updated=? WHERE subject=? AND revision=? RETURNING revision',JSON.stringify(skills),now,env.ADMIN_GOOGLE_SUB,revision).first();
      return saved?json(200,{preview,revision:saved.revision}):json(409,{error:'Draft changed; reload'});
    }
    if(['/admin/profile','/admin/profile.js','/api/profile','/api/profile/preview','/api/profile/draft'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      const action=url.pathname.endsWith('/preview')||url.pathname.endsWith('/draft');
      if(req.method!==(action?'POST':'GET'))return response(405,'Method not allowed',{Allow:action?'POST':'GET'});
      if(url.pathname==='/admin/profile')return response(200,professionalPage('profile'),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-src 'self' about:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
      if(url.pathname==='/admin/profile.js')return response(200,profileScript,{'Content-Type':'text/javascript; charset=utf-8'});
      if(action&&(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session)))return response(403,'Invalid CSRF or origin');
      const row=await sql('SELECT payload,revision FROM profile_drafts WHERE subject=?',env.ADMIN_GOOGLE_SUB).first();
      const revision=row?.revision??0;
      if(!action)return json(200,{identity,profile:row?validateProfile(JSON.parse(row.payload)):originalProfile,revision});
      let body,profile;
      try{body=await readBody(req);if(!body||Object.keys(body).length!==2||!Number.isSafeInteger(body.revision)||body.revision<0)throw Error('Invalid revision or request');profile=validateProfile(body.profile);}catch(e){return json(400,{error:e.message});}
      if(body.revision!==revision)return json(409,{error:'Draft changed; reload'});
      const preview=profilePreview(profile);
      if(url.pathname.endsWith('/preview'))return json(200,{preview,revision});
      const saved=revision===0?
        await sql('INSERT INTO profile_drafts(subject,payload,revision,updated) VALUES(?,?,1,?) ON CONFLICT(subject) DO NOTHING RETURNING revision',env.ADMIN_GOOGLE_SUB,JSON.stringify(profile),now).first():
        await sql('UPDATE profile_drafts SET payload=?,revision=revision+1,updated=? WHERE subject=? AND revision=? RETURNING revision',JSON.stringify(profile),now,env.ADMIN_GOOGLE_SUB,revision).first();
      return saved?json(200,{preview,revision:saved.revision}):json(409,{error:'Draft changed; reload'});
    }
    if(url.pathname==='/admin/blog'||url.pathname==='/admin/blog.js'||url.pathname==='/api/blog'||url.pathname.startsWith('/api/blog/')){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      if(['/admin/blog','/admin/blog.js','/api/blog'].includes(url.pathname)){
        if(req.method!=='GET')return response(405,'Method not allowed',{Allow:'GET'});
        if(url.pathname==='/admin/blog')return response(200,articleWorkspacePage(),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; img-src 'self'; frame-src 'self' about:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
        if(url.pathname==='/admin/blog.js')return response(200,blogScript,{'Content-Type':'text/javascript; charset=utf-8'});
        return json(200,{slugs:blogSlugs});
      }
      const match=/^\/api\/blog\/([a-z0-9-]+)(?:\/(draft|preview))?$/.exec(url.pathname);
      const source=match&&originalBlog(match[1]);if(!source)return response(404,'Unknown article');
      const [,slug,action]=match;
      if(req.method!==(action?'POST':'GET'))return response(405,'Method not allowed',{Allow:action?'POST':'GET'});
      if(action&&(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session)))return response(403,'Invalid CSRF or origin');
      const row=await sql('SELECT * FROM blog_drafts WHERE subject=? AND slug=?',env.ADMIN_GOOGLE_SUB,slug).first();
      const revision=row?.revision??0;
      if(!action)return json(200,{markdown:row?.markdown??source,revision});
      if(row?.workspace&&JSON.parse(row.workspace).lifecycle==='archived')return json(409,{error:'Restore this article before editing'});
      let body,parsed;
      try{body=await readBody(req);if(!body||!Number.isSafeInteger(body.revision)||body.revision<0)throw Error('Invalid revision');parsed=validateMarkdown(body.markdown);}catch(e){return json(400,{error:e.message});}
      if(body.revision!==revision)return json(409,{error:'Draft changed; reload'});
      const preview=blogPreview(parsed);
      if(action==='preview')return json(200,{preview,revision});
      const saved=revision===0?
       await sql('INSERT INTO blog_drafts(subject,slug,markdown,revision,updated) VALUES(?,?,?,1,?) ON CONFLICT(subject,slug) DO NOTHING RETURNING revision',env.ADMIN_GOOGLE_SUB,slug,parsed.markdown,now).first():
       await sql('UPDATE blog_drafts SET markdown=?,revision=revision+1,updated=? WHERE subject=? AND slug=? AND revision=? RETURNING revision',parsed.markdown,now,env.ADMIN_GOOGLE_SUB,slug,revision).first();
      return saved?json(200,{preview,revision:saved.revision}):json(409,{error:'Draft changed; reload'});
    }
    if(url.pathname==='/admin/projects'||url.pathname==='/admin/projects.js'||url.pathname==='/api/projects'||url.pathname.startsWith('/api/projects/')){
      if(rejectForeignSite)return response(403,'Invalid origin');
      const auth=await authorize();
      if(!auth)return response(401,'Unauthorized');
      const json=(status,data)=>response(status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
      if(url.pathname==='/admin/projects'||url.pathname==='/admin/projects.js'||url.pathname==='/api/projects'){
        if(req.method!=='GET')return response(405,'Method not allowed',{Allow:'GET'});
        if(url.pathname==='/admin/projects')return response(200,workspaceProjectsPage(),{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
        if(url.pathname==='/admin/projects.js')return response(200,editorScript,{'Content-Type':'text/javascript; charset=utf-8'});
        return json(200,{projects:catalog.map(p=>({slug:p.slug,name:p.name}))});
      }
      const match=/^\/api\/projects\/([a-z0-9-]+)(?:\/(draft|preview))?$/.exec(url.pathname);
      const base=match&&findProject(match[1]);
      if(!base)return response(404,'Unknown project');
      const action=match[2];
      if(req.method!==(action?'POST':'GET'))return response(405,'Method not allowed',{Allow:action?'POST':'GET'});
      if(action&&(!sameOrigin(req)||req.headers.get('X-CSRF-Token')!==await csrf(auth.session)))return response(403,'Invalid CSRF or origin');
      const row=await sql('SELECT payload, revision FROM project_drafts WHERE subject = ? AND slug = ?',env.ADMIN_GOOGLE_SUB,base.slug).first();
      const revision=row?.revision??0;
      const previous=row?JSON.parse(row.payload):base;
      if(!action)return json(200,{project:previous,revision});
      if(previous.workspace?.lifecycle==='archived')return json(409,{error:'Restore this draft before editing'});
      let body,project;
      try{
        body=await readBody(req);
        if(!body||!Number.isSafeInteger(body.revision)||body.revision<0)throw Error('Invalid revision');
        project=validateDraft(base,body.patch);
        if(previous.workspace)project.workspace=previous.workspace;
      }catch(e){return json(400,{error:e.message});}
      if(body.revision!==revision)return json(409,{error:'Draft changed; reload'});
      if(action==='preview')return json(200,{project,revision});
      // Atomic compare-and-swap, scoped to current owner and existing slug.
      const saved=revision===0?
        await sql('INSERT INTO project_drafts(subject,slug,payload,revision,updated) VALUES(?,?,?,1,?) ON CONFLICT(subject,slug) DO NOTHING RETURNING revision',env.ADMIN_GOOGLE_SUB,base.slug,JSON.stringify(project),now).first():
        await sql('UPDATE project_drafts SET payload=?,revision=revision+1,updated=? WHERE subject=? AND slug=? AND revision=? RETURNING revision',JSON.stringify(project),now,env.ADMIN_GOOGLE_SUB,base.slug,revision).first();
      return saved?json(200,{project,revision:saved.revision}):json(409,{error:'Draft changed; reload'});
    }
    if(['/admin/dashboard.js','/api/admin-dashboard'].includes(url.pathname)){
      if(rejectForeignSite)return response(403,'Invalid origin');
      if(!await authorize())return response(401,'Unauthorized');
      if(req.method!=='GET')return response(405,'Method not allowed',{Allow:'GET'});
      if(url.pathname.endsWith('.js'))return response(200,dashboardScript,{'Content-Type':'text/javascript; charset=utf-8'});
      const data=await dashboardActivity(sql,env.ADMIN_GOOGLE_SUB,{
        hosted,audit:auditEnabled,publishing:Boolean(publishCredential),recovery:mailEnabled,google:Boolean(google),
        batch:typeof env.DB.batch==='function' ? statements=>env.DB.batch(statements) : undefined,
        onReadFailure:section=>console.warn('Dashboard D1 read failed',section),
      },now);
      return response(200,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});
    }
    if(['/admin','/admin/','/api/overview'].includes(url.pathname)) {
      if(req.method!=='GET') return response(405,'Method not allowed',{Allow:'GET'});
      if(rejectForeignSite) return response(403,'Invalid origin');
      if(!await authorize()) return response(401,'Unauthorized');
      if(url.pathname==='/api/overview') return response(200,JSON.stringify(await overview(url.searchParams.get('retry')==='1')),{'Content-Type':'application/json; charset=utf-8'});
      return response(200,dashboardPage(overviewCounts(),{hosted,audit:auditEnabled,date:new Date()}),{
        'Content-Type':'text/html; charset=utf-8',
        'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      });
    }
    if(url.pathname==='/auth/session' && req.method==='GET') {
      const auth=await authorize();
      return auth ? response(200,'Authenticated admin',{'X-CSRF-Token':await csrf(auth.session)}) : response(401,'Unauthorized');
    }
    if(['/auth/logout','/auth/rotate'].includes(url.pathname)) {
      if(req.method!=='POST') return response(405,'Method not allowed',{Allow:'POST'});
      if(!sameOrigin(req)) return response(403,'Invalid origin');
      const auth=await authorize();
      if(!auth) return response(401,'Unauthorized');
      if(req.headers.get('X-CSRF-Token')!==await csrf(auth.session)) return response(403,'Invalid CSRF token');
      if(url.pathname==='/auth/logout') {
        await sql('DELETE FROM sessions WHERE digest = ? AND subject = ?',auth.key,env.ADMIN_GOOGLE_SUB).run();
        return response(200,'Signed out',{'Set-Cookie':setCookie(sessionName,'',0)});
      }
      const next=random();
      const updated=await sql('UPDATE sessions SET digest = ? WHERE digest = ? AND subject = ? AND expires > ? RETURNING expires',await digest(next),auth.key,env.ADMIN_GOOGLE_SUB,now).first();
      if(!updated) return response(401,'Unauthorized');
      return response(200,'Session rotated',{'Set-Cookie':setCookie(sessionName,next,updated.expires-now),'X-CSRF-Token':await csrf(next)});
    }
    return response(404,'Not found');
    }
    const result=await route();
    const event=publicAudit||(callback&&result.status===303?'login':null)||(auditOwner&&(ownerAction||action));
    if(auditEnabled&&event){
      // Audit after the operation: do not misrepresent an already committed mutation as failed.
      // A failed audit write is reported without logging request contents.
      try{await recordAudit(env.DB,env.ADMIN_GOOGLE_SUB,event,result.status,now);}
      catch{result.headers.set('X-Admin-Audit','unavailable');}
    }
    return result;
  } catch {return response(503,'Authentication unavailable');}
}};
}
export default createWorker();
