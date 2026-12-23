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
    // Optionally exercise the entire handoff with the geometric test kit
    // from tools/atelier/tests/run-smoke.cjs, never a production character.
    const kit=process.env.ATELIER_RUN_FIXTURE;
    const fixture=kit?[null,null,'Sources/approved.png','HD/Sources/run-keys.png','HD/Sources/run-breakdowns.png'].map(f=>f&&fs.readFileSync(path.join(kit,f))):[];
    let calls=0,ideas,rounds=0,variations,retry=false;
    const errors=[];
    page.setDefaultTimeout(7000);
    const shot=async name=>{
      if(!process.env.ATELIER_SCREEN)return;
      await page.waitForTimeout(175);
      await page.screenshot({path:path.join(process.env.ATELIER_SCREEN,name+'.png')});
    };
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==host)return route.abort();
      if(url.pathname==='/edits'){
        assert.equal(req.headers().authorization,'Bearer temporary');
        assert.match(req.headers()['content-type'],/multipart/);
        assert(req.postDataBuffer().includes(Buffer.from('name="prompt"')));
        const data=req.postDataBuffer();
        if(data.includes(Buffer.from('silver leaves'))&&!retry){
          retry=true;
          return route.fulfill({status:503});
        }
        if(data.includes(Buffer.from('cooler backgrounds'))){
          assert(data.includes(ideas));
          assert(!data.includes(Buffer.from('Draw exactly 5 new variations')));
          return route.fulfill({json:{data:[{b64_json:ideas.toString('base64')}]}});
        }
        if(data.includes(Buffer.from('Draw exactly 5 new variations'))){
          rounds++;
          const [design,note]=[['04','canvas satchel'],['02','smaller buckle'],['01','golden sprout'],['03','silver leaves']][rounds-1];
          assert(data.includes(Buffer.from(note)));
          assert(data.includes(Buffer.from('Use only Design '+design+', the single')));
          assert(!data.includes(Buffer.from(rounds===1?'wider bow':'canvas satchel')));
          const start=data.indexOf(Buffer.from([137,80,78,71,13,10,26,10]));
          assert(start>0);
          assert.equal(data.readUInt32BE(start+16),300);
          assert.equal(data.readUInt32BE(start+20),420);
          return route.fulfill({json:{data:[{b64_json:variations[(rounds-1)%variations.length].toString('base64')}]}});
        }
        calls++;
        if(calls===2){
          assert(data.includes(Buffer.from('round brass clasp')));
          assert(!data.includes(Buffer.from('smaller buckle')));
          assert(!data.includes(Buffer.from('canvas satchel')));
        }
        if(calls===3)assert(!req.postDataBuffer().includes(Buffer.from('round brass clasp')));
        if(calls===4){
          assert(req.postDataBuffer().includes(Buffer.from('Cell 4 — Lift the trailing heel')));
          assert(!req.postDataBuffer().includes(Buffer.from('Keep the support foot on the floor')));
        }
        if(calls===5){
          assert(req.postDataBuffer().includes(fixture[3]));
          assert(!req.postDataBuffer().includes(Buffer.from('Cell 4 — Lift the trailing heel')));
        }
        return route.fulfill({json:{data:[{b64_json:(calls===1?ideas:fixture[calls-1]||png).toString('base64')}]}});
      }
      const base=url.pathname.startsWith('/atelier/') ? path.resolve(renderer,'../../../atelier') : renderer;
      const file=path.resolve(base,'.'+(base===renderer?url.pathname:url.pathname.slice('/atelier'.length)));
      if(!file.startsWith(base+path.sep))return route.abort();
      // The public checkout omits the optional Look Book. Supply only the
      // missing style inputs to the intercepted drawing provider.
      if(req.resourceType()==='fetch' && url.pathname.startsWith('/studio/media/') && !fs.existsSync(file))
        return route.fulfill({contentType:'image/png',body:png});
      if(!fs.existsSync(file))return route.fulfill({status:404});
      return route.fulfill({path:file});
    });
    page.on('dialog',d=>d.accept());
    await page.goto(host+'/studio.html');
    const create=page.locator('.brand [data-do=new]');
    for(const width of [320,360,390,430,600,768,900,1200]){
      await page.setViewportSize({width,height:800});
      assert(await create.isVisible());
      assert.equal(await create.innerText(),'Create shell');
      assert(await page.locator('.brand').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Tray overflow at '+width);
      assert(await create.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth),'CTA clipped at '+width);
    }
    await shot('atelier-desktop');
    await page.setViewportSize({width:390,height:800});
    await shot('atelier-phone');
    await page.tap('#moreActions');
    assert(await page.isVisible('.topActions [data-do=book]'));
    await page.tap('#moreActions');
    await create.tap();
    await page.fill('#create input','Pocket');
    await page.fill('#create textarea','A curious woodland courier');
    await shot('atelier-intro');
    await page.click('#create button');
    assert.equal(await page.inputValue('#notes'),'A curious woodland courier');
    assert.equal(await page.locator('#creationSteps [aria-current=step]').getAttribute('data-id'),'wardrobe');
    await shot('atelier-phone-editor');
    // Use the placeholder icons at sheet resolution so cropping is measurable.
    const marks=await page.locator('.ideaSheet svg').evaluateAll(nodes=>nodes.map(node=>node.innerHTML));
    const fixtureSheet=icons=>require('sharp')(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 70" width="1500" height="420" stroke="#234b40" fill="none" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">
      <rect width="250" height="70" stroke="none" fill="white"/>${icons.map((v,i)=>`<g transform="translate(${i*50})">${v.replaceAll('var(--paper)','white').replaceAll('currentColor','#234b40')}</g>`).join('')}</svg>`)).png().toBuffer();
    ideas=await fixtureSheet(marks);
    variations=await Promise.all([2.3,1.4].map(r=>fixtureSheet(['#bcd69f','#9ad0b6','#cae3c5','#81beb3','#93b6a0'].map((color,i)=>
      marks[3].replace('#bfbae5',color)+`<g transform="translate(${i+1} 0) rotate(${i*4-7} 31 48)"><path d="M8 32l24 17"/><rect x="23" y="43" width="16" height="12" rx="3" fill="#efc189"/><path d="M23 46l8 3 8-3"/><circle cx="31" cy="49" r="${r}" fill="#ffde89"/></g>`))));
    variations.push(await fixtureSheet(['#efc189','#f5b57c','#fad982','#ffda89','#e79f64'].map((color,i)=>
      marks[0].replace('#b6d3af',color).replace('rotate(-7','rotate('+(i*4-10)))));
    await page.tap('#creationSteps [data-do=close]');
    assert.equal(await page.locator('#cards .flowNode').count(),7);
    assert.equal(await page.locator('.flowNode[data-state=current]').getAttribute('id'),'wardrobe');
    await shot('atelier-phone-graph');
    await page.setViewportSize({width:1200,height:800});
    await shot('atelier-desktop-graph');
    await page.setViewportSize({width:390,height:800});
    await page.tap('#wardrobe .nodeBody');
    const generate=async(inGraph=false)=>{
      await page.click(inGraph?'#branchGenerate':'#contents [data-do=generate]');
      if(inGraph){
        await page.waitForSelector('#branches[open] #generator[open]');
        assert(await page.isVisible('#branchViewport'));
        assert.match(await page.innerText('#jobScope'),/Sheet 01 · Design 01/);
        await shot('atelier-phone-provider');
        await page.setViewportSize({width:390,height:402});
        await page.focus('#accessToken');
        await page.waitForFunction(()=>document.querySelector('#branches').offsetHeight<=402);
        await shot('atelier-phone-provider-typing');
        await page.setViewportSize({width:390,height:800});
      }
      assert.equal(await page.inputValue('#provider'),'api');
      assert.equal(await page.locator('#provider option:disabled').count(),3);
      assert(await page.evaluate(()=>document.querySelector('#generator').scrollWidth<=innerWidth));
      assert.equal(await page.inputValue('#accessToken'),'');
      if(await page.isVisible('#jobPreset')){
        assert.match(await page.innerText('#jobPreset'),/atelier.test/);
        assert.equal(await page.inputValue('#imageModel'),'example');
      }else{
        await page.fill('#endpoint',host+'/edits');
        await page.fill('#imageModel','example');
      }
      await page.fill('#accessToken','temporary');
      await page.click('#runJob');
      await page.waitForSelector('#generator',{state:'hidden',timeout:8000});
      await page.waitForSelector('#taskSummary[data-state=done]');
    };
    await generate();
    assert.equal(await page.locator('[data-do=favorite]').count(),5);
    assert(await page.isDisabled('[data-do=concept]'));
    await shot('atelier-phone-choose');
    await page.tap('[data-do=favorite][data-id="4"]');
    await shot('atelier-phone-brainstorm');
    assert(await page.locator('#creationSteps').evaluate(el=>el.getBoundingClientRect().bottom===innerHeight&&el.getBoundingClientRect().top>=document.querySelector('#contents').getBoundingClientRect().bottom-1));
    await page.tap('[data-do=write]');
    await page.fill('#writingText','Keep the long ears and try a softer green.\n\nGive the little courier a canvas satchel with a brass button and a folded letter peeking out.');
    await shot('atelier-phone-feedback');
    await page.tap('[data-do=finishWriting]');
    await page.tap('[data-do=cycleDesign][data-id="1"]');
    assert.equal(await page.inputValue('#notes'),'');
    await page.fill('#notes','Try a wider bow');
    await page.tap('[data-do=cycleDesign][data-id="-1"]');
    assert.match(await page.inputValue('#notes'),/canvas satchel/);
    const first=await page.inputValue('#round');
    const touch=await page.context().newCDPSession(page);
    const hero=await page.locator('.choiceHero').boundingBox();
    const swipe=async(type,dx)=>touch.send('Input.dispatchTouchEvent',{type,
      touchPoints:type==='touchEnd'?[]:[{x:hero.x+hero.width/2+dx,y:hero.y+hero.height/2}]});
    await swipe('touchStart',55);
    await swipe('touchMove',-20);
    await swipe('touchEnd');
    assert.equal(await page.inputValue('#notes'),'Try a wider bow');
    await page.locator('.designRail [aria-pressed=true]').press('ArrowRight');
    assert.equal(await page.getAttribute('.designRail [aria-pressed=true]','data-id'),'1');
    await page.tap('[data-do=allDesigns]');
    assert(await page.isDisabled('[data-do=concept]'));
    await page.tap('[data-do=favorite][data-id="4"]');
    assert.match(await page.inputValue('#notes'),/canvas satchel/);
    await generate();
    assert.equal(rounds,1);
    assert.notEqual(await page.inputValue('#round'),first);
    assert.equal(await page.locator('#round option').count(),2);
    assert.equal(await page.inputValue('#stageSelect'),'wardrobe');
    assert(await page.isDisabled('[data-do=concept]'));
    assert.equal(await page.inputValue('#notes'),'');
    await shot('atelier-phone-round');
    await page.tap('.sourceNote summary');
    assert.match(await page.locator('.sourceNote[open]').innerText(),/canvas satchel/);
    assert.equal(await page.inputValue('#notes'),'');
    await page.tap('[data-do=favorite][data-id="2"]');
    await page.fill('#notes','Keep the mint ears. Try a smaller buckle on the satchel.');
    for(const width of [320,390,430,768,390]){
      await page.setViewportSize({width,height:800});
      assert(await page.locator('.explorer,.roundBar,.designActions,#contents').evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1)),'Brainstorm overflow at '+width);
    }
    await page.locator('#notes').blur();
    await shot('atelier-phone-variations');
    await page.setViewportSize({width:320,height:568});
    await shot('atelier-phone-small');
    assert(await page.locator('.designActions').evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('#creationSteps').getBoundingClientRect().top),'Variation actions out of view');
    await page.setViewportSize({width:390,height:800});
    await page.tap('#panel [data-do=layout]');
    for(const width of [320,390,1200]){
      await page.setViewportSize({width,height:800});
      assert(await page.locator('.brainstorm').evaluate(el=>el.lastElementChild.getBoundingClientRect().bottom<=el.getBoundingClientRect().bottom+1),'Thumbnails clipped at '+width);
    }
    await shot('atelier-desktop-variations');
    await page.tap('#panel [data-do=layout]');
    await page.setViewportSize({width:390,height:800});
    await generate();
    assert.equal(rounds,2);
    assert.equal(await page.locator('#round option').count(),3);
    const latest=await page.inputValue('#round');
    const treeButton='#contents [data-do=branches]';
    const variant=(sheet,n)=>'.branchSheet[data-number="'+sheet+'"] [data-design="'+n+'"]';
    await page.tap(treeButton);
    assert.equal(await page.locator('.branchVariants button').count(),15);
    await page.tap(variant(1,1));
    assert.equal(await page.inputValue('#branchFeedback'),'');
    const sprout='Give it a golden sprout. Keep the rosy cheeks and the tiny smile.';
    await page.fill('#branchFeedback',sprout);
    await shot('atelier-phone-compose');
    await page.tap(variant(1,4));
    assert.match(await page.inputValue('#branchFeedback'),/canvas satchel/);
    await page.tap(variant(1,1));
    assert.equal(await page.inputValue('#branchFeedback'),sprout);
    await page.tap('#branchExpand');
    await page.setViewportSize({width:390,height:402});
    await page.waitForFunction(()=>document.querySelector('#branches').offsetHeight<=402);
    await shot('atelier-phone-typing');
    assert(await page.locator('#branchFeedback').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
    await page.setViewportSize({width:390,height:800});
    await page.tap('#branchExpand');
    await page.tap('#branchGenerate');
    await page.waitForSelector('#branches #generator[open]');
    await page.tap('#jobPreset');
    assert(await page.isVisible('#endpoint'));
    await page.fill('#accessToken','do-not-keep');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#branches #generator',{state:'detached'});
    assert.equal(await page.inputValue('#accessToken'),'');
    assert.equal(await page.inputValue('#branchFeedback'),sprout);
    await generate(true);
    assert.equal(rounds,3);
    await page.waitForSelector('#branches[open] .freshSheet[data-number="4"]');
    await shot('atelier-phone-generated');
    assert.equal(await page.inputValue('#round'),latest);
    assert.equal(await page.inputValue('#branchFeedback'),'');
    assert.equal(await page.locator('.branchSheet[data-selected]').getAttribute('data-number'),'4');
    await page.tap(variant(1,1));
    assert.equal(await page.inputValue('#branchFeedback'),sprout);
    await page.tap('#branchClose');
    await page.waitForFunction(()=>document.querySelectorAll('#round option').length===4);
    assert.equal(await page.inputValue('#round'),latest);
    console.log('PASS inline graph feedback, keyboard, cancellation and generating from an earlier design.');
    await page.reload();
    assert.equal(await page.locator('.flowNode[data-state=current]').getAttribute('id'),'wardrobe');
    await page.tap('#wardrobe .nodeBranches');
    assert.equal(await page.locator('.branchVariants button').count(),20);
    assert.equal(await page.locator('.branchWires path').count(),3);
    await page.tap(variant(3,3));
    assert.equal(await page.locator('.branchWires [data-path]').count(),2);
    assert.equal(await page.locator(variant(1,4)).getAttribute('data-path'),'');
    assert.equal(await page.locator(variant(1,1)).getAttribute('data-path'),null);
    await page.tap('#branchFit');
    await shot('atelier-phone-overview');
    await page.tap(variant(2,2));
    assert.equal(await page.getAttribute('#branchFit','aria-pressed'),'false');
    await shot('atelier-phone-branches');
    assert(await page.locator('#branchViewport').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Wide mobile tree');
    assert(await page.locator('#branchSelection').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Branch controls clipped');
    await page.tap('#branchInspect');
    await shot('atelier-phone-compare');
    assert.deepEqual(await page.locator('.branchDrawing b').allTextContents(),['Design 04','Design 02']);
    assert.match(await page.innerText('#branchComparison p'),/canvas satchel/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#branchViewport',{state:'visible'});
    await page.setViewportSize({width:320,height:568});
    await shot('atelier-small-branches');
    await page.setViewportSize({width:1200,height:830});
    await page.locator('#branchInspect').blur();
    await page.waitForSelector('#branchTree:not(.stacked)');
    await shot('atelier-desktop-branches');
    const bounds=await page.locator('.branchSheet').evaluateAll(cards=>cards.map(c=>c.getBoundingClientRect().toJSON()));
    assert(bounds[3].right<bounds[1].left);
    assert(bounds[0].bottom<bounds[1].top&&bounds[1].bottom<bounds[2].top);
    await page.click('#branchInspect');
    await shot('atelier-desktop-compare');
    await page.click('#branchComparison button');
    assert.equal(await page.getAttribute(variant(1,4),'aria-pressed'),'true');
    await page.tap('.branchSheet[data-number="4"] [data-source-link]');
    assert.equal(await page.getAttribute(variant(1,1),'aria-pressed'),'true');
    await page.tap('#branchLocate');
    assert.equal(await page.getAttribute(variant(3,0),'aria-pressed'),'true');
    await page.tap(variant(4,3));
    await page.fill('#branchFeedback','Try silver leaves.');
    await page.press('#branchFeedback','Control+Enter');
    await page.waitForSelector('#jobPreset');
    await page.fill('#accessToken','temporary');
    await page.tap('#runJob');
    await page.waitForSelector('#taskSummary[data-state=failed]');
    await page.tap('#taskSummary');
    assert.match(await page.innerText('#taskList [data-state=failed]'),/503/);
    await page.tap('#closeTasks');
    assert.equal(await page.inputValue('#branchFeedback'),'Try silver leaves.');
    assert.equal(await page.inputValue('#accessToken'),'');
    assert.equal(await page.locator('.branchSheet').count(),4);
    await page.tap('#branchGenerate');
    await page.fill('#accessToken','temporary');
    await page.tap('#runJob');
    await page.waitForSelector('#branches[open] .freshSheet[data-number="5"]');
    assert.equal(await page.getAttribute(variant(4,3),'data-path'),'');
    assert.equal(await page.getAttribute(variant(1,1),'data-path'),'');
    assert.equal(rounds,4);
    await page.tap('#branchClose');
    await page.setViewportSize({width:390,height:800});
    await page.tap('#wardrobe .nodeBody');
    assert.equal(await page.inputValue('#round'),latest,'Browsing the graph must leave the draft alone');
    await page.tap(treeButton);
    await page.tap(variant(3,3));
    await page.tap('#branchCommit');
    assert.equal(await page.inputValue('#round'),latest);
    assert.equal(await page.locator('#round option').count(),5);
    console.log('PASS fork from an older design, path highlights, independent siblings and reopening from graph.');
    await page.tap('[data-do=parentDesign]');
    assert.equal(await page.getAttribute('[data-do=favorite][aria-pressed=true]','data-id'),'2');
    assert.match(await page.inputValue('#notes'),/smaller buckle/);
    await page.tap('[data-do=parentDesign]');
    assert.equal(await page.inputValue('#round'),first);
    assert.equal(await page.getAttribute('[data-do=favorite][aria-pressed=true]','data-id'),'4');
    assert.match(await page.inputValue('#notes'),/canvas satchel/);
    console.log('PASS two cropped variation rounds, swipe, sheet history and per-design feedback after reload.');
    await page.selectOption('#round',latest);
    await page.tap('[data-do=favorite][data-id="3"]');
    assert.equal(await page.inputValue('#notes'),'');
    await page.tap('[data-do=concept]');
    await page.tap('[data-do=write]');
    const feedback='Keep the round brass clasp.\n'+'Please preserve the folds on the back of the coat. '.repeat(30);
    await page.fill('#writingText',feedback);
    await page.setViewportSize({width:390,height:420});
    await page.waitForFunction(()=>document.querySelector('#writing').offsetHeight<=420);
    await shot('atelier-phone-writing');
    assert(await page.locator('#writingText').evaluate(el=>el.clientHeight>130));
    await page.tap('[data-do=finishWriting]');
    await page.setViewportSize({width:390,height:800});
    assert.equal(await page.inputValue('#notes'),feedback);
    await page.tap('#creationSteps [data-id=wardrobe]');
    assert.equal(await page.inputValue('#round'),latest);
    assert.equal(await page.inputValue('#notes'),'');
    await page.tap('#creationSteps [data-id=structure]');
    assert.equal(await page.inputValue('#notes'),feedback);
    await generate();
    assert.equal(await page.inputValue('#notes'),'');
    assert.equal(calls,2);
    assert.equal(await page.locator('.flowNode[data-state=current]').getAttribute('id'),'structure');
    await page.click('[data-do=advance]');
    await page.locator('[data-do=choose]').first().click();
    await page.locator('#contents [data-do=sheet]').first().click();
    await generate();
    assert.equal(calls,3);
    assert.equal(await page.locator('.flowNode[data-state=current]').getAttribute('id'),'sheet');
    await shot('atelier-phone-review');
    assert(await page.isVisible('[data-do=approve]'));
    await page.click('#panel [data-do=layout]');
    await page.click('#panel>header [data-do=history]');
    await page.waitForSelector('#restoreVersion');
    for(const width of [320,390,700,819,820,1024,1400]){
      await page.setViewportSize({width,height:800});
      for(const selector of ['#panel>header','#contents','#comparison','#checkpoint']){
        assert(await page.locator(selector).evaluate(el=>el.scrollWidth<=el.clientWidth+1),selector+' overflows at '+width);
      }
    }
    await page.setViewportSize({width:390,height:800});
    await page.click('#returnPage');
    assert(await page.isVisible('[data-do=approve]'));
    await page.click('#panel [data-do=layout]');
    assert(!await page.isVisible('#returnPage'));
    await page.click('[data-do=approve]');
    await page.tap('#creationSteps [data-do=close]');
    await page.tap('#wardrobe .nodeBranches');
    await page.tap(variant(1,0));
    await page.fill('#branchFeedback','Try cooler backgrounds for the whole sheet.');
    await page.tap('#branchGenerate');
    await page.fill('#accessToken','temporary');
    await page.tap('#runJob');
    await page.waitForSelector('#branches[open] .freshSheet[data-number="6"]');
    assert.equal(await page.locator('.branchWires [data-whole]').count(),1);
    await page.tap('#branchClose');
    assert.equal(await page.locator('.flowNode[data-state=current]').getAttribute('id'),'loom');
    await page.tap('#loom .nodeBody');
    console.log('PASS retry after a failed request and whole-sheet branching without losing approvals.');
    await page.selectOption('#action','walk');
    assert.equal(await page.inputValue('#finish'),'stride');
    assert.match(await page.innerText('.phaseGrid'),/Passing/);
    await page.selectOption('#finish','original');
    await page.selectOption('#action','run');
    assert.equal(await page.inputValue('#finish'),'stride');
    assert.match(await page.innerText('.phaseGrid'),/Flight/);
    await page.tap('[data-do=directPose][data-id="run-keys#4"]');
    assert.equal(await page.inputValue('#poseCell'),'run-keys#4');
    await page.fill('#poseNote','Lift the trailing heel');
    await page.selectOption('#action','walk');
    assert.equal(await page.inputValue('#finish'),'original');
    await page.selectOption('#action','run');
    assert.equal(await page.inputValue('#poseNote'),'Lift the trailing heel');
    for(const width of [320,390]){
      await page.setViewportSize({width,height:800});
      assert(await page.locator('#contents').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Motion overflows at '+width);
    }
    await page.tap('[data-do=write][data-id=revision]');
    await page.fill('#writingText','Faster recovery on the far side');
    await page.tap('[data-do=finishWriting]');
    await page.selectOption('#action','walk');
    assert.equal(await page.inputValue('#revision'),'');
    await page.selectOption('#action','run');
    assert.equal(await page.inputValue('#revision'),'Faster recovery on the far side');
    await page.locator('#contents').evaluate(el=>el.scrollTop=0);
    await shot('atelier-phone-run');
    await page.locator('.phaseGrid').evaluate(el=>el.scrollIntoView({block:'start'}));
    await shot('atelier-phone-phases');
    if(kit){
      await generate();
      await page.waitForSelector('[data-do=lockWalk]:enabled');
      assert.equal(calls,4);
      await page.click('[data-do=keyNext]');
      await page.click('[data-do=lockWalk]');
      await page.selectOption('#action','walk');
      await page.selectOption('#finish','stride');
      assert.equal(await page.locator('[data-do=unlockWalk]').count(),0);
      await page.selectOption('#action','run');
      assert(await page.isVisible('[data-do=unlockWalk]'));
      await generate();
      assert.equal(calls,5);
      await page.click('#creationSteps [data-id=loom]');
      await page.selectOption('#scope','all');
      await page.setInputFiles('#take',['gif','webp','json'].map(ext=>path.join(kit,'takes/run.'+ext)));
      await page.click('#checkResult [data-do=review]');
      await page.waitForFunction(()=>document.querySelectorAll('.compare img').length===2&&[...document.querySelectorAll('.compare img')].every(im=>im.naturalWidth===1440));
      assert.equal(await page.inputValue('#contacts'),'');
      await page.click('#inspection summary');
      await page.click('[data-do=seekWalk][data-id="7"]');
      await page.waitForFunction(()=>document.querySelector('#oppositeNo')?.textContent.includes('15'));
      await page.selectOption('#heading','left');
      await page.fill('#contacts','L1 R9');
      await page.click('[data-do=sign]');
      await page.click('[data-do=handoff]');
      assert(await page.isDisabled('[data-do=zip]'));
      await page.fill('[data-meta=author]','Fixture');
      await page.click('#binding [data-do=review]');
      await page.click('[data-do=graduate]');
      const [file]=await Promise.all([page.waitForEvent('download'),page.click('[data-do=zip]')]);
      const list=require('node:child_process').execFileSync('unzip',['-Z1',await file.path()],{encoding:'utf8'});
      assert.match(list,/action\/run\.webp/);
      assert.doesNotMatch(list,/walk\.|pack\/manifest/);
      console.log('PASS isolated Run keys, breakdowns, frame review and single-action Binder ZIP');
    }
    // Hold the second frame sheet until the user stops the job. The first
    // must be durable, the remainder must never be requested.
    if(!await page.isVisible('#action'))await page.click('#creationSteps [data-id=loom]');
    await page.selectOption('#action','idle');
    await page.selectOption('#finish','original');
    if(!await page.isVisible('#override'))await page.click('.budget summary');
    await page.selectOption('#override','5');
    let pages=0,release;
    const pending=new Promise(resolve=>{release=resolve;});
    await page.route(host+'/edits',async route=>{
      if(++pages===1)return route.fulfill({contentType:'image/png',body:png});
      await pending;
      await route.abort();
    });
    await page.click('#contents [data-id=motion][data-do=generate]');
    await page.fill('#accessToken','temporary');
    await page.click('#runJob');
    await page.waitForSelector('#taskSummary[data-state=running] progress[value="1"]');
    assert(await page.locator('#taskSummary progress').evaluate(el=>el.max>2));
    await page.tap('#taskSummary');
    assert.equal(await page.getAttribute('#taskList li:first-child','data-state'),'running');
    await shot('atelier-phone-jobs');
    await page.tap('#taskList [data-state=running] button');
    await page.waitForSelector('#taskList [data-state=cancelled]');
    release();
    assert.equal(pages,2);
    await page.click('#taskList [data-state=cancelled] button:first-child');
    await page.waitForSelector('#contents .row[data-do=view]');
    assert.equal(await page.locator('#contents .row[data-do=view]').count(),1);
    assert.match(await page.innerText('#contents .row[data-do=view]'),/idle-01.png/);
    await page.reload();
    assert.equal(await page.locator('#taskList li').count(),0);
    assert(await page.evaluate(()=>Object.values(localStorage).some(s=>s.includes('idle-01.png'))));
    console.log('PASS cancelling a multi-page drawing preserves only completed sheets across reload');
    assert(!await page.evaluate(()=>JSON.stringify(localStorage).includes('temporary')));
    assert.deepEqual(errors,[]);
    console.log('PASS phone layout, API generation, front/back approval, Look Book, four-view review and token isolation.');
  }finally{await browser.close();}
}
run().catch(err=>{console.error(err);process.exitCode=1;});
