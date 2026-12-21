import {scryptSync,timingSafeEqual} from 'node:crypto';

export const ownerId = 'portfolio-owner';
const scryptAlgorithm = 'scrypt-n16384-r8-p5-v1';
const scryptOptions = {N:16384,r:8,p:5,maxmem:32*1024*1024};
const hex = bytes => Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const unhex = value => Uint8Array.from(value.match(/../g),byte=>parseInt(byte,16));
const encode = value => new TextEncoder().encode(value);

export function legacyOwner(value) {
  if(!/^[a-f0-9]{32}:[a-f0-9]{64}$/.test(value||''))return null;
  const [salt,password_hash]=value.split(':');
  return {username:'admin',salt,password_hash,iterations:100000,version:0,password_algorithm:'pbkdf2-sha256'};
}

export function readOwner(sql) {
  return sql('SELECT username,salt,password_hash,iterations,version,created,updated,recovery_email,recovery_verified,password_algorithm FROM owner_account WHERE id=?',ownerId).first();
}

export function normalizedUsername(value) {
  if(typeof value!=='string')return '';
  const username=value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)?username:'';
}

function validPassword(value) {
  return typeof value==='string'&&value.length>0&&value.length<=256;
}

async function derivePbkdf2(password,salt,iterations) {
  const key=await crypto.subtle.importKey('raw',encode(password),'PBKDF2',false,['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:unhex(salt),iterations},key,256));
}

export async function matchesPassword(password,account) {
  if(!account||!validPassword(password)||!/^[a-f0-9]{32}$/.test(account.salt)||!/^[a-f0-9]{64}$/.test(account.password_hash))return false;
  let actual;
  if(account.password_algorithm===scryptAlgorithm){
    actual=scryptSync(encode(password),unhex(account.salt),32,scryptOptions);
  }else if(account.password_algorithm==='pbkdf2-sha256'){
    actual=await derivePbkdf2(password,account.salt,account.iterations);
  }else{
    return false;
  }
  return timingSafeEqual(actual,unhex(account.password_hash));
}

export function needsPasswordUpgrade(account) {
  return account?.password_algorithm==='pbkdf2-sha256'&&account.iterations>100000;
}

export function passwordRecord(password) {
  const salt=crypto.getRandomValues(new Uint8Array(16));
  return {salt:hex(salt),passwordHash:hex(scryptSync(encode(password),salt,32,scryptOptions)),algorithm:scryptAlgorithm};
}

export function acceptableNewPassword(password,confirmation,username) {
  if(!validPassword(password)||password!==confirmation||[...password].length<15||!password.trim())return false;
  const candidate=password.toLowerCase();
  return candidate!==username&&!/^(password|1234567890|qwerty|letmein|admin)+[\d!._-]*$/.test(candidate);
}

export async function allowAccountAttempt(sql,digest,req,operation,now) {
  const bucket=Math.floor(now/900);
  // Cloudflare sets CF-Connecting-IP on incoming requests. Ignore other forwarding headers.
  const source=await digest('portfolio-owner-attempt:v1:'+(req.headers.get('CF-Connecting-IP')||'unavailable'));
  await sql('DELETE FROM owner_attempt_windows WHERE bucket < ?',bucket-1).run();
  const row=await sql(`INSERT INTO owner_attempt_windows(source,operation,bucket,attempts) VALUES(?,?,?,1)
    ON CONFLICT(source,operation) DO UPDATE SET attempts=CASE WHEN bucket=excluded.bucket THEN attempts+1 ELSE 1 END,bucket=excluded.bucket
    WHERE bucket<>excluded.bucket OR attempts<5 RETURNING attempts`,source,operation,bucket).first();
  return Boolean(row);
}

async function ownerSessions(sql,digest,auth,now) {
  const {results}=await sql('SELECT digest,expires FROM sessions WHERE subject=? AND expires>? ORDER BY expires DESC LIMIT 100',ownerId,now).all();
  return Promise.all(results.map(async row=>({
    id:await digest('portfolio-owner-session:v1:'+row.digest),key:row.digest,expires:row.expires,current:row.digest===auth.key,
  })));
}
export async function listOwnerSessions(sql,digest,auth,now) {
  return (await ownerSessions(sql,digest,auth,now)).map(({id,expires,current})=>({id,expires,current}));
}

export async function updateOwner({sql,digest,auth,account,body,now}) {
  const {action,currentPassword}=body;
  if(!await matchesPassword(currentPassword,account))return {status:401,message:'Current password is incorrect.'};
  if(action==='initialize'){
    if(account.version!==0)return {status:409,message:'The account is already initialized.'};
    const {salt,passwordHash,algorithm}=passwordRecord(currentPassword);
    const updated=await sql(`INSERT INTO owner_account(id,username,salt,password_hash,iterations,version,created,updated,password_algorithm)
      SELECT ?,?,?,?,600000,1,?,?,? WHERE EXISTS(SELECT 1 FROM sessions WHERE digest=? AND subject=? AND expires>?)
      ON CONFLICT(id) DO NOTHING RETURNING version`,ownerId,account.username,salt,passwordHash,now,now,algorithm,auth.key,ownerId,now).first();
    return updated?{status:200,message:'Account initialized.'}:{status:409,message:'The account or session changed. Reload and try again.'};
  }
  if(account.version===0)return {status:409,message:'Initialize the owner account first.'};
  if(action==='revoke'){
    const sessions=await ownerSessions(sql,digest,auth,now);
    const target=sessions.find(session=>session.id===body.sessionId);
    if(!target||target.current)return {status:404,message:'Other session not found.'};
    const removed=await sql(`DELETE FROM sessions WHERE digest=? AND subject=? AND expires>?
      AND EXISTS (SELECT 1 FROM sessions WHERE digest=? AND subject=? AND expires>?)
      AND EXISTS (SELECT 1 FROM owner_account WHERE id=? AND version=?) RETURNING expires`,target.key,ownerId,now,auth.key,ownerId,now,ownerId,account.version).first();
    return removed?{status:200,message:'Session revoked.'}:{status:409,message:'The account or session changed. Reload and try again.'};
  }
  let {username,salt,password_hash:passwordHash,password_algorithm:algorithm}=account;
  if(action==='username'){
    username=normalizedUsername(body.username);
    if(!username)return {status:400,message:'Use 3–40 letters, digits, periods, underscores or hyphens.'};
    if(username===account.username)return {status:400,message:'Enter a different username.'};
  }
  if(action==='password'){
    if(!acceptableNewPassword(body.password,body.confirmation,username)||body.password===currentPassword){
      return {status:400,message:'Use a different password with at least 15 characters and confirm it.'};
    }
    ({salt,passwordHash,algorithm}=passwordRecord(body.password));
  }
  const updated=await sql(`UPDATE owner_account SET username=?,salt=?,password_hash=?,password_algorithm=?,version=version+1,updated=?
    WHERE id=? AND version=? AND EXISTS(SELECT 1 FROM sessions WHERE digest=? AND subject=? AND expires>?) RETURNING version`,
  username,salt,passwordHash,algorithm,now,ownerId,account.version,auth.key,ownerId,now).first();
  return updated?{status:200,message:'Sign in again to continue.',signIn:true}:{status:409,message:'The account or session changed. Reload and try again.'};
}

const currentPasswordField='<label>Current password<input type="password" name="currentPassword" autocomplete="current-password" required maxlength="256"></label>';
export function accountPage(auditEnabled) {
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Account settings</title>
<style>
body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;margin:0;padding:1rem}
main{max-width:48rem;margin:auto}
a{color:#a6c9ff}
form{display:grid;gap:.75rem;margin-block:1rem;padding:1rem;border:1px solid #52647d;border-radius:.75rem}
form[hidden]{display:none}
form h2,form h3{margin:.1rem 0;font-size:1.1rem}
.account-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;align-items:start}
.account-columns form{margin:0;background:var(--admin-panel)}
.account-panel{margin-top:1rem;padding:1rem}
.account-panel h2{margin:.15rem 0;font-size:1.1rem}
.account-actions{display:flex;gap:.6rem;flex-wrap:wrap}
#account-controls{background:none}
#account-sessions li{margin:.45rem 0}
@media(max-width:900px){.account-columns{grid-template-columns:1fr}}
label{display:grid;gap:.25rem}
input,button{box-sizing:border-box;min-height:44px;font:inherit;padding:.5rem}
ul{padding-inline-start:1.5rem}
</style>
<main>
  <a href="/admin">Dashboard</a>
  <h1>Account settings</h1>
  <p id="account-security" class="admin-card">Loading account details…</p>
  <p id="account-status" role="status"></p>
  <form data-action="initialize" hidden>
    <h2>Initialize owner account</h2>
    <p>Confirm your current password to enable account settings.</p>
    ${currentPasswordField}
    <button type="submit">Initialize account</button>
  </form>
  <section id="account-controls" hidden>
    <div class="account-columns">
    <form data-action="username">
      <h2>Change username</h2>
      <label>New username<input name="username" autocomplete="username" required maxlength="40" autocapitalize="none" spellcheck="false"></label>
      ${currentPasswordField}
      <button type="submit">Change username</button>
    </form>
    <form data-action="password">
      <h2>Change password</h2>
      ${currentPasswordField}
      <label>New password<input type="password" name="password" autocomplete="new-password" required minlength="15" maxlength="256"></label>
      <label>Confirm new password<input type="password" name="confirmation" autocomplete="new-password" required minlength="15" maxlength="256"></label>
      <button type="submit">Change password</button>
    </form>
    </div>
    <div class="account-panel admin-card">
    <h2>Recovery email</h2>
    <p id="account-recovery"></p>
    <form data-action="recovery-email" hidden>
      <label>New recovery email<input type="email" name="email" autocomplete="email" required maxlength="254"></label>
      ${currentPasswordField}
      <button type="submit">Send verification email</button>
    </form>
    <h2>Google sign-in</h2>
    <p id="account-google"></p>
    </div>
    <div class="account-panel admin-card">
    <h2>Active sessions</h2>
    <ul id="account-sessions"></ul>
    <form data-action="revoke" hidden>
      <h3>Revoke selected session</h3>
      <input type="hidden" name="sessionId">
      ${currentPasswordField}
      <button type="submit">Revoke session</button>
    </form>
    <form data-action="signout-all">
      <h3>Sign out of all sessions</h3>
      ${currentPasswordField}
      <button type="submit">Sign out everywhere</button>
    </form>
    </div>
    <div class="account-panel admin-card">
      <h2>Security and preferences</h2>
      <div class="account-actions">${auditEnabled?'<a class="admin-button" href="/admin/audit">Security audit</a>':''}<a class="admin-button" href="/admin/appearance">Appearance</a></div>
    </div>
  </section>
</main>
<script src="/admin/account.js" defer></script>
</html>`;
}

export const accountScript=`
const controls=document.querySelector('#account-controls');
const state=document.querySelector('#account-security');
const status=document.querySelector('#account-status');
const forms=[...document.querySelectorAll('form[data-action]')];
const formFor=action=>forms.find(form=>form.dataset.action===action);
let csrf='',busy=false;
async function loadAccount(){
  const response=await fetch('/api/account');
  if(!response.ok)throw Error('Could not load account settings.');
  const account=await response.json();
  csrf=response.headers.get('X-CSRF-Token')||'';
  state.textContent='Username: '+account.username+(account.updated?' · Updated '+new Date(account.updated*1000).toLocaleString():'');
  formFor('initialize').hidden=account.initialized;
  controls.hidden=!account.initialized;
  formFor('revoke').hidden=true;
  formFor('recovery-email').hidden=!account.recoveryAvailable;
  document.querySelector('#account-recovery').textContent=account.recoveryEmail?'Verified address: '+account.recoveryEmail:
    (account.recoveryAvailable?'Add a verified recovery email.':'Recovery email delivery is unavailable.');
  document.querySelector('#account-google').textContent=account.googleConfigured?'Configured for the provisioned owner.':'Requires owner OAuth configuration.';
  const sessions=document.querySelector('#account-sessions');
  sessions.replaceChildren();
  for(const session of account.sessions){
    const row=document.createElement('li');
    const expires=new Date(session.expires*1000).toLocaleTimeString();
    row.textContent=(session.current?'This session':'Other session')+' · Expires '+expires+' ';
    if(!session.current){
      const button=document.createElement('button');
      button.type='button';button.textContent='Select session expiring '+expires;
      button.addEventListener('click',()=>{
        const form=formFor('revoke');form.elements.sessionId.value=session.id;
        form.hidden=false;form.elements.currentPassword.focus();
      });
      row.append(button);
    }
    sessions.append(row);
  }
}
for(const form of forms)form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy||!csrf)return;
  busy=true;
  const submit=form.querySelector('button[type=submit]');submit.disabled=true;
  try{
    const body={...Object.fromEntries(new FormData(form)),action:form.dataset.action};
    const result=await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});
    const data=await result.json();
    if(!result.ok)throw Error(data.message||'Account update failed.');
    if(data.signIn){location.assign('/auth/login?session=expired');return;}
    form.reset();await loadAccount();status.textContent=data.message;
  }catch(error){status.textContent=error.message;}
  finally{busy=false;submit.disabled=false;}
});
loadAccount().catch(error=>{status.textContent=error.message;});`;
