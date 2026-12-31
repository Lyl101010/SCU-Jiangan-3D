import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {open,entry,viewTimeout} from './browser.mjs'
// Bare renders keep the same camera and viewport for pixel comparisons.
// Use a per-command timeout on slow software renderers.
const args=process.argv.slice(2)
const bare=args.includes('--bare')
const [series='v1',shots='home,library,bridge,qiming,mingyuan,gate,west,east,lake,overview',w='1080',h='720',quality='medium',season='summer']=args.filter(arg=>arg!=='--bare')
// Unknown shot names silently open the home scene in a visitor's browser.
// A test should instead fail before saving a misleading capture.
const viewModule=await build({entryPoints:['src/core/views.ts'],platform:'node',format:'esm',bundle:true,write:false})
const {views,frameView}=await import('data:text/javascript;base64,'+Buffer.from(viewModule.outputFiles[0].contents).toString('base64'))
const cases=shots.split(',').map(name=>{
  const [v,weather='sunny',...extra]=name.split(/[-@]/)
  assert(Object.hasOwn(views,v),'Unknown view '+v)
  assert(!extra.length&&['sunny','overcast','dawn','afternoon','golden','dusk','night','rain'].includes(weather),'Unknown weather in '+name)
  return {name,v,weather,expected:frameView(v,+w/+h,+h)??views[v]}
})
const {browser,page,errors}=await open({width:+w,height:+h,mobile:+w<600})
page.setDefaultTimeout(viewTimeout(30000))
try{
  for(const {name,v,weather,expected} of cases){
    await page.goto(entry+'?shot='+v+'&quality='+quality+'&weather='+weather+'&season='+season+'&capture=1',{waitUntil:'domcontentloaded',timeout:viewTimeout(50000)})
    await page.waitForSelector('body[data-ready=campus]',{timeout:viewTimeout(50000)})
    await page.waitForSelector('#loader',{state:'hidden'})
    await page.waitForFunction(()=>{const m=window.__metrics();return !m.loading&&!m.drawing&&!m.fast&&m.frames>0},null,{timeout:viewTimeout(60000)})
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
    const [x,y]=expected.shift??[0,0]
    const error=Math.hypot(perf.roll-(expected.roll??0),perf.shift[0]-x,perf.shift[1]-y)
    assert(error<.00001,name+' unexpected horizon or optical centre '+[perf.roll,...perf.shift])
    if(x||y||expected.roll)console.log(name,'roll and shift',perf.roll,perf.shift)
    if(bare){
      await page.addStyleTag({content:'#ui,#labels,#loader{display:none!important}'})
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
    }
    await page.screenshot({path:'artifacts/'+series+'-'+name+'.png',timeout:viewTimeout(45000)})
    console.log(name,perf.draws,perf.triangles,perf.frames,'frames')
  }
  if(errors.length){console.error(errors);process.exitCode=1}
}finally{await browser.close()}
