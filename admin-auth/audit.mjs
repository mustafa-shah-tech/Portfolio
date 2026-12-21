const groups=new Set(['projects','blog','profile','skills','history','certificates','contact','cv','media','seo','publish']);
const authEvents=new Set([
 'login','logout','rotate','google:callback','account','account:initialize','account:username','account:password',
 'account:revoke','account:signout-all','account:recovery-email','recovery:forgot','recovery:verify','recovery:reset',
 'publication:review','publication:submit','publication:rollback-review','publication:rollback',
 'deployment:failed','deployment:verified',
]);
export function auditAction(method,path){
 if(method!=='POST')return null;
 if(['/auth/login','/auth/logout','/auth/rotate'].includes(path))return path.slice(6);
 if(path==='/api/account')return 'account';
 const parts=path.split('/');
 if(parts[1]==='api'&&parts[2]==='project-workspace')return 'mutation:projects';
 if(parts[1]==='api'&&parts[2]==='article-workspace')return 'mutation:blog';
 if(parts[1]==='api'&&parts[2]==='seo-workspace')return 'mutation:seo';
 if(parts[1]==='api'&&parts[2]==='content-publish')return 'publication:review';
 return parts[1]==='api'&&groups.has(parts[2])?'mutation:'+parts[2]:null;
}
export async function recordAudit(db,subject,action,status,now){
 if(typeof action!=='string'||(!authEvents.has(action)&&!(action.startsWith('mutation:')&&groups.has(action.slice(9))))||!Number.isInteger(status)||status<200||status>599)throw Error('Invalid audit event');
 // Fixed categories only: never persist URLs, request headers, bodies or exception messages.
 await db.prepare('INSERT INTO audit_events(subject,action,status,created) VALUES(?,?,?,?)').bind(subject,action,status,now).run();
 await db.prepare('DELETE FROM audit_events WHERE subject=? AND id NOT IN (SELECT id FROM audit_events WHERE subject=? ORDER BY id DESC LIMIT 500)').bind(subject,subject).run();
}
export async function auditRows(db,subject){
 const rows=await db.prepare('SELECT action,status,created FROM audit_events WHERE subject=? ORDER BY id DESC LIMIT 100').bind(subject).all();
 return rows.results;
}
export async function allowMutation(db,subject,now){
 const row=await db.prepare('INSERT INTO audit_limits(subject,bucket,attempts) VALUES(?,?,1) ON CONFLICT(subject) DO UPDATE SET attempts=CASE WHEN bucket=excluded.bucket THEN attempts+1 ELSE 1 END,bucket=excluded.bucket WHERE bucket<>excluded.bucket OR attempts<60 RETURNING attempts').bind(subject,Math.floor(now/60)).first();
 return Boolean(row);
}
export function auditPage(rows){
 const table=rows.map(r=>'<tr><td>'+escape(r.action)+'</td><td>'+Number(r.status)+'</td><td>'+new Date(Number(r.created)*1000).toISOString()+'</td></tr>').join('');
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Security audit</title><style>body{background:#101927;color:#edf4ff;font:16px system-ui;padding:1rem}a{color:#a6c9ff}table{width:100%;border-collapse:collapse}td,th{padding:.6rem;text-align:left;border-bottom:1px solid #526071}main{max-width:900px;margin:auto;overflow:auto}</style><main><a href="/admin">Dashboard</a><h1>Security audit</h1><p>Latest 100 owner events. Credentials and request content are excluded.</p><table><thead><tr><th>Action</th><th>Status</th><th>UTC time</th></tr></thead><tbody>'+table+'</tbody></table></main></html>';
}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
