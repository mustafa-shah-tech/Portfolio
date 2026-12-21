import {ownerId, acceptableNewPassword, passwordRecord} from './account.mjs';

export const recoveryActions = {
  forgot:['email'],
  verify:['token'],
  reset:['token','password','confirmation'],
};
const tokenShape=/^[a-f0-9]{64}$/;
export const recoveryAvailable=env=>typeof env.RECOVERY_MAILER?.fetch==='function';

export function normalizedEmail(value) {
  if(typeof value!=='string')return '';
  const email=value.trim();
  const [local,domain,...rest]=email.split('@');
  if(email.length>254||rest.length||!/^[a-z0-9][a-z0-9._+%-]{0,63}$/i.test(local)||local.endsWith('.')||local.includes('..'))return '';
  if(!domain||!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domain))return '';
  return local+'@'+domain.toLowerCase();
}

async function mail(env,to,subject,text) {
  const response=await env.RECOVERY_MAILER.fetch('https://recovery-mailer.internal/send',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({to,subject,text}),
    signal:AbortSignal.timeout(10000),
  });
  if(!response.ok)throw Error('Recovery delivery failed');
}

export async function notifyCredentialChange(env,email,action) {
  const changed=action==='username'?'username':action==='password'?'password':null;
  if(changed)await mail(env,email,'Portfolio admin account updated',`The ${changed} for your portfolio admin account changed.`);
}

async function issue({sql,random,digest,env,origin,owner,now},purpose,email) {
  const token=random(),key=await digest(`portfolio-recovery:${purpose}:${token}`);
  const expiry=now+(purpose==='verify'?1800:900);
  const replace=purpose==='verify'?'':' WHERE recovery_challenges.expires<=?';
  const args=[purpose,key,email,owner.version,expiry,ownerId,owner.version];
  if(purpose==='reset')args.push(now);
  const row=await sql(`INSERT INTO recovery_challenges(purpose,digest,email,version,expires)
    SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM owner_account WHERE id=? AND version=?)
    ON CONFLICT(purpose) DO UPDATE SET digest=excluded.digest,email=excluded.email,version=excluded.version,expires=excluded.expires${replace}
    RETURNING expires`,...args).first();
  if(!row)return false;
  const url=`${origin}/auth/recovery/${purpose}#${token}`;
  try{
    if(purpose==='verify')await mail(env,email,'Verify your portfolio recovery address',`Verify this recovery address within 30 minutes.\n\n${url}`);
    else await mail(env,email,'Reset your portfolio admin password',`Open this link within 15 minutes to reset your password.\n\n${url}`);
  }catch{
    await sql('DELETE FROM recovery_challenges WHERE digest=?',key).run();
    throw Error('Recovery delivery failed');
  }
  return true;
}

export async function requestRecoveryEmail(context,email) {
  const {owner}=context;
  const normalized=normalizedEmail(email);
  if(!normalized)return {status:400,message:'Enter a valid recovery email address.'};
  if(normalized===owner.recovery_email)return {status:400,message:'That recovery email address is already verified.'};
  const sent=await issue(context,'verify',normalized);
  return sent?{status:200,message:'Check the new address for a verification email.'}:{status:409,message:'The account changed. Sign in again.'};
}

export async function sendPasswordReset(context,email) {
  const {owner}=context;
  if(owner?.recovery_verified&&owner.recovery_email===normalizedEmail(email))await issue(context,'reset',owner.recovery_email);
}

export async function redeemRecovery(context,action,body) {
  const {sql,digest,env,owner,now}=context;
  if(!owner?.version||!tokenShape.test(body.token))return {status:400,message:'This link is invalid or has expired.'};
  const key=await digest(`portfolio-recovery:${action}:${body.token}`);
  const active='SELECT email FROM recovery_challenges WHERE purpose=? AND digest=? AND version=? AND expires>?';
  const values=[action,key,owner.version,now];
  const challenge=await sql(active,...values).first();
  if(!challenge)return {status:400,message:'This link is invalid or has expired.'};
  const valid=`WHERE id=? AND version=? AND EXISTS(${active}) RETURNING version`;
  let updated;
  if(action==='verify'){
    updated=await sql(`UPDATE owner_account SET recovery_email=?,recovery_verified=?,updated=?,version=version+1 ${valid}`,
      challenge.email,now,now,ownerId,owner.version,...values).first();
  }else{
    if(!acceptableNewPassword(body.password,body.confirmation,owner.username))return {status:400,message:'Use at least 15 characters and confirm the password.',retry:true};
    const {salt,passwordHash,iterations}=await passwordRecord(body.password);
    updated=await sql(`UPDATE owner_account SET salt=?,password_hash=?,iterations=?,updated=?,version=version+1 ${valid}`,
      salt,passwordHash,iterations,now,ownerId,owner.version,...values).first();
  }
  if(!updated)return {status:400,message:'This link is invalid or has expired.'};
  if(owner.recovery_email){
    const notice=action==='verify'?'The verified recovery email on your portfolio admin account changed.':'The password for your portfolio admin account was reset.';
    try{await mail(env,owner.recovery_email,'Portfolio admin account updated',notice);}catch{}
  }
  return {status:200,message:action==='verify'?'Recovery address verified. Sign in to continue.':'Password reset. Sign in with your new password.',signIn:true};
}

const recoveryContent = {
  forgot:{title:'Reset your password',fields:'<label>Recovery email<input name="email" type="email" autocomplete="email" maxlength="254" required></label>',button:'Send reset link'},
  verify:{title:'Verify recovery email',fields:'',button:'Verify email'},
  reset:{title:'Choose a new password',fields:'<label>New password<input name="password" type="password" autocomplete="new-password" minlength="15" maxlength="256" required></label><label>Confirm new password<input name="confirmation" type="password" autocomplete="new-password" minlength="15" maxlength="256" required></label>',button:'Reset password'},
};

export function recoveryPage(action,challenge) {
  const {title,fields,button}=recoveryContent[action];
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${title}</title>
<style>
body{font:16px/1.5 system-ui;background:#101927;color:#edf4ff;padding:1rem}
main{max-width:30rem;margin:3rem auto}
a{color:#a6c9ff}
form,label{display:grid;gap:1rem;margin-block:1rem}
input,button{font:inherit;min-height:44px;padding:.5rem}
</style>
<main>
  <a href="/auth/login">Sign in</a>
  <h1>${title}</h1>
  <noscript>Enable JavaScript to complete account recovery.</noscript>
  <form data-action="${action}">
    <input type="hidden" name="challenge" value="${challenge}">
    ${fields}
    <button type="submit">${button}</button>
  </form>
  <p role="status"></p>
</main>
<script src="/auth/recovery.js" defer></script>
</html>`;
}

export const recoveryScript=`
const form=document.querySelector('form');
const notice=document.querySelector('[role=status]');
const token=window.location.hash.slice(1);
history.replaceState(null,'',location.pathname);
form.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=form.querySelector('button');button.disabled=true;
  try{
    const body=Object.fromEntries(new FormData(form));
    if(form.dataset.action!=='forgot')body.token=token;
    const response=await fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const result=await response.json();
    notice.textContent=result.message;
    if(response.ok){form.reset();form.hidden=true;return;}
    if(result.challenge)form.elements.challenge.value=result.challenge;
    else form.hidden=true;
  }catch{notice.textContent='Could not complete the request. Try again.';}
  finally{button.disabled=false;}
});`;
