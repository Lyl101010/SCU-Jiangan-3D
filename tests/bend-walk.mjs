/** Open an eye-level bend link, then use real input for the first metres.
 * The two crops start at different stations. A fallback to the bridge
 * should fail even if the rest of the controller works. */
import {strict as assert} from 'node:assert'
import {build} from 'esbuild'
import {open,entry,viewTimeout} from './browser.mjs'
const [tag='bend',device='mobile']=process.argv.slice(2)
assert.ok(['mobile','desktop'].includes(device))
const mobile=device==='mobile'
const shot=mobile?'canalBend':'canalVerge',weather=mobile?'night':'sunny'
const width=mobile?390:1140,height=mobile?844:657
const bundle=await build({entryPoints:['src/core/views.ts'],bundle:true,platform:'node',format:'esm',write:false})
const {frameView}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const {eye:[x,y,z],aim:[u,,v]}=frameView(shot,width/height)
const {browser,page,errors}=await open({width,height,mobile})
page.setDefaultTimeout(viewTimeout(150000))
const rest=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return m.frames>0&&!m.fast&&!m.loading&&!m.drawing&&!m.flight
})
const metrics=()=>page.evaluate(()=>window.__metrics())
const snap=id=>page.screenshot({path:'artifacts/'+tag+'-'+id+'.png'})
try{
  await page.goto(entry+'?shot='+shot+'&mode=walk&weather='+weather+'&quality=medium',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await rest()
  const start=await metrics()
  assert.equal(start.mode,'walk')
  assert.equal(start.presentedWeather,weather)
  const [a,b,c]=start.camera
  assert.ok(Math.hypot(a-x,b-y,c-z)<.023,'station mismatch '+start.camera)
  assert.ok(start.furniture.lamps>0)
  await snap('start')
  const advance=()=>page.waitForFunction(([x,z])=>{
    const {camera}=window.__metrics()
    return Math.hypot(camera[0]-x,camera[2]-z)>1.22
  },[x,z])
  if(mobile){
    const stick=await page.locator('#stick').boundingBox()
    assert.ok(stick)
    const finger=await page.context().newCDPSession(page)
    const touch=(type,dy=0)=>finger.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:
      [{id:0,x:stick.x+stick.width/2,y:stick.y+stick.height/2+dy}]})
    await touch('touchStart')
    try{await touch('touchMove',-38);await advance()}finally{await touch('touchEnd')}
  }else{
    await page.keyboard.down('w')
    try{await advance()}finally{await page.keyboard.up('w')}
  }
  await rest()
  const end=await metrics()
  const [i,j,k]=end.camera,d=Math.hypot(i-a,k-c)
  assert.equal(end.mode,'walk')
  assert.equal(end.presentedWeather,weather)
  assert.ok(d>1.21&&Math.abs(j-y)<.036&&end.furniture.lamps>0)
  assert.ok(((i-a)*(u-x)+(k-c)*(v-z))/(d*Math.hypot(u-x,v-z))>.999,'wrong heading')
  await snap('after')
  assert.deepEqual(errors,[])
  console.log('PASS',shot,weather,device,start.camera.map(t=>+t.toFixed(2)),d.toFixed(2),'m',start.furniture,end.furniture)
}finally{await browser.close()}
