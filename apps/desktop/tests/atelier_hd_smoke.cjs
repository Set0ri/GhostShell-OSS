'use strict';
// Optional production test. Only a new temporary project is approved.
// The local artwork, production reports, pack directories and user profile remain read-only.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const {build}=require('../../../tools/atelier/build.cjs');

async function run(){
  const root=path.resolve(__dirname,'../../..');
  const source=path.join(root,'output/HD24/brio');
  const work=fs.mkdtempSync(path.join(os.tmpdir(),'atelier-brio-'));
  console.log('Isolated HD24 test',work);
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME});
  try{
    const page=await browser.newPage({viewport:{width:1240,height:810},acceptDownloads:true});
    const errors=[];
    page.on('pageerror',err=>errors.push(err));
    await page.route(/^https?:/,r=>r.abort());
    const act=k=>page.locator('#contents [data-do="'+k+'"]').first().click();
    const see=k=>page.locator('#'+k+' .handle').click();
    const set=(key,v)=>page.selectOption('#'+key,v);
    async function download(k,name){
      const [file]=await Promise.all([page.waitForEvent('download'),act(k)]);
      const dest=path.join(work,name);
      await file.saveAs(dest);
      execFileSync('unzip',['-t',dest]);
      return dest;
    }
    await page.goto(pathToFileURL(path.join(root,'apps/desktop/renderer/studio.html')).href+'?shell=R22');
    await see('review');
    await page.waitForFunction(()=>document.querySelector('#contents .full img')?.naturalWidth>0);
    await act('approve');
    await act('loom');
    await set('scope','one');
    await set('action','walk');
    await set('finish','stabilized');
    const kit=await download('kit','kit.zip');
    execFileSync('unzip',['-q',kit,'-d',work]);
    const plan=JSON.parse(fs.readFileSync(path.join(work,'plan.json')));
    assert.equal(plan.actions.length,1);
    assert.equal(plan.actions[0].count,24);
    assert.equal(plan.actions[0].outputSize,1440);
    for(const file of ['Sources/approved.png','HD/Sources/walk-01.png','HD/Sources/walk-01.txt']){
      fs.copyFileSync(path.join(source,file),path.join(work,file));
    }
    const render=await build(work);
    await page.setInputFiles('#take',['gif','webp','json'].map(s=>path.join(render,'takes/walk.'+s)));
    await page.waitForSelector('#checkResult button');
    await act('review');
    await page.waitForFunction(()=>document.querySelectorAll('.compare img').length===2&&
      [...document.querySelectorAll('.compare img')].every(img=>img.naturalWidth===1440&&img.naturalHeight===1440));
    await act('background');
    await act('mirror');
    await page.click('#inspection summary');
    await page.waitForFunction(()=>document.querySelector('#currentNo')?.textContent.includes('1'));
    for(const id of ['#stillFrame','#oppositeFrame']){
      assert(await page.locator(id).evaluate(canvas=>canvas.width===1440&&canvas.height===1440&&
        canvas.getContext('2d').getImageData(0,0,1440,1440).data.some(x=>x)));
    }
    await act('mark');
    await page.locator('#seek').press('End');
    await page.click('[data-do=mark][data-id=R]');
    assert.equal(await page.inputValue('#contacts'),'L1 R24');
    await page.click('#inspection summary');
    // Exercise the approval UI with test annotations. No production signoff is written.
    await page.fill('#contacts','L1 L13');
    await act('sign');
    assert.match(await page.innerText('#toast'),/Alternate/);
    await page.fill('#contacts','L1 R13');
    await set('heading','right');
    await act('sign');
    assert.match(await page.innerText('#toast'),/mismatch/);
    await set('heading','left');
    await act('sign');
    await act('binder');
    await page.fill('[data-meta=author]','Isolated QA');
    assert.equal(await page.locator('[data-meta=sequences]').count(),0,'sequences belong to full editions');
    await act('review');
    await act('graduate');
    await page.reload();
    await see('binder');
    const zip=await download('zip','update.zip');
    assert.deepEqual(JSON.parse(execFileSync('unzip',['-p',zip,'sequences.json'])),[]);
    for(const file of ['walk.webp','walk.gif']){
      const bytes=fs.readFileSync(path.join(render,'takes',file));
      assert.deepEqual(execFileSync('unzip',['-p',zip,'action/'+file],{maxBuffer:bytes.length+1}),bytes);
    }
    await page.fill('[data-meta=name]','Changed');
    assert(await page.locator('[data-do=zip]').isDisabled());
    assert.deepEqual(errors,[]);
    console.log('PASS drawing kit, Brio walk HD24, stabilization, review gates, ZIP integrity and invalidation.');
  }finally{
    await browser.close();
  }
}
run().catch(err=>{console.error(err);process.exitCode=1;});
