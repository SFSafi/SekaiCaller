// Optional visual and interaction tests. Run after npm test and npm run offline.
const fs=require('node:fs')
fs.mkdirSync('.work',{recursive:true})
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const local=path=>pathToFileURL(require('node:path').resolve(path)).href
const url=local('index.html')
const errors=[]
;(async()=>{
  const b=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,args:['--disable-background-networking','--disable-extensions','--no-first-run']})
  try{
    const p=await b.newPage({viewport:{width:1440,height:960},offline:true})
    p.setDefaultTimeout(7000)
    p.on('pageerror',err=>{console.error(err);errors.push(err.message)})
    const click=s=>p.locator(s).first().click()
    const goto=async r=>{await p.goto(url+'#'+r);await p.waitForSelector(({song:'#lyrics .words',catalog:'#count',guide:'.rhythm',live:'.ticket'})[r]||'#program')}
    async function snap(name){await p.waitForTimeout(160);await p.screenshot({path:'.work/'+name+'.png'})}

    const range=async(selector,n)=>p.locator(selector).evaluate((el,value)=>{
      el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))
    },n)
    await goto('song')
    await p.waitForFunction(()=>document.querySelector('audio').duration>232)
    await snap('desk')
    const data=await p.evaluate(()=>({
      lyrics:document.querySelectorAll('.lyric').length,markers:document.querySelectorAll('[data-cue]').length,
      rails:document.querySelectorAll('.rail.start').length,other:document.querySelectorAll('.rail:not(.start)').length,
      ends:document.querySelectorAll('.rail.stop').length,duration:document.querySelector('audio').duration
    }))
    console.log(data)
    assert.equal(data.lyrics,84);assert.equal(data.markers,72);assert.equal(data.rails,data.ends);assert(data.other>32)
    await click('#switchCalls');assert.equal(await p.locator('.rail:visible').count(),0);await click('#switchCalls')
    await range('#volume',32);await click('#mute')
    assert(await p.locator('audio').evaluate(el=>el.muted))
    await click('#mute');assert.equal(await p.locator('#volume').inputValue(),'32')
    await click('#toggle');await p.waitForFunction(()=>document.querySelector('audio').currentTime>.2);await click('#toggle')
    await click('#sections [data-sec="4"]');await click('#loop')
    await range('#progress',67.96);await click('#toggle')
    await p.waitForFunction(()=>document.querySelector('audio').currentTime<55)
    await click('#toggle');await click('#loop')
    await click('[data-do=settings]');await range('#volumeSettings',46);await p.selectOption('#sheetPick','draft')
    assert.equal(await p.locator('#volume').inputValue(),'46')
    await click('[data-do=search]');await p.fill('#find','Ω');assert(await p.locator('.lyric.found').count())
    await click('#return');await p.keyboard.press('Escape')
    await goto('catalog');await snap('table');await click('[data-view=grid]')
    assert.equal(await p.locator('.tile').count(),48);await snap('deskgrid')
    await click('[data-do=nextPage]');await click('[data-view=list]');assert.match(await p.innerText('.pager'),/3 \/ 6/)
    await p.fill('#q','我是我的');await p.selectOption('#unit','vs');await p.selectOption('#live','colorful-4')
    await click('[data-view=grid]');assert.equal(await p.locator('.tile').count(),1)
    await p.selectOption('#gridSort select','title');await click('[data-do=reverse]')
    await click('[data-do=reset]');await click('.tile:nth-child(2)');await click('dialog .appearance')
    await p.waitForSelector('.programRow.focused')
    await click('.backLink');await p.waitForSelector('.ticket')
    assert.equal(await p.locator('.ticket .slots a').count(),8)
    await click('[href="#live/cl3-tokyo-night"]');await p.fill('#showQ','im mine')
    assert.equal(await p.locator('.programRow').count(),1)
    await click('.programRow .ready');await click('.origin');await p.waitForSelector('#track-23.focused')
    await click('.backLink');await snap('desklive')
    await goto('guide');await click('#countIn');await p.waitForSelector('.rhythm .now');await click('#countIn')
    await snap('deskguide')
    await p.reload();await goto('song');assert.equal(await p.locator('#volume').inputValue(),'46')
    await p.setViewportSize({width:390,height:844})
    await click('#sections [data-sec="4"]');await snap('mobile')
    await click('#volumeButton');await p.locator('#volume').focus();await p.keyboard.press('ArrowLeft')
    assert.equal(await p.locator('#volume').inputValue(),'45');await snap('mobilevol')
    await click('#mute');await click('#volumeButton')
    await goto('catalog');await p.evaluate(()=>scrollTo(0,0));await snap('mobilegrid')
    await goto('live');await snap('mobilelive')
    await goto('guide');await snap('mobileguide')
    await p.goto(local('dist/index.html'))
    await p.waitForFunction(()=>Math.abs(document.querySelector('audio').duration-232.981)<.1)
    assert.equal(await p.locator('audio').getAttribute('src'),'assets/im-mine.m4a')
    await click('#toggle');await p.waitForFunction(()=>document.querySelector('audio').currentTime>.1)
    await click('#toggle')
    assert(await p.locator('#fileHint').isHidden())
    await p.setInputFiles('#localFile','assets/im-mine.m4a');await p.waitForSelector('#fileHint[hidden]',{state:'attached'})
    await click('#toggle');await p.waitForFunction(()=>document.querySelector('audio').currentTime>.1)
    await p.goto(local('offline/index.html'))
    await click('#toggle');await p.waitForFunction(()=>document.querySelector('audio').currentTime>.1)
    console.log('Passed deployed audio, media pairing & offline playback')
    for(const locale of ['zh-CN','en']){
      await goto('catalog')
      if(locale==='zh-CN')await click('[data-view=grid]')
      else{await p.selectOption('#locale','en');await p.waitForSelector('html[lang=en] .tile');await click('[data-do=mode]')}
      for(const [width,height] of [[320,580],[360,740],[375,812],[390,844],[600,810],[601,800],[704,900],[768,1024],[821,815],[844,390],[1024,768],[1440,960]]){
        await p.setViewportSize({width,height})
        let x
        for(const path of ['song','catalog','live','live/cl4-tokyo-day','guide']){
          await goto(path)
          if(path==='song')await range('#progress',57)
          const result=await p.evaluate(()=>{
            const els=[...document.querySelectorAll('.bar .logo,.bar nav a,.bar .tools')].map(x=>x.getBoundingClientRect())
            const overlaps=els.some((r,i)=>i&&r.left<els[i-1].right)
            const bad=[...document.querySelectorAll('.player,.bar,.list-title,.programHead,.rhythm,.ticket,.sheetbar,.filters,.lyric')].filter(el=>el.scrollWidth>el.clientWidth+1).map(x=>x.className)
            const diff=document.documentElement.scrollWidth-document.documentElement.clientWidth
            return {overlaps,bad,diff,h:els.map(r=>r.x),text:/\[object Object\]|undefined/.test(document.body.innerText)}
          })
          const {overlaps,bad,diff,h,text}=result
          if(diff>1||overlaps||bad.length||text)errors.push([locale,width,path,diff,bad.slice(0,2),overlaps,text])
          if(x)assert.deepEqual(h,x,'Header at '+width+' '+path)
          x=h
          if(locale==='en'&&width===375&&['song','catalog'].includes(path))await snap('en'+path)
          if(path==='catalog')assert(await p.locator('.tile').count())
        }
      }
      console.log(locale,'12 viewports × 5 routes checked')
    }
    assert.deepEqual(errors,[])
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
