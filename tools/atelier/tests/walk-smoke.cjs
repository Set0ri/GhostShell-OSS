'use strict'
// Local reference kit only. Intercept both generation requests in an
// isolated browser context and never send source art to a provider.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require('playwright')
const {execFileSync}=require('node:child_process')
const {digest}=require('../../../atelier/shellloom/hd24/frames.cjs')

async function run(dir){
  assert(dir,'Pass the directory of a checked 5× walk render.')
  const root=fs.realpathSync(dir)
  const renderer=path.resolve(__dirname,'../../../desktop_electron/renderer')
  const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'walk-review-'))
  const host='https://atelier.test'
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME})
  const page=await browser.newPage({viewport:{width:1240,height:815},acceptDownloads:true})
  const errors=[],calls=[]
  page.setDefaultTimeout(30000)
  page.on('pageerror',e=>errors.push(e.message))
  const keys=root+'/HD/Sources/walk-keys.png'
  const sheets=[keys,root+'/HD/Sources/walk-breakdowns.png']
  try{
    await page.route('**/*',route=>{
      const req=route.request(), url=new URL(req.url())
      if(url.origin!==host)return route.abort()
      if(url.pathname==='/edits'){
        const body=req.postDataBuffer()
        const index=calls.length
        calls.push({hasKeys:body.includes(fs.readFileSync(keys))})
        if(index>1)return route.abort()
        return route.fulfill({json:{data:[{b64_json:fs.readFileSync(sheets[index],'base64')}]}})
      }
      const file=path.resolve(renderer,'.'+url.pathname)
      if(!file.startsWith(renderer+path.sep)||!fs.existsSync(file))return route.abort()
      return route.fulfill({path:file})
    })
    const act=k=>page.locator('#contents [data-do="'+k+'"]').first().click()
    async function generate(){
      await page.click('#contents [data-do=generate][data-id=motion]')
      await page.fill('#endpoint',host+'/edits')
      await page.fill('#imageModel','intercepted')
      await page.click('#runJob')
      await page.waitForSelector('#generator',{state:'hidden'})
    }
    await page.goto(host+'/studio.html')
    await page.click('[data-do=new]')
    await page.fill('#create input','Walk review')
    await page.click('#create button')
    await page.selectOption('#stageSelect','style')
    await page.setInputFiles('#file',root+'/Sources/approved.png')
    await act('review')
    await page.waitForFunction(()=>document.querySelector('#contents .full img')?.naturalWidth>0)
    await act('approve')
    await act('loom')
    await page.selectOption('#action','walk')
    await page.selectOption('#override','5')
    await page.selectOption('#finish','stride')
    await generate()
    await page.waitForSelector('[data-do=lockWalk]:enabled')
    assert.deepEqual(calls,[{hasKeys:false}])
    await act('keyNext')
    await page.locator('#walkSheet').locator('..').screenshot({path:temp+'/keys.png'})
    await act('lockWalk')
    await generate()
    assert.deepEqual(calls,[{hasKeys:false},{hasKeys:true}])
    await act('loom')
    const [download]=await Promise.all([page.waitForEvent('download'),act('kit')])
    await download.saveAs(temp+'/kit.zip')
    execFileSync('unzip',['-q',temp+'/kit.zip','-d',temp])
    const action=JSON.parse(fs.readFileSync(temp+'/plan.json')).actions[0]
    assert.equal(action.walkKeys,digest(keys))
    assert.equal(action.count,40)
    for(const f of sheets)assert.equal(digest(temp+'/HD/Sources/'+path.basename(f)),digest(f))
    await page.setInputFiles('#take',['gif','webp','json'].map(s=>root+'/takes/walk.'+s))
    await page.waitForSelector('#checkResult button')
    await act('review')
    await page.waitForFunction(()=>document.querySelectorAll('.compare img').length===2&&
      [...document.querySelectorAll('.compare img')].every(img=>img.naturalWidth===1440&&img.naturalHeight===1440))
    assert.equal(await page.inputValue('#contacts'),'')
    await page.click('#inspection summary')
    await page.waitForFunction(()=>document.querySelector('#oppositeNo')?.textContent.includes('21'))
    await page.locator('#inspection').screenshot({path:temp+'/contacts.png'})
    await act('background')
    await act('mirror')
    await page.click('[data-do=seekWalk][data-id="11"]')
    await page.waitForFunction(()=>document.querySelector('#oppositeNo')?.textContent.includes('31'))
    await page.locator('#inspection').screenshot({path:temp+'/passing.png'})
    await act('swapStep')
    assert.equal(await page.inputValue('#seek'),'31')
    await page.locator('#seek').press('End')
    await page.waitForFunction(()=>document.querySelector('#currentNo')?.textContent.includes('40'))
    await page.locator('#seek').press('Home')
    await page.waitForFunction(()=>document.querySelector('#oppositeNo')?.textContent.includes('21'))
    await act('mark')
    await act('swapStep')
    await page.click('[data-do=mark][data-id=R]')
    assert.equal(await page.inputValue('#contacts'),'L1 R21')
    assert.equal(await page.inputValue('#heading'),'')
    await page.locator('#loom .handle').click()
    await act('unlockWalk')
    await page.waitForSelector('#checkResult button',{state:'detached'})
    const oldId=await page.getAttribute('#walkSheet','data-art')
    await page.setInputFiles('#walkFile',sheets[1])
    await page.waitForFunction(id=>{
      const sheet=document.querySelector('#walkSheet')
      return sheet?.dataset.art!==id&&sheet?.complete&&sheet.naturalWidth>0
    },oldId)
    await page.waitForSelector('[data-do=lockWalk]:enabled')
    await act('lockWalk')
    assert.match(await page.innerText('.walkReview'),new RegExp(digest(sheets[1]).slice(0,10)))
    assert.doesNotMatch(await page.innerText('#contents'),/Matching breakdowns saved/)
    assert.equal(await page.locator('#checkResult button').count(),0)
    assert.deepEqual(errors,[])
    console.log('PASS keys, breakdown reference, kit, two-step review, seam, lock change.',temp)
  }catch(err){
    console.error(errors,await page.innerText('#toast'),await page.innerText('#jobMessage'))
    throw err
  }finally{await browser.close()}
}
run(process.argv[2]).catch(error=>{console.error(error);process.exitCode=1})
