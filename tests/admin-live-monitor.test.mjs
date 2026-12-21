import test from 'node:test';
import assert from 'node:assert/strict';
import { createLiveMonitor } from '../admin-auth/live-monitor.mjs';
import { canonicalHome } from '../src/data/canonical.mjs';

test('public health and private Cloudflare deployment status reflect provider data and use bounded caching',async()=>{
  const calls=[];
  const version='00000000-0000-4000-8000-000000000001';
  const deployment='00000000-0000-4000-8000-000000000002';
  let publicDown=false;
  const network=async(url,options)=>{
    calls.push({url,options});
    if(url.startsWith('https://api.cloudflare.com/')){
      assert.equal(options.headers.Authorization,'Bearer fixture-token');
      return Response.json({success:true,result:{deployments:[{id:deployment,created_on:'2026-12-21T16:00:00Z',versions:[{version_id:version,percentage:100}]}]}});
    }
    assert.equal(options.headers,undefined);
    return new Response('<link rel="canonical" href="'+canonicalHome+'">',{status:publicDown?503:200});
  };
  const monitor=createLiveMonitor(network);
  const now=Date.parse('2026-12-21T18:00:00Z');
  const env={CLOUDFLARE_MONITOR_ACCOUNT:'1'.repeat(32),CLOUDFLARE_MONITOR_TOKEN:'fixture-token'};
  const baseline=await monitor({},now);
  assert.deepEqual(baseline.deployments.map(item=>item.state),['unconfigured','unconfigured']);
  assert.ok(baseline.health.every(item=>item.canonicalVerified&&item.status===200&&item.lastSuccessfulCheck===baseline.checkedAt));
  const first=await monitor(env,now+1);
  assert.deepEqual(first.deployments.map(item=>item.versions[0].traffic),[100,100]);
  assert.ok(!JSON.stringify(first).includes('fixture-token'));
  assert.equal(calls.length,6);
  assert.equal(await monitor(env,now+100),first);
  publicDown=true;
  const failure=await monitor(env,now+61000);
  assert.ok(failure.health.every(item=>item.state==='failed'&&item.status===503&&item.lastSuccessfulCheck===first.checkedAt));
  assert.ok(calls.every(call=>call.options.redirect==='error'));
});

test('a blocked Worker probe reports independent GitHub evidence with the original timestamp',async()=>{
  const now=Date.parse('2026-12-21T18:00:00Z');
  const yesterday='2026-12-20T18:00:00.000Z';
  const mirror='https://portfolio.musstafashah.workers.dev/';
  const network=async(url,options)=>{
    assert.equal(options.redirect,'error');
    assert.equal(options.headers,undefined);
    if(url===mirror)return new Response('error code: 1042',{status:404});
    if(url===canonicalHome)return new Response('<link rel="canonical" href="'+canonicalHome+'">');
    assert.equal(url,new URL('portfolio-health.json',canonicalHome).href);
    return Response.json({checkedAt:yesterday,health:[{url:canonicalHome,status:200,canonicalVerified:true},
      {url:mirror,status:200,canonicalVerified:true}]});
  };
  const monitor=createLiveMonitor(network);
  const result=await monitor({},now);
  assert.equal(result.health[1].state,'unavailable');
  assert.equal(result.health[1].status,null);
  assert.equal(result.health[1].lastSuccessfulCheck,null);
  assert.deepEqual(result.health[1].external,{source:'GitHub Actions',checkedAt:yesterday,status:200,canonicalVerified:true});
  assert.equal((await monitor({},now+48*3600000)).health[1].external,undefined);
});
