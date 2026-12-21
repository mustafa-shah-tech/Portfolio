import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createServer as createHttpsServer} from 'node:https';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync,readdirSync,unlinkSync,rmdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createWorker} from '../admin-auth/worker.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'/tmp/portfolio-qa/node_modules/playwright/index.mjs');
const db=new DatabaseSync(':memory:');
const migrations=new URL('../admin-auth/migrations/',import.meta.url);
for(const f of readdirSync(migrations).filter(x=>x.endsWith('.sql')).sort())db.exec(readFileSync(new URL(f,migrations),'utf8'));
const token='a'.repeat(64),subject='qa-owner',origin='http://127.0.0.1:8787';
db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),subject,Math.floor(Date.now()/1000)+3600);
const DB={prepare(q){return{bind(...a){return{first:async()=>db.prepare(q).get(...a),all:async()=>({results:db.prepare(q).all(...a)}),run:async()=>db.prepare(q).run(...a)}}}}};
const env={DB,ADMIN_AUDIT:'enabled',ADMIN_GOOGLE_SUB:subject,GOOGLE_CLIENT_ID:'fixture',GOOGLE_CLIENT_SECRET:'fixture'};
const hostedRoutes=['projects','blog','profile','skills','history','certificates','contact','cv','media','seo','analytics','publish','deployments','audit'];
const worker=createWorker(async()=>new Response('',{status:503}));
const server=createServer(async(req,res)=>{
 try{
  const body=req.method==='POST'?await new Response(req).arrayBuffer():undefined;
  const response=await worker.fetch(new Request(origin+req.url,{method:req.method,headers:req.headers,body}),env);
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end();}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(8787,'127.0.0.1',resolve)});
let browser;
let hostedServer;
let certificateDirectory;
try{
 browser=await chromium.launch();

 // Use loopback HTTPS so Chromium applies the same cookie rules as the hosted portal.
 const hostedOrigin='https://portfolio-admin.musstafashah.workers.dev';
 const password='Fixture +&=% password';
 const {pbkdf2Sync}=await import('node:crypto');
 const salt=Buffer.alloc(16,7);
 const hostedEnv={DB,ADMIN_MODE:'password',ADMIN_AUDIT:'enabled',ADMIN_GOOGLE_SUB:'portfolio-owner',
 ADMIN_PASSWORD_HASH:salt.toString('hex')+':'+pbkdf2Sync(password,salt,100000,32,'sha256').toString('hex')};
 const submissions=[];
 let fixtureOrigin;
 certificateDirectory=mkdtempSync(join(tmpdir(),'portfolio-admin-browser-'));
 const keyPath=join(certificateDirectory,'key.pem'),certPath=join(certificateDirectory,'cert.pem');
 const gitOpenSSL=process.platform==='win32'&&join(process.env.ProgramFiles||'C:\\Program Files','Git','usr','bin','openssl.exe');
 const openssl=gitOpenSSL&&existsSync(gitOpenSSL)?gitOpenSSL:'openssl';
 execFileSync(openssl,['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1','-keyout',keyPath,'-out',certPath],{stdio:'ignore'});
 hostedServer=createHttpsServer({key:readFileSync(keyPath),cert:readFileSync(certPath)},async(req,res)=>{
  try{
   const headers=new Headers(req.headers);
   const source=headers.get('Origin'),referrer=headers.get('Referer');
   if(source===fixtureOrigin)headers.set('Origin',hostedOrigin);
   if(referrer?.startsWith(fixtureOrigin+'/'))headers.set('Referer',hostedOrigin+referrer.slice(fixtureOrigin.length));
   const body=req.method==='POST'?await new Response(req).text():undefined;
   const response=await worker.fetch(new Request(hostedOrigin+req.url,{method:req.method,headers,body}),hostedEnv);
   if(req.method==='POST'){
    const fields=new URLSearchParams(body);
    submissions.push({status:response.status,origin:source,referrer,site:headers.get('Sec-Fetch-Site'),credentialsMatch:fields.get('username')==='admin'&&fields.get('password')===password});
   }
   const outgoing=Object.fromEntries(response.headers);
   if(new URL(req.url,fixtureOrigin).searchParams.has('legacy-policy'))outgoing['referrer-policy']='no-referrer';
   const cookies=response.headers.getSetCookie();
   if(cookies.length)outgoing['set-cookie']=cookies;
   res.writeHead(response.status,outgoing);
   res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(500);res.end();}
 });
 await new Promise((resolve,reject)=>{hostedServer.once('error',reject);hostedServer.listen(0,'127.0.0.1',resolve)});
 fixtureOrigin='https://127.0.0.1:'+hostedServer.address().port;
 for(const width of [360,1440]){
  const context=await browser.newContext({viewport:{width,height:800},isMobile:width===360,hasTouch:width===360,ignoreHTTPSErrors:true,colorScheme:width===360?'dark':'light'});
  try{
   submissions.length=0;
   const external='https://navigation.example/';
   await context.route(external,route=>route.fulfill({contentType:'text/html',body:`<a href="${fixtureOrigin}/admin">Open admin</a>`}));
   const page=await context.newPage();
   await page.goto(fixtureOrigin+'/?legacy-policy');
   assert.equal(await page.locator('main.admin-card').count(),1,'Sign-in uses the shared card');
   assert.equal(await page.locator('form').getAttribute('action'),'/auth/login');
   assert.equal(await page.locator('input[name=login_token]').count(),1);
   assert.equal(await page.locator('button[type=submit]').evaluate(button=>{
    const styles=getComputedStyle(button);
    return styles.backgroundColor===getComputedStyle(document.querySelector('.signin-mark')).backgroundColor;
   }),true,'Sign-in uses the shared primary color');
   await page.locator('[name=password]').fill(password);
   await page.getByRole('button',{name:'Sign in'}).click();
   await page.getByText('Invalid origin').waitFor();
   assert.equal(submissions[0].status,403);
   assert.equal(submissions[0].origin,'null');
   assert.equal(submissions[0].referrer,null);

   await page.goto(external);
   await page.getByRole('link',{name:'Open admin'}).click();
   await page.waitForURL(fixtureOrigin+'/auth/login?session=expired');
   await page.getByRole('alert').waitFor();
   await page.reload();
   assert.equal(await page.locator('[name=username]').inputValue(),'admin');
   assert.ok(await page.locator('[name=username]').isEditable());
   await page.locator('[name=password]').fill(password);
   await page.getByRole('button',{name:'Sign in'}).click();
   await page.waitForURL(fixtureOrigin+'/admin');
   await page.locator('main').waitFor();
   assert.equal(submissions[1].status,303);
   assert.equal(submissions[1].origin,fixtureOrigin);
   assert.equal(submissions[1].referrer,fixtureOrigin+'/auth/login?session=expired');
   assert.equal(submissions[1].site,'same-origin');
   assert.ok(submissions.every(submission=>submission.credentialsMatch));
   const sessionCookie=(await context.cookies(fixtureOrigin)).find(c=>c.name==='__Host-admin_session');
   assert.ok(sessionCookie?.httpOnly&&sessionCookie.secure);
   await page.goto(external);
   await page.getByRole('link',{name:'Open admin'}).click();
   await page.waitForURL(fixtureOrigin+'/admin');
   await page.locator('main').waitFor();
   if(width===360)await page.getByRole('button',{name:'Open navigation'}).click();
   await page.getByRole('link',{name:'Account settings'}).click();
   await page.getByRole('heading',{name:'Account settings'}).waitFor();
   await page.getByRole('button',{name:'Initialize account'}).waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(width===1440){
    await page.getByLabel('Current password',{exact:true}).filter({visible:true}).fill(password);
    await page.getByRole('button',{name:'Initialize account'}).click();
    await page.getByRole('button',{name:'Change username'}).waitFor();
    await page.getByText(/This session/).waitFor();
   }
   for(const module of hostedRoutes){
    const navigation=await page.goto(fixtureOrigin+'/admin/'+module);
    assert.equal(navigation.status(),200,module);
    assert.ok(await page.locator('main').isVisible(),module);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),module+' horizontal overflow');
   }
   if(width===1440){
    const messages=[];
    hostedEnv.RECOVERY_MAILER={fetch:async(_url,init)=>{
     messages.push(JSON.parse(init.body));
     return new Response('',{status:200});
    }};
    await page.goto(fixtureOrigin+'/admin/account');
    const emailForm=page.locator('form[data-action="recovery-email"]');
    await emailForm.getByLabel('New recovery email').fill('fixture@example.com');
    await emailForm.getByLabel('Current password').fill(password);
    await emailForm.getByRole('button',{name:'Send verification email'}).click();
    await page.getByText('Check the new address for a verification email.').waitFor();
    const verification=messages[0].text.match(/\/auth\/recovery\/verify#[a-f0-9]{64}/)[0];
    await page.goto(fixtureOrigin+verification);
    await page.getByRole('button',{name:'Verify email'}).click();
    await page.getByText('Recovery address verified. Sign in to continue.').waitFor();
    await page.getByRole('link',{name:'Sign in'}).click();
    await page.getByRole('link',{name:'Forgot your password?'}).click();
    await page.getByLabel('Recovery email').fill('fixture@example.com');
    await page.getByRole('button',{name:'Send reset link'}).click();
    await page.getByText('If the address is verified, a reset link will be sent.').waitFor();
    const reset=messages[1].text.match(/\/auth\/recovery\/reset#[a-f0-9]{64}/)[0];
    await page.goto(fixtureOrigin+reset);
    const newPassword='fixture replacement credential - unique';
    await page.getByLabel('New password',{exact:true}).fill(newPassword);
    await page.getByLabel('Confirm new password',{exact:true}).fill(newPassword);
    await page.getByRole('button',{name:'Reset password'}).click();
    await page.getByText('Password reset. Sign in with your new password.').waitFor();
    await page.getByRole('link',{name:'Sign in'}).click();
    await page.getByLabel('Username',{exact:true}).fill('admin');
    await page.getByLabel('Password',{exact:true}).fill(newPassword);
    await page.getByRole('button',{name:'Sign in'}).click();
    await page.waitForURL(fixtureOrigin+'/admin');
   }else await page.goto(fixtureOrigin+'/admin');
   await page.locator('.shell-account summary').click();
   await page.getByRole('button',{name:'Sign out',exact:true}).click();
   await page.waitForURL(fixtureOrigin+'/auth/login');
   console.log('HOSTED_LOGIN_FORM_PASS',width);
  }finally{await context.close()}
 }

 const routes=['/admin','/admin/projects','/admin/blog','/admin/profile','/admin/skills','/admin/history','/admin/certificates','/admin/contact','/admin/cv','/admin/media','/admin/seo','/admin/analytics','/admin/publish','/admin/deployments','/admin/audit','/admin/appearance'];
 for(const width of [320,360,390,768,1024,1440,1920]){
  const context=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,reducedMotion:'reduce'});
  try{
   await context.addCookies([{name:'admin_session',value:token,url:origin,httpOnly:true,sameSite:'Lax'}]);
   const page=await context.newPage();
   if(width===1440)await page.route('**/api/admin-dashboard',route=>route.fulfill({status:503,body:'Temporary dashboard read failure'}),{times:1});
   await page.goto(origin+'/admin');
   assert.equal(await page.locator('html').getAttribute('data-admin-theme'),'dark');
   if(width===1440){
    await page.locator('#dash-total').getByText('Unavailable',{exact:true}).waitFor();
    await page.locator('#dash-retry-drafts').click();
   }
   await page.locator('#dash-total').getByText('0',{exact:true}).waitFor();
   await page.getByText('No private changes yet.').waitFor();
   await page.locator('#dash-deployments').getByText('Production QA workflow').waitFor();
   if(width<760){
    const open=page.getByRole('button',{name:'Open navigation'});
    await open.click();
    assert.ok(await page.getByRole('dialog',{name:'Portfolio Admin'}).isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await open.evaluate(element=>element===document.activeElement));
   }else{
    await page.getByRole('button',{name:'Collapse sidebar'}).click();
    await page.reload();
    await page.getByRole('button',{name:'Expand sidebar'}).click();
    assert.equal(await page.locator('html').getAttribute('data-admin-sidebar'),'expanded');
   }
   await page.keyboard.press('Control+k');
   await page.getByRole('searchbox').fill('Khaata');
   await page.getByRole('link',{name:'Khaata Project'}).waitFor();
   await page.keyboard.press('ArrowDown');
   await page.keyboard.press('Enter');
   await page.waitForURL('**/admin/projects?entry=khaata');
   await page.getByRole('dialog',{name:'Khaata'}).waitFor();
   await page.goto(origin+'/admin/appearance');
   await page.waitForFunction(()=>Boolean(document.documentElement.dataset.adminSidebar));
   await page.locator('main').getByLabel('Color theme').selectOption('light');
   await page.waitForFunction(()=>localStorage.getItem('portfolio-admin:theme')==='light');
   await page.reload();
   await page.waitForFunction(()=>document.documentElement.dataset.adminTheme==='light');
   assert.equal(await page.locator('html').getAttribute('data-admin-theme'),'light');
   for(const route of routes){
    const response=await page.goto(origin+route,{waitUntil:'load'});
    assert.equal(response.status(),200,route);
    assert.ok(await page.locator('main').isVisible(),route);
    const overflow=await page.evaluate(()=>{
     const limit=document.documentElement.clientWidth;
     if(document.documentElement.scrollWidth<=limit+1)return null;
     const elements=[...document.querySelectorAll('body *')].filter(node=>node.getBoundingClientRect().right>limit+1).slice(0,8)
      .map(node=>({element:node.tagName,id:node.id,classes:node.getAttribute('class'),right:Math.ceil(node.getBoundingClientRect().right)}));
     return {width:document.documentElement.scrollWidth,elements};
    });
    assert.equal(overflow,null,width+' overflow '+route+' '+JSON.stringify(overflow));
    const small=await page.locator('button:visible:not([disabled])').evaluateAll(nodes=>nodes.filter(n=>n.getBoundingClientRect().height<43.5).length);
    assert.equal(small,0,width+' small buttons '+route);
   }
   console.log('TASK92_PASS',width,routes.length);
  }finally{await context.close()}
 }
 // Task 93: actual pages, system theme preferences and keyboard focus.
 for(const colorScheme of ['dark','light']){
  const context=await browser.newContext({viewport:{width:390,height:850},colorScheme,reducedMotion:'reduce'});
  try{
   await context.addCookies([{name:'admin_session',value:token,url:origin,httpOnly:true,sameSite:'Lax'}]);
   const page=await context.newPage();
   await page.goto(origin+'/admin/appearance');
   await page.waitForFunction(()=>Boolean(document.documentElement.dataset.adminSidebar));
   await page.locator('main').getByLabel('Color theme').selectOption('system');
   for(const route of routes){
    assert.equal((await page.goto(origin+route)).status(),200,route);
    const colors=await page.evaluate(()=>{
     const rgb=s=>s.match(/\d+(?:\.\d+)?/g).slice(0,3).map(Number);
     const luminance=rgb=>rgb.map(c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4}).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);
     const contrast=(a,b)=>{const x=luminance(rgb(a)),y=luminance(rgb(b));return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
     const body=getComputedStyle(document.body);
     const nodes=[...document.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(n=>n.getClientRects().length);
     const ratios=nodes.map(n=>{
      const s=getComputedStyle(n);let bg=s.backgroundColor,p=n;
      while(bg==='rgba(0, 0, 0, 0)'&&p.parentElement){p=p.parentElement;bg=getComputedStyle(p).backgroundColor}
      return contrast(s.color,bg)
     });
     return {scheme:getComputedStyle(document.documentElement).colorScheme,body:contrast(body.color,body.backgroundColor),min:Math.min(...ratios),motion:getComputedStyle(document.body).animationDuration};
    });
    assert.equal(colors.scheme,colorScheme,route);
    assert.ok(colors.body>=4.5&&colors.min>=4.5,route+' contrast '+JSON.stringify(colors));
    assert.ok(parseFloat(colors.motion)<=.00002,route+' reduced motion');
    await page.keyboard.press('Tab');
    await page.waitForFunction(()=>{const e=document.activeElement;return e.matches(':focus-visible')&&parseFloat(getComputedStyle(e).outlineWidth)>=3},{},{timeout:3000});
    const focus=await page.evaluate(()=>{const e=document.activeElement,s=getComputedStyle(e);return {tag:e.tagName,visible:e.matches(':focus-visible'),style:s.outlineStyle,width:parseFloat(s.outlineWidth)}});
    assert.ok(focus.visible&&focus.style!=='none'&&focus.width>=3,route+' keyboard focus '+JSON.stringify(focus));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),route+' theme overflow');
   }
   await page.emulateMedia({forcedColors:'active'});
   await page.goto(origin+'/admin/projects');
   await page.keyboard.press('Tab');
   assert.ok(await page.evaluate(()=>matchMedia('(forced-colors: active)').matches&&getComputedStyle(document.activeElement).outlineStyle==='solid'));
   console.log('TASK93_PASS',colorScheme,routes.length);
  }finally{await context.close()}
 }
 const projects=await browser.newContext({viewport:{width:390,height:850},reducedMotion:'reduce'});
 try{
  await projects.addCookies([{name:'admin_session',value:token,url:origin,httpOnly:true,sameSite:'Lax'}]);
  const page=await projects.newPage();
  await page.goto(origin+'/admin/projects?create=1');
  let editor=page.getByRole('dialog',{name:'Create project'});
  for(const [field,value] of [['Title','Fixture workspace project'],['Category','Web app'],['Full description','Fixture description'],['Technologies (one per line)','TypeScript']]){
   await editor.getByLabel(field,{exact:true}).fill(value);
  }
  await editor.getByRole('button',{name:'Preview',exact:true}).click();
  await editor.getByRole('heading',{name:'Fixture workspace project'}).waitFor();
  await editor.getByRole('button',{name:'Save draft'}).click();
  editor=page.getByRole('dialog',{name:'Fixture workspace project'});
  await editor.getByText('Private draft saved.').waitFor();
  await page.goto(origin+'/admin/projects?entry=fixture-workspace-project');
  await editor.getByLabel('Full description').waitFor();
  assert.equal(await editor.getByLabel('Full description').inputValue(),'Fixture description');
  await editor.getByRole('button',{name:'Close project editor'}).click();
  await page.getByLabel('View',{exact:true}).selectOption('cards');
  await page.getByRole('searchbox',{name:'Search projects'}).fill('Fixture workspace');
  await page.getByRole('button',{name:'Edit Fixture workspace project'}).waitFor();
  console.log('V2_PROJECT_EDITOR_PASS');
 }finally{await projects.close()}
 const articles=await browser.newContext({viewport:{width:390,height:850},reducedMotion:'reduce'});
 try{
  await articles.addCookies([{name:'admin_session',value:token,url:origin,httpOnly:true,sameSite:'Lax'}]);
  const page=await articles.newPage();
  await page.goto(origin+'/admin/blog?create=1');
  const editor=page.locator('#article-workspace');
  for(const [field,value] of [
   ['Title','Fixture workspace article'],['Category','Development'],['Description','Private article fixture'],
   ['Tags (comma separated)','fixture, development'],['Markdown','## First heading\n\nDraft content'],
  ])await editor.getByLabel(field,{exact:true}).fill(value);
  await editor.getByRole('button',{name:'Preview',exact:true}).click();
  await page.frameLocator('#article-preview-frame').getByRole('heading',{name:'First heading'}).waitFor();
  await editor.getByRole('button',{name:'Save draft'}).click();
  await editor.getByText('Private draft saved.').waitFor();
  await page.goto(origin+'/admin/blog?entry=fixture-workspace-article');
  await editor.getByRole('heading',{name:'Fixture workspace article'}).waitFor();
  assert.equal(await editor.getByLabel('Markdown',{exact:true}).inputValue(),'## First heading\n\nDraft content');
  const revisions=editor.locator('#article-revisions');
  await revisions.selectOption('1');
  await editor.locator('#article-historical').getByText('Draft content',{exact:false}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
  console.log('V2_ARTICLE_EDITOR_PASS');
 }finally{await articles.close()}
 const professional=await browser.newContext({viewport:{width:390,height:850},reducedMotion:'reduce'});
 try{
  await professional.addCookies([{name:'admin_session',value:token,url:origin,httpOnly:true,sameSite:'Lax'}]);
  const page=await professional.newPage();
  await page.goto(origin+'/admin/profile');
  await page.getByLabel('Hero introduction',{exact:true}).fill('Fixture developer introduction');
  await page.getByRole('button',{name:'Preview',exact:true}).click();
  await page.frameLocator('#professional-result').getByText('Fixture developer introduction').waitFor();
  await page.getByRole('button',{name:'Save draft',exact:true}).click();
  await page.getByText('Private draft saved.').waitFor();
  await page.reload();
  assert.equal(await page.getByLabel('Hero introduction',{exact:true}).inputValue(),'Fixture developer introduction');
  await page.goto(origin+'/admin/skills');
  await page.getByLabel('Associated projects').first().waitFor();
  await page.goto(origin+'/admin/history');
  await page.getByText('Education',{exact:true}).last().waitFor();
  await page.goto(origin+'/admin/certificates');
  await page.getByRole('button',{name:'Add certificate',exact:true}).click();
  await page.getByLabel('Issuer verification URL',{exact:true}).waitFor();
  console.log('V2_PROFESSIONAL_EDITOR_PASS');
  // Discard the unsaved certificate entry before leaving the editor.
  page.once('dialog',dialog=>dialog.accept());
  await page.goto(origin+'/admin/cv');
  await page.getByRole('link',{name:'Print saved CV'}).click();
  await page.getByRole('heading',{name:'Technical skills'}).waitFor();
  await page.emulateMedia({media:'print'});
  assert.ok(await page.getByRole('button',{name:'Print or save PDF'}).isHidden());
  await page.emulateMedia({media:'screen'});
  await page.goto(origin+'/admin/contact');
  await page.getByRole('group',{name:'GitHub',exact:true}).getByLabel('Show publicly').waitFor();
  console.log('V2_CV_CONTACT_EDITOR_PASS');
 }finally{await professional.close()}
 const library=await browser.newContext({viewport:{width:390,height:850},reducedMotion:'reduce'});
 try{
  await library.addCookies([{name:'admin_session',value:token,url:origin,httpOnly:true,sameSite:'Lax'}]);
  const page=await library.newPage();
  await page.goto(origin+'/admin/media');
  const buffer=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==','base64');
  await page.locator('#media-file').setInputFiles({name:'workspace-fixture.png',mimeType:'image/png',buffer});
  await page.getByRole('button',{name:'Upload image'}).click();
  await page.getByRole('button',{name:'workspace-fixture.png'}).click();
  const details=page.getByRole('dialog',{name:'workspace-fixture.png'});
  await details.getByLabel('Alt text').fill('Workspace fixture image');
  await details.getByRole('button',{name:'Save details'}).click();
  await details.getByText('Asset details saved.').waitFor();
  await page.reload();
  await page.getByRole('button',{name:'workspace-fixture.png'}).click();
  assert.equal(await details.getByLabel('Alt text').inputValue(),'Workspace fixture image');
  page.once('dialog',prompt=>prompt.accept());
  await details.getByRole('button',{name:'Delete unused asset'}).click();
  await page.getByText('Unused asset deleted.').waitFor();
  console.log('V2_MEDIA_LIBRARY_PASS');
 }finally{await library.close()}
 const seo=await browser.newContext({viewport:{width:390,height:850},reducedMotion:'reduce'});
 try{
  await seo.addCookies([{name:'admin_session',value:token,url:origin,httpOnly:true,sameSite:'Lax'}]);
  const page=await seo.newPage();
  await page.goto(origin+'/admin/seo');
  await page.getByRole('button',{name:'Save draft'}).waitFor();
  await page.getByLabel('Page title',{exact:true}).fill('Fixture SEO title');
  await page.getByLabel('Meta description',{exact:true}).fill('Fixture SEO description');
  await page.getByRole('heading',{name:'Fixture SEO title'}).first().waitFor();
  await page.getByRole('button',{name:'Save draft'}).click();
  await page.getByText('Private metadata saved.').waitFor();
  await page.reload();
  await page.getByText('Private metadata draft loaded.').waitFor();
  assert.equal(await page.getByLabel('Page title',{exact:true}).inputValue(),'Fixture SEO title');
  await page.getByRole('button',{name:'Check live page'}).click();
  await page.getByText('Live page unavailable (HTTP 503).').waitFor();
  console.log('V2_SEO_WORKSPACE_PASS');
 }finally{await seo.close()}
 const auditContext=await browser.newContext({viewport:{width:390,height:850},reducedMotion:'reduce'});
 try{
  await auditContext.addCookies([{name:'admin_session',value:token,url:origin,httpOnly:true,sameSite:'Lax'}]);
  const page=await auditContext.newPage();
  await page.goto(origin+'/admin/audit');
  await page.getByRole('searchbox',{name:'Search events'}).fill('mutation:profile');
  await page.getByRole('cell',{name:'mutation:profile',exact:true}).first().waitFor();
  const exported=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export filtered CSV'}).click();
  assert.equal((await exported).suggestedFilename(),'portfolio-audit.csv');
  await page.getByRole('searchbox',{name:'Search events'}).fill('no-such-fixture-event');
  await page.getByText('No events match these filters.').waitFor();
  await page.goto(origin+'/admin/analytics');
  await page.getByText('Requires a Cloudflare Web Analytics connection.').waitFor();
  console.log('V2_SECURITY_AND_REPORTING_PASS');
 }finally{await auditContext.close()}
}finally{
 await browser?.close();
 if(hostedServer)await new Promise(r=>hostedServer.close(r));
 await new Promise(r=>server.close(r));
 if(certificateDirectory){
  for(const filename of ['key.pem','cert.pem']){
   const file=join(certificateDirectory,filename);
   if(existsSync(file))unlinkSync(file);
  }
  rmdirSync(certificateDirectory);
 }
 db.close();
}
