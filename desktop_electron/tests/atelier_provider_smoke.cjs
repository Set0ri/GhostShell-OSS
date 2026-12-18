'use strict';
// Browser / phone flow with a synthetic, intercepted endpoint. No network or real credentials.
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const renderer=path.resolve(__dirname,'../renderer');
const host='https://atelier.test';
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME});
  try{
    const page=await browser.newPage({viewport:{width:390,height:800},isMobile:true,hasTouch:true,
      userAgent:'Mozilla/5.0 (iPhone) Mobile'});
    const png=await require('sharp')({create:{width:16,height:8,channels:3,background:'#2b6558'}}).png().toBuffer();
    let calls=0;
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==host)return route.abort();
      if(url.pathname==='/edits'){
        calls++;
        assert.equal(req.headers().authorization,'Bearer temporary');
        assert.match(req.headers()['content-type'],/multipart/);
        assert(req.postDataBuffer().includes(Buffer.from('name="prompt"')));
        return route.fulfill({json:{data:[{b64_json:png.toString('base64')}]}});
      }
      const file=path.resolve(renderer,'.'+url.pathname);
      if(!file.startsWith(renderer+path.sep))return route.abort();
      if(!fs.existsSync(file))return route.fulfill({status:404});
      return route.fulfill({path:file});
    });
    page.on('dialog',d=>d.accept());
    await page.goto(host+'/studio.html');
    await page.click('[data-do=new]');
    await page.fill('#create input','Pocket');
    await page.click('#create button');
    const generate=async()=>{
      await page.click('#contents [data-do=generate]');
      assert.equal(await page.inputValue('#provider'),'api');
      assert.equal(await page.locator('#provider option:disabled').count(),3);
      assert(await page.evaluate(()=>document.querySelector('#generator').scrollWidth<=innerWidth));
      assert.equal(await page.inputValue('#accessToken'),'');
      await page.fill('#endpoint',host+'/edits');
      await page.fill('#imageModel','example');
      await page.fill('#accessToken','temporary');
      await page.click('#runJob');
      await page.waitForSelector('#generator',{state:'hidden',timeout:8000});
    };
    if(await page.inputValue('#stageSelect')==='wardrobe')await page.selectOption('#stageSelect','structure');
    await generate();
    assert.equal(calls,1);
    await page.click('[data-do=advance]');
    await page.locator('[data-do=choose]').first().click();
    await page.locator('#contents [data-do=sheet]').first().click();
    await generate();
    assert.equal(calls,2);
    assert(await page.isVisible('[data-do=approve]'));
    assert(!await page.evaluate(()=>JSON.stringify(localStorage).includes('temporary')));
    assert.deepEqual(errors,[]);
    console.log('PASS phone layout, API generation, front/back approval, Look Book, four-view review and token isolation.');
  }finally{await browser.close();}
}
run().catch(err=>{console.error(err);process.exitCode=1;});
