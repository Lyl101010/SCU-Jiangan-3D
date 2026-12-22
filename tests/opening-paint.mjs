/** Record early compositor frames and the image paint reported by Chromium.
 * Never postpone a campus request, pause the app or force the loader open.
 * Use this only as a visibility check. Recording frames alters timings. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

const [tag='opening-paint',modes='desktop,mobile']=process.argv.slice(2)
for(const mode of modes.split(',')){
  const mobile=mode==='mobile'
  const {browser,page,errors}=await open(mobile?{width:390,height:844,mobile}:{width:1136,height:720})
  const key='artifacts/'+tag+'-'+mode
  const expected=new URL('opening/bridge-'+(mobile?'tall':'wide')+'.webp',entry).href
  const client=await page.context().newCDPSession(page)
  const frames=[],writes=[]
  try{
    page.setDefaultTimeout(90000)
    client.on('Page.screencastFrame',({data,sessionId,metadata})=>{
      client.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
      if(frames.length>=20)return
      const path=key+'-'+frames.length+'.jpg'
      frames.push({path,at:metadata.timestamp})
      writes.push(writeFile(path,Buffer.from(data,'base64')))
    })
    await client.send('Page.enable')
    await client.send('Page.startScreencast',{format:'jpeg',quality:86,maxWidth:1136,maxHeight:844,everyNthFrame:1})
    await page.goto(entry+(mobile?'':'?quality=low'),{waitUntil:'domcontentloaded'})
    // Buffered entries also include paints already completed before DOMContentLoaded.
    await page.evaluate(()=>{
      const samples=[]
      const observer=new PerformanceObserver(list=>{
        for(const {url,renderTime,loadTime,size} of list.getEntries())
          samples.push({url,renderTime,loadTime,size})
      })
      observer.observe({type:'largest-contentful-paint',buffered:true})
      window.paintSamples=samples
    })
    await page.waitForSelector('body[data-ready=campus]')
    await page.waitForSelector('#loader',{state:'hidden'})
    await client.send('Page.stopScreencast')
    await Promise.all(writes)
    const stats=await page.evaluate(()=>({
      origin:performance.timeOrigin,paint:window.paintSamples,
      first:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      ready:performance.getEntriesByName('campus-ready')[0]?.startTime,
      images:performance.getEntriesByType('resource').filter(e=>e.name.includes('/opening/')).map(e=>[e.name,e.responseEnd])
    }))
    for(const f of frames)f.at=Math.round(f.at*1000-stats.origin)
    await writeFile(key+'.json',JSON.stringify({...stats,frames},null,2))
    const image=stats.paint.find(s=>s.url.split('?')[0]===expected)
    console.log(mode,'first content',Math.round(stats.first),'image',image,'ready',Math.round(stats.ready),'frames',frames.map(f=>f.at))
    assert.deepEqual(errors,[])
    assert.equal(stats.images.length,1)
    assert.ok(image&&image.renderTime>0&&image.renderTime<stats.ready,'no opening paint reported before ready')
    assert.ok(image.size>200000)
    console.log('PASS early paint',mode)
  }finally{await browser.close()}
}
