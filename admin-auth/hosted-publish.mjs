import {originalCv,validateCv} from './cv.mjs';
import {commitPublish,readSource,replaceNarrative} from './publish.mjs';

const repository='mustafa-shah-tech/Portfolio';
const api='https://api.github.com/repos/'+repository;
const repositoryUrl='https://github.com/'+repository;
const sha=/^[a-f0-9]{40}$/;
const reviewId=/^[a-f0-9]{64}$/;
const branchFor=id=>{
  if(!reviewId.test(id))throw Error('Invalid review ID');
  return 'portfolio-admin/cv-'+id.slice(0,32);
};

export async function github(network,credential,path,{method='GET',body}={}) {
  const response=await network(api+path,{
    method,redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{Authorization:'Bearer '+credential,'User-Agent':'Portfolio-admin',Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{body:JSON.stringify(body)}:{}),
  });
  if(!response.ok)throw Error('GitHub returned HTTP '+response.status);
  return response.json();
}

export async function mainHead(network,credential) {
  const data=await github(network,credential,'/git/ref/heads/main');
  if(data.ref!=='refs/heads/main'||data.object?.type!=='commit'||!sha.test(data.object.sha))throw Error('Invalid main branch reference');
  return data.object.sha;
}

export function pullRequest(data,branch) {
  if(!Number.isSafeInteger(data.number)||data.number<=0||data.head?.ref!==branch||data.base?.ref!=='main'||
    data.base?.repo?.full_name!==repository||data.head?.repo?.full_name!==repository||!sha.test(data.head.sha))throw Error('Unexpected pull request');
  return {number:data.number,headSha:data.head.sha,url:`${repositoryUrl}/pull/${data.number}`,merged:data.merged===true,
    mergedSha:sha.test(data.merge_commit_sha||'')?data.merge_commit_sha:null,state:data.state==='open'?'open':'closed'};
}

export async function readPullRequest(network,credential,number,branch) {
  if(!Number.isSafeInteger(number)||number<1)throw Error('Invalid pull request number');
  return pullRequest(await github(network,credential,'/pulls/'+number),branch);
}

export async function reviewHostedPublish({network,credential,draft,previous}) {
  const base=await mainHead(network,credential);
  const current=await readSource(network,credential,base);
  if(previous){
    const pull=await readPullRequest(network,credential,previous.pull_request,branchFor(previous.id));
    const previousReview=JSON.parse(previous.payload);
    if(!pull.merged||previousReview.after!==current.source)throw Error('The approved version is not current');
    return {kind:'rollback',base,sha:current.sha,before:current.source,after:previousReview.before,
      previous:previousReview.expected,expected:previousReview.previous};
  }
  const after=replaceNarrative(current.source,originalCv,draft);
  if(after===current.source)throw Error('No changes');
  return {kind:'publish',base,sha:current.sha,before:current.source,after,previous:originalCv,expected:validateCv(draft)};
}

export async function submitHostedPublish({sql,network,credential,subject,id,revision,review,now}) {
  const branch=branchFor(id);
  const created=await sql(`INSERT INTO hosted_publications(id,subject,revision,kind,state,payload,created)
    VALUES(?,?,?,?,'pending',?,?) ON CONFLICT DO NOTHING RETURNING id`,id,subject,revision,review.kind,JSON.stringify(review),now).first();
  if(!created)return {status:409,message:'This draft revision already has a publication or rollback attempt. Check deployment records.'};
  let started=false;
  try {
    if(await mainHead(network,credential)!==review.base)throw Error('Main changed');
    const current=await readSource(network,credential,review.base);
    if(current.sha!==review.sha||current.source!==review.before)throw Error('Reviewed content changed');
    started=true;
    const ref=await github(network,credential,'/git/refs',{method:'POST',body:{ref:'refs/heads/'+branch,sha:review.base}});
    if(ref.ref!=='refs/heads/'+branch||ref.object?.sha!==review.base)throw Error('Unexpected branch');
    const committing=await commitPublish(network,credential,review,{branch,baseRef:review.base});
    if(await mainHead(network,credential)!==review.base)throw Error('Main changed before opening pull request');
    const title=review.kind==='rollback'?'Roll back reviewed CV narrative':'Publish reviewed CV narrative';
    const data=await github(network,credential,'/pulls',{method:'POST',body:{base:'main',head:branch,title,body:'The portfolio owner approved the reviewed CV narrative changes in the admin portal.'}});
    const pull=pullRequest(data,branch);
    if(pull.headSha!==committing.commit||pull.state!=='open'||pull.merged)throw Error('Unexpected pull request head');
    await sql("UPDATE hosted_publications SET state='submitted',pull_request=?,head_sha=? WHERE id=? AND subject=?",pull.number,pull.headSha,id,subject).run();
    return {status:201,pullRequestUrl:pull.url,commit:pull.headSha,message:'Pull request created. GitHub Actions and deployment are pending.'};
  }catch{
    await sql('UPDATE hosted_publications SET state=? WHERE id=? AND subject=?',started?'uncertain':'failed',id,subject).run();
    return {status:409,message:started?'GitHub confirmation is unavailable. Check deployment records before trying again.':'The repository changed or could not be reached. Review the draft again.'};
  }
}

const briefWorkflow=run=>({status:run.status,conclusion:run.conclusion,url:repositoryUrl+'/actions/runs/'+run.id});
const publicCv={github:'https://mustafa-shah-tech.github.io/Portfolio/cv/',cloudflare:'https://portfolio.musstafashah.workers.dev/cv/'};
const plainHtml=html=>html.replaceAll('&amp;','&').replaceAll('&lt;','<').replaceAll('&gt;','>').replace(/&#39;|&#x27;|&apos;/gi,"'").replaceAll('&quot;','"');

async function publicContentStatus(network,expected) {
  return Object.fromEntries(await Promise.all(Object.entries(publicCv).map(async([host,url])=>{
    try{
      const response=await network(url,{redirect:'error',signal:AbortSignal.timeout(10000)});
      const html=plainHtml(await response.text());
      return [host,response.ok&&html.includes(expected.summary)&&html.includes(expected.developmentNote)?'verified':'pending'];
    }catch{return [host,'unavailable'];}
  })));
}

export async function hostedPublicationStatus({sql,network,credential,subject,now,audit}) {
  const row=await sql('SELECT * FROM hosted_publications WHERE subject=? ORDER BY created DESC,rowid DESC LIMIT 1',subject).first();
  if(!row)return null;
  const prior=await sql('SELECT pull_request,verified_sha,verified FROM hosted_publications WHERE subject=? AND id<>? AND verified IS NOT NULL ORDER BY verified DESC LIMIT 1',subject,row.id).first();
  const branch=branchFor(row.id);
  const result={state:row.state,created:row.created,branchUrl:repositoryUrl+'/tree/'+branch,verified:row.verified||null,
    previous:prior?{commit:prior.verified_sha,verified:prior.verified,pullRequestUrl:repositoryUrl+'/pull/'+prior.pull_request}:null};
  async function noteOutcome(value,event,status){
    if(!audit)return;
    const claimed=await sql('UPDATE hosted_publications SET outcome=? WHERE id=? AND subject=? AND COALESCE(outcome,\'\')<>? RETURNING id',value,row.id,subject,value).first();
    if(!claimed)return;
    try{await audit(event,status);}
    catch{await sql('UPDATE hosted_publications SET outcome=NULL WHERE id=? AND subject=? AND outcome=?',row.id,subject,value).run();}
  }
  if(!credential)return result;
  try {
    let pull;
    if(row.pull_request)pull=await readPullRequest(network,credential,row.pull_request,branch);
    else if(row.state==='uncertain'||row.state==='pending'){
      const query=new URLSearchParams({state:'all',head:`mustafa-shah-tech:${branch}`,base:'main'});
      const matches=await github(network,credential,'/pulls?'+query);
      if(!Array.isArray(matches)||matches.length!==1)return result;
      pull=await readPullRequest(network,credential,matches[0].number,branch);
      const observed=await readSource(network,credential,pull.headSha);
      if(observed.source!==JSON.parse(row.payload).after)return result;
      await sql("UPDATE hosted_publications SET state='submitted',pull_request=?,head_sha=? WHERE id=? AND subject=?",pull.number,pull.headSha,row.id,subject).run();
      result.state='submitted';
    }else return result;
    result.pullRequestUrl=pull.url;
    result.commit=pull.merged&&pull.mergedSha?pull.mergedSha:pull.headSha;
    result.pullRequest=pull.merged?'merged':pull.state;
    const review=JSON.parse(row.payload);
    const runs=await github(network,credential,'/actions/workflows/deploy.yml/runs?head_sha='+result.commit+'&per_page=5');
    const workflow=runs.workflow_runs?.find(run=>run.head_sha===result.commit&&run.head_branch===(pull.merged?'main':branch)&&Number.isSafeInteger(run.id)&&run.id>0);
    result.workflow=workflow?briefWorkflow(workflow):null;
    if(workflow?.status==='completed'&&workflow.conclusion!=='success'){
      if(pull.merged)await noteOutcome('failed:'+workflow.id,'deployment:failed',502);
      const jobs=await github(network,credential,'/actions/runs/'+workflow.id+'/jobs?per_page=50');
      result.workflow.failedJobs=Array.isArray(jobs.jobs)?jobs.jobs.filter(job=>job.conclusion==='failure'||job.conclusion==='timed_out')
        .map(job=>({name:String(job.name).slice(0,150),conclusion:job.conclusion})):[];
    }
    if(pull.merged&&pull.mergedSha){
      result.rollbackAvailable=(await readSource(network,credential)).source===review.after;
      if(workflow?.status==='completed'&&workflow.conclusion==='success'){
        result.public=await publicContentStatus(network,review.expected);
        if(Object.values(result.public).every(status=>status==='verified')){
          await sql('UPDATE hosted_publications SET verified=COALESCE(verified,?),verified_sha=? WHERE id=? AND subject=?',now,pull.mergedSha,row.id,subject).run();
          await noteOutcome('verified:'+pull.mergedSha,'deployment:verified',200);
          result.verified=row.verified||now;
        }
      }
    }
  }catch{result.upstreamUnavailable=true;}
  return result;
}
