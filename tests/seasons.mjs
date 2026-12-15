/** Check the rendered tree colours, visible water and a shared place
 * using ordinary controls on a production build or the deployed site. */
import {open,entry} from './browser.mjs'
import assert from 'node:assert/strict'
const [tag='seasons',device='desktop']=process.argv.slice(2)
const mobile=device!=='desktop'
const dimensions=device==='landscape'?{width:844,height:390}:mobile?
  {width:390,height:844}:{width:1024,height:682}
const {browser,page,errors}=await open({...dimensions,mobile})
page.setDefaultTimeout(85000)
const press=selector=>mobile?page.tap(selector):page.click(selector)
const read=()=>page.evaluate(()=>window.__metrics())
const ready=async (season,weather='sunny',min=0)=>{
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await page.waitForFunction(([season,weather,min])=>{
    const s=window.__metrics()
    return s.season===season&&s.weather===weather&&s.presentedSeason===season&&
      s.presentedWeather===weather&&s.frames>min&&!s.loading&&!s.fast&&!s.drawing&&!s.flight
  },[season,weather,min])
  assert.equal(await page.getAttribute('[data-season='+season+']','aria-pressed'),'true')
  assert.equal(await page.getAttribute('[data-sky='+weather+']','aria-pressed'),'true')
}
const shot=name=>page.screenshot({path:'artifacts/'+tag+'-'+name+'.png'})
const sample=async name=>page.evaluate(async png=>{
  const img=new Image()
  img.src='data:image/png;base64,'+png
  await img.decode()
  const w=img.naturalWidth,h=img.naturalHeight,canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')
  ctx.drawImage(img,0,0)
  const rgb=ctx.getImageData(0,0,w,h).data
  function warm(min,max){
    let n=0
    for(let y=Math.round(h*min);y<h*max;y++)for(let x=Math.round(w*.34);x<w*.61;x++){
      const i=(x+w*y)*4
      if(rgb[i]>rgb[i+1]*1.22&&rgb[i]>rgb[i+2]*1.42&&rgb[i]>74)n++
    }
    return n
  }
  return [warm(.14,.48),warm(.6,.86)]
},(await shot(name)).toString('base64'))
try{
  const url=entry+'?shot=libraryNorth&quality=medium&season=autumn'
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await ready('autumn')
  const first=await read()
  assert.equal(first.lakeTrees,'ready')
  const autumn=await sample('autumn')
  await press('#weather')
  const clipped=await page.evaluate(()=>{
    const a=document.querySelector('#weatherPanel')
    return a.scrollHeight-a.clientHeight
  })
  assert.equal(clipped,0,'weather controls must fit the viewport')
  await shot('menu')
  await press('[data-season=summer]')
  await ready('summer','sunny',first.frames)
  const summer=await sample('summer')
  console.log(device,'autumn, summer warm pixels above and below the bank',autumn,summer)
  if(!mobile){
    assert.ok(autumn[0]>summer[0]+2200,'missing foliage')
    assert.ok(autumn[1]>summer[1]+500,'missing reflection')
  }
  const mid=await read()
  await press('#weather')
  await press('[data-season=autumn]')
  await ready('autumn','sunny',mid.frames)
  const end=await read()
  assert.ok(end.camera.every((v,i)=>Math.abs(v-first.camera[i])<.01))
  assert.equal(end.textures,mid.textures)
  assert.equal(end.geometry,mid.geometry)
  await press('#weather')
  await press('[data-sky=dusk]')
  await ready('autumn','dusk',end.frames)
  await shot('dusk')
  if(!mobile){
    await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(entry).origin})
    await page.fill('#query','江安图书馆')
    await press('#match-0')
    await ready('autumn','dusk')
    await press('#copyPlace')
    await page.waitForFunction(()=>document.querySelector('#toast')?.textContent.includes('已复制'))
    const link=new URL(await page.evaluate(()=>navigator.clipboard.readText()))
    assert.equal(link.origin+link.pathname,entry)
    assert.equal(link.searchParams.get('season'),'autumn')
    assert.equal(link.searchParams.get('weather'),'dusk')
    assert.equal(link.searchParams.get('place'),'w599647565')
    assert.ok(!link.searchParams.has('shot'))
    await page.goto(link.href,{waitUntil:'domcontentloaded'})
    await ready('autumn','dusk')
    assert.equal((await read()).place,'w599647565')
    await shot('shared')
    console.log('PASS shared URL',link.search)
  }
  assert.deepEqual(errors,[])
  console.log('PASS',device,'texture and geometry counts after toggle',end.textures,end.geometry)
}finally{await browser.close()}
