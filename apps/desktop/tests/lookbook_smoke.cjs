'use strict';
// Run with PLAYWRIGHT and CHROME if Chromium is not installed in this package.
// Everything runs in an ephemeral browser profile, with remote requests blocked.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {styles,chapters}=require('../renderer/js/shell_loom_catalog');
const local=name=>pathToFileURL(path.resolve(__dirname,'../renderer',name)).href;
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME});
  try{
    const errors=[];
    const page=await browser.newPage({viewport:{width:1270,height:844}});
    page.setDefaultTimeout(6500);
    page.on('pageerror',error=>errors.push(error.message));
    await page.route(/^https?:/,route=>route.abort());
    const ui=s=>page.locator('.lb '+s);
    const snap=async name=>{
      if(!process.env.LOOKBOOK_SCREEN)return;
      await page.mouse.move(1,1);
      await page.waitForTimeout(350);
      await page.screenshot({path:path.join(process.env.LOOKBOOK_SCREEN,name+'.png')});
    };
    const grid=ui('.lb-entry');
    const search=ui('[data-search=book]');
    const current=()=>ui('#chosen [data-do=view]').getAttribute('data-id');
    const fits=()=>page.evaluate(()=>['.lb','.lb-head','.lb-main','.lb-tools','.lb-scroll','.lb-footer']
      .every(sel=>{const el=document.querySelector(sel);return el.scrollWidth<=el.clientWidth+1;}));
    await page.goto(local('studio.html')+'?view=book');
    assert.equal(await grid.count(),styles.length);
    assert.equal(await ui('[data-category]').count(),chapters.length+2);
    const prior=await current();
    await snap('Look-Book');
    for(const width of [320,390,600,700,790,791,850,1300]){
      await page.setViewportSize({width,height:785});
      assert(await fits(),'Overflow at '+width);
      if(width<=790){
        for(const sel of ['#group','#kind','#lb-character'])assert((await ui(sel).boundingBox()).width>80);
      }
      if(width===390){
        await snap('Phone');
        assert.equal(await ui('#group optgroup option').count(),chapters.length);
        await ui('#group').selectOption('Boa Hancock studies');
        assert.equal(await grid.count(),styles.filter(r=>r[3]==='Boa Hancock studies').length);
        await ui('#group').selectOption('');
      }
    }
    await ui('[data-category="One Piece films"]').click();
    assert.equal(await grid.count(),styles.filter(r=>r[3]==='One Piece films').length);
    await ui('[data-category=""]').click();
    await page.keyboard.press('/');
    assert(await search.evaluate(el=>document.activeElement===el));
    await search.fill('B40');
    assert.equal(await grid.first().getAttribute('data-entry'),'B40');
    await ui('[data-lb=save][data-id=B40]').click();
    assert.equal(await current(),prior);
    await page.keyboard.press('Escape');
    assert.equal(await grid.count(),styles.length);
    await ui('[data-lb=save][data-id=R08]').click();
    await ui('.lb-saved').click();
    assert.equal(await grid.count(),2);
    await ui('[data-lb=sheets]').click();
    await snap('Sheets');
    await ui('[data-id=B40].lb-preview').click();
    await snap('Jade-preview');
    await page.keyboard.press('ArrowRight');
    assert.equal(await ui('.lb-detail [data-do=choose]').getAttribute('data-id'),'R08');
    await page.keyboard.press('ArrowLeft');
    await ui('[data-lb=zoom]').click();
    assert(await ui('.lb-enlarge').evaluate(el=>el.scrollWidth>el.clientWidth));
    await page.keyboard.press('Escape');
    assert(!await ui('.lb-detail').isVisible());
    assert(await grid.first().isVisible());
    await ui('.lb-entry [data-do=choose][data-id=B40]').click();
    assert.equal(await current(),'B40');
    await ui('[data-do=sheet]').click();
    assert.equal(await page.textContent('#title'),'Turnaround');
    assert(!await page.locator('#stage').evaluate(el=>el.inert));
    await page.reload();
    assert.equal(await current(),'B40');
    assert.equal(await ui('[data-lb=sheets]').getAttribute('aria-pressed'),'true');
    await ui('.lb-saved').click();
    assert.equal(await grid.count(),2);
    await ui('.lb-entry [data-lb=save]').first().click();
    assert.equal(await grid.count(),1);
    await search.fill('Nonexistent character 000');
    await ui('[data-lb=reset]').click();
    assert.equal(await grid.count(),styles.length);
    await ui('[data-lb=portraits]').click();
    await ui('#lb-character').selectOption('Boa Hancock');
    await ui('#kind').selectOption('Turnaround');
    assert(await grid.count()>0);
    await ui('[data-lb=exit]').click();
    assert(!await page.locator('#panel').isVisible());

    await page.goto(local('atelier.html'));
    await page.fill('[data-field=name]','Test character');
    const browse=page.locator('[data-browse]');
    const stage=page.locator('[data-field=stage]');
    const former=await stage.inputValue();
    await browse.click();
    await ui('[data-lb=exit]').click();
    assert.equal(await stage.inputValue(),former);
    await browse.click();
    await snap('Planner');
    await search.fill('jade lotus');
    await ui('.lb-preview').first().click();
    await ui('.lb-detail [data-do=choose]').click();
    assert.equal(await stage.inputValue(),former);
    await ui('#chosen [data-do=sheet]').click();
    assert.equal(await stage.inputValue(),'style');
    assert.equal(await page.inputValue('[data-field=ref]'),'B40');
    assert.equal(await page.inputValue('[data-field=name]'),'Test character');
    assert.deepEqual(errors,[]);
    console.log('PASS Look Book views, navigation, bookmarks, draft choices, planner and responsive layout.');
  }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
