import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'
const [series='v1',shots='home,library,bridge,qiming,mingyuan,gate,west,east,lake,overview',w='1080',h='720',quality='medium',season='summer']=process.argv.slice(2)
// Unknown shot names silently open the home scene in a visitor's browser.
// A test should instead fail before saving a misleading capture.
const viewModule=await build({entryPoints:['src/core/views.ts'],platform:'node',format:'esm',bundle:true,write:false})
const {views,frameView}=await import('data:text/javascript;base64,'+Buffer.from(viewModule.outputFiles[0].contents).toString('base64'))
const cases=shots.split(',').map(name=>{
  const [v,weather='sunny',...extra]=name.split(/[-@]/)
  assert(Object.hasOwn(views,v),'Unknown view '+v)
  assert(!extra.length&&['sunny','overcast','dawn','afternoon','golden','dusk','night','rain'].includes(weather),'Unknown weather in '+name)
  return {name,v,weather,expected:frameView(v,+w/+h)??views[v]}
})
const {browser,page,errors}=await open({width:+w,height:+h,mobile:+w<600})
try{
  for(const {name,v,weather,expected} of cases){
    await page.goto(entry+'?shot='+v+'&quality='+quality+'&weather='+weather+'&season='+season+'&capture=1',{waitUntil:'domcontentloaded',timeout:50000})
    await page.waitForSelector('body[data-ready=campus]',{timeout:50000})
    await page.waitForSelector('#loader',{state:'hidden'})
    await page.waitForFunction(()=>{const m=window.__metrics();return !m.loading&&!m.drawing&&!m.fast&&m.frames>0},null,{timeout:60000})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
    const box=await page.locator('#map').boundingBox()
    assert.ok(box&&Math.abs(box.x)<1&&Math.abs(box.y)<1&&Math.abs(box.width-w)<1&&Math.abs(box.height-h)<1,
      name+' canvas does not fill the viewport '+JSON.stringify({box,errors}))
    const perf=await page.evaluate(()=>window.__metrics())
    if(!(perf.draws>0&&perf.triangles>0))throw Error('No completed geometry for '+name)
    assert.equal(perf.presentedWeather,weather,name+' sky')
    assert.equal(perf.presentedSeason,season,name+' foliage')
    assert.equal(perf.quality,quality,name+' resolution tier')
    const delta=Math.hypot(...perf.camera.map((x,i)=>x-expected.eye[i]),...perf.focus.map((x,i)=>x-expected.aim[i]))
    assert(delta<.002&&Math.abs(perf.fov-(expected.fov||48))<.001,name+' unexpected viewpoint '+perf.camera)
    await page.screenshot({path:'artifacts/'+series+'-'+name+'.png',timeout:45000})
    console.log(name,perf.draws,perf.triangles,perf.frames,'frames')
  }
  if(errors.length){console.error(errors);process.exitCode=1}
}finally{await browser.close()}
