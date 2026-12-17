import assert from 'node:assert/strict';
import { chromium } from '/tmp/portfolio-qa/node_modules/playwright/index.mjs';
const base='http://127.0.0.1:4321'+(process.env.PORTFOLIO_HOST==='cloudflare'?'/':'/Portfolio/');
const browser=await chromium.launch();
try{
 for(const width of [320,390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  try{
   const page=await context.newPage();
   const open=async(slug,form)=>{
    await page.goto(base+'projects/'+slug+'/',{waitUntil:'load'});
    await page.locator(form).waitFor({state:'visible'});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),slug+' overflow');
   };
   await open('khaata','[data-ledger-form]');
   const ledger=page.locator('[data-ledger-form]');
   const description=ledger.locator('[name=description]'),amount=ledger.locator('[name=amount]');
   await description.fill('Sample test');await amount.fill('0.01');
   await ledger.getByRole('button',{name:'Add transaction'}).click();
   assert.equal(await page.locator('[data-net]').textContent(),'PKR 3,374.51');
   await page.getByRole('button',{name:'Remove Sample test',exact:true}).click();
   assert.equal(await page.locator('[data-net]').textContent(),'PKR 3,374.50');
   await description.fill('Zero');await amount.fill('0');await ledger.getByRole('button',{name:'Add transaction'}).click();
   assert.equal(await amount.evaluate(e=>e.validity.valid),false);
   await ledger.getByRole('button',{name:'Restore sample'}).click();
   assert.equal(await page.locator('[data-ledger-rows] li').count(),2);
   await ledger.evaluate(f=>{for(let i=0;i<99;i++){f.elements.description.value='Bounded sample';f.elements.amount.value='1';f.requestSubmit();}});
   assert.equal(await page.locator('[data-ledger-rows] li').count(),100);
   assert.match(await page.locator('[data-ledger-status]').textContent(),/limited to 100/);
   await open('devtoolbox','[data-json-form]');
   const json=page.locator('[data-json-form]'),source=page.locator('#json-source'),output=page.locator('#json-output');
   await source.fill('{"n":9007199254740993,"n":2}');
   await json.getByRole('button',{name:'Format',exact:true}).click();
   assert.match(await output.inputValue(),/9007199254740993/);
   await json.getByRole('button',{name:'Minify',exact:true}).click();
   assert.equal(await output.inputValue(),'{"n":9007199254740993,"n":2}');
   await source.fill('{bad');await json.getByRole('button',{name:'Validate',exact:true}).click();
   assert.equal(await source.getAttribute('aria-invalid'),'true');
   await json.evaluate(f=>{f.elements.source.value=' '.repeat(20001);f.dispatchEvent(new SubmitEvent('submit',{cancelable:true}));});
   assert.match(await page.locator('[data-json-status]').textContent(),/20,000/);
   await json.getByRole('button',{name:'Restore sample'}).click();
   assert.match(await output.inputValue(),/DevToolbox/);
   await open('student-finance-and-scholarship','[data-repayment-form]');
   const loan=page.locator('[data-repayment-form]'),values=page.locator('[data-repayment-results] dd');
   await loan.locator('[name=principal]').fill('120000');
   await loan.locator('[name=rate]').fill('0');
   await loan.locator('[name=years]').fill('1');
   await loan.getByRole('button',{name:'Calculate repayment'}).click();
   assert.deepEqual(await values.allTextContents(),['PKR 10,000','PKR 0','PKR 120,000']);
   await loan.evaluate(f=>{f.elements.principal.value='1';f.dispatchEvent(new SubmitEvent('submit',{cancelable:true}));});
   assert.deepEqual(await values.allTextContents(),['—','—','—']);
   assert.match(await page.locator('[data-repayment-status]').textContent(),/within the stated limits/);
   await loan.getByRole('button',{name:'Restore sample'}).click();
   assert.match(await page.locator('[data-repayment-status]').textContent(),/Sample restored/);
   console.log('TASK98_PASS',width,'ledger JSON repayment');
  }finally{await context.close()}
 }
}finally{await browser.close()}
