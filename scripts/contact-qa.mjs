import assert from 'node:assert/strict';
import { chromium } from '/tmp/portfolio-qa/node_modules/playwright/index.mjs';
import { originalContact, validateContact } from '../admin-auth/contact.mjs';
import { professionalIdentity } from '../src/data/profile.ts';
const base='http://127.0.0.1:4321'+(process.env.PORTFOLIO_HOST==='cloudflare'?'/':'/Portfolio/');
const expected=Object.fromEntries(validateContact(originalContact).map(({id,value})=>[id,value]));
expected.email='mailto:'+professionalIdentity.email;
assert.equal(expected.whatsapp,'https://wa.me/'+professionalIdentity.phone.slice(1));
const browser=await chromium.launch();
try{
 for(const width of [320,390,1440]){
  for(const colorScheme of ['dark','light']){
   const context=await browser.newContext({viewport:{width,height:900},colorScheme,reducedMotion:'reduce'});
   try{
    const page=await context.newPage();
    assert.ok((await page.goto(base+'contact/',{waitUntil:'load'})).ok());
    await page.locator('html.controls-ready').waitFor({state:'attached'});
    const main=page.locator('main');
    const links=await main.locator('a[href]').evaluateAll(nodes=>nodes.map(a=>({href:a.getAttribute('href'),target:a.target,rel:a.rel,label:a.textContent.trim(),height:a.getBoundingClientRect().height})));
    assert.equal(links.length,10);
    for(const id of ['email','whatsapp','github','linkedin','x','instagram','facebook','tiktok','wechat','discord']){
     const link=links.find(a=>a.href===expected[id]);
     assert.ok(link,id+' missing or mismatched');
     assert.ok(link.label,id+' missing visible label');
     assert.ok(link.height>=44,id+' small tap target');
     if(id!=='email'){
      assert.equal(link.target,'_blank',id);
      assert.ok(link.rel.split(/\s+/).includes('noopener'),id);
      assert.ok(link.rel.split(/\s+/).includes('noreferrer'),id);
     }
    }
    assert.ok(await main.getByText(professionalIdentity.location,{exact:true}).isVisible());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await main.focus();
    for(let i=0;i<10;i++){
     await page.keyboard.press('Tab');
     assert.ok(await page.evaluate(()=>document.activeElement.matches('main a:focus-visible')),'keyboard contact '+i);
    }
    assert.ok((await page.goto(base+'cv/',{waitUntil:'load'})).ok());
    for(const id of ['email','github','linkedin'])assert.ok(await page.locator('main a').evaluateAll((nodes,href)=>nodes.some(a=>a.getAttribute('href')===href),expected[id]),'CV '+id);
    console.log('TASK100_PASS',width,colorScheme,'10 channels');
   }finally{await context.close()}
  }
 }
}finally{await browser.close()}
