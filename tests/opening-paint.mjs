/** Record early compositor frames and the image paint reported by Chromium.
 * Never postpone a campus request, pause the app or force the loader open.
 * Use this only as a visibility check. Recording frames alters timings. */
import {strict as assert} from 'node:assert'
import {readFile,writeFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'

// Chromium may exclude an image that fills the entire viewport from LCP.
// Compare a grid of actual compositor samples with the middle of the
// correctly cropped picture. Ignore the header, footer and most of the
// contrast gradients. Analysis uses a separate page after recording.
async function measure(frames,mobile,browser){
  const reference='public/opening/bridge-'+(mobile?'tall':'wide')+'.webp'
  const urls=await Promise.all([reference,...frames.map(f=>f.path)].map(async path=>
    'data:image/'+(path===reference?'webp':'jpeg')+';base64,'+(await readFile(path)).toString('base64')))
  const probe=await browser.newPage()
  const errors=await probe.evaluate(async urls=>{
    const [img,...shots]=await Promise.all(urls.map(async url=>{
      const image=new Image()
      image.src=url
      await image.decode()
      return image
    }))
    const sample=(picture,ratio)=>{
      const canvas=new OffscreenCanvas(56,44)
      const ctx=canvas.getContext('2d')
      const w=picture.naturalWidth,h=picture.naturalHeight
      const width=Math.min(w,h*ratio),height=Math.min(h,w/ratio)
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(picture,(w-width)*.5,(h-height)*.5+height*.32,width,height*.34,0,0,56,44)
      return ctx.getImageData(0,0,56,44).data
    }
    return shots.map(shot=>{
      const aspect=shot.naturalWidth/shot.naturalHeight
      const a=sample(img,aspect),b=sample(shot,aspect)
      let sum=0
      for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i])
      return +(sum*4/(3*a.length)).toFixed(2)
    })
  },urls)
  await probe.close()
  for(const [i,f] of frames.entries())f.deviation=errors[i]
}

const [tag='opening-paint',modes='desktop,mobile',method='record']=process.argv.slice(2)
for(const mode of modes.split(',')){
  const mobile=mode==='mobile'
  const {browser,page,errors}=await open(mobile?{width:390,height:844,mobile}:{width:1136,height:720})
  const key='artifacts/'+tag+'-'+mode
  const expected=new URL('opening/bridge-'+(mobile?'tall':'wide')+'.webp',entry).href
  const client=await page.context().newCDPSession(page)
  const frames=[],writes=[]
  try{
    page.setDefaultTimeout(viewTimeout(90000))
    if(method==='review'){
      const prior=JSON.parse(await readFile(key+'.json','utf8'))
      await measure(prior.frames,mobile,browser)
      console.log('Saved frames',mode,prior.frames)
      assert.ok(prior.frames.some(f=>f.deviation<12&&f.at<prior.ready))
      await writeFile(key+'.json',JSON.stringify(prior,null,2))
      continue
    }
    client.on('Page.screencastFrame',({data,sessionId,metadata})=>{
      client.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
      if(frames.length>=20)return
      const path=key+'-'+frames.length+'.jpg'
      frames.push({path,at:metadata.timestamp})
      writes.push(writeFile(path,Buffer.from(data,'base64')))
    })
    await page.addInitScript(()=>{
      const timeline=window.coverTimeline=[]
      const mark=name=>timeline.push([name,Math.round(performance.now())])
      document.addEventListener('load',e=>{
        if(e.target?.parentElement?.id==='openingView')mark('image-load')
      },true)
      const changes=new MutationObserver(events=>{
        for(const {target} of events){
          if(target.id==='loader')mark('loader '+target.className)
          if(target.id==='loadingTrack')mark('step '+target.getAttribute('aria-valuenow'))
        }
      })
      changes.observe(document,{attributes:true,attributeFilter:['class','aria-valuenow'],subtree:true})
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
      origin:performance.timeOrigin,paint:window.paintSamples,timeline:window.coverTimeline,
      first:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      ready:performance.getEntriesByName('campus-ready')[0]?.startTime,
      images:performance.getEntriesByType('resource').filter(e=>e.name.includes('/opening/')).map(e=>[e.name,e.responseEnd])
    }))
    for(const f of frames)f.at=Math.round(f.at*1000-stats.origin)
    await measure(frames,mobile,browser)
    await writeFile(key+'.json',JSON.stringify({...stats,frames},null,2))
    const image=stats.paint.find(s=>s.url.split('?')[0]===expected)
    console.log(mode,'first content',Math.round(stats.first),'image',image,'ready',Math.round(stats.ready),'frames',frames.map(f=>f.at))
    assert.deepEqual(errors,[])
    assert.equal(stats.images.length,1)
    assert.equal(stats.images[0][0].split('?')[0],expected)
    const first=frames.find(f=>f.deviation<12&&f.at<stats.ready)
    assert.ok(first,'no matching compositor frame before ready')
    console.log('PASS early paint',mode,first,'response end',Math.round(stats.images[0][1]))
  }finally{await browser.close()}
}
