/** Exercise the production navigation controller and the measured CSS
 * safe area together. Reproject the two world-space end points from the
 * actual settled camera rather than assuming the intended preset held. */
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import * as T from 'three'
import {open,entry,viewTimeout} from './browser.mjs'

const [tag='short',quality='medium',group='both']=process.argv.slice(2)
assert(['home','stairs','both','office'].includes(group))
const bundled=await build({stdin:{resolveDir:process.cwd(),contents:`
  export {bridgeFrame,bridgeSill,bridgeSlab} from './src/model/axialPlan'
  export {courtStep} from './src/model/artStepPlan'
  export {officeStepCorners} from './src/model/mingyuanPlaza'
`},platform:'node',format:'esm',bundle:true,write:false})
const {bridgeFrame,bridgeSill,bridgeSlab,courtStep,officeStepCorners}=await import(
  'data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].contents).toString('base64'))
const tiny=[568,320,0,0],landscape=[844,390,21,44],portrait=[390,844,34,0]
const {page,browser,errors}=await open({mobile:true,width:tiny[0],height:tiny[1]})
const client=await page.context().newCDPSession(page)
page.setDefaultTimeout(viewTimeout(170000))

async function inspect(name,size,scene=''){
  const [width,height,bottom,edge]=size
  await client.send('Emulation.setSafeAreaInsetsOverride',{insets:{bottom,left:edge,right:edge}})
  await page.setViewportSize({width,height})
  await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height])
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
  await page.waitForFunction(id=>{
    const m=window.__metrics()
    return (m.scene||'')===id&&m.mode==='aerial'&&m.frames>0&&m.scale===1&&
      !m.flight&&!m.fast&&!m.drawing&&!m.loading&&m.presentedWeather===m.weather
  },scene)
  const {camera,focus,fov,shift,roll,bar,dock,misses}=await page.evaluate(scene=>{
    const {camera,focus,fov,shift,roll}=window.__metrics()
    const controls=['aerial','walk','tour','scenic','reset','weather']
    controls.push(...(scene?['sceneTitle','sceneClose','sceneLink','sceneBack','sceneNext']:
      ['pin-long','pin-w599647565','pin-r9454822']))
    const misses=controls.filter(id=>{
      const el=document.getElementById(id)
      const hit=id.startsWith('pin-')?el.querySelector('span'):el
      const {left,top,width,height}=hit.getBoundingClientRect()
      return !width||!height||!el.contains(document.elementFromPoint(left+width*.5,top+height*.5))
    })
    const box=id=>document.getElementById(id).getBoundingClientRect()
    return {camera,focus,fov,shift,roll,bar:box(scene?'sceneStrip':'modes').top,
      dock:innerHeight-box('modes').bottom,misses}
  },scene)
  const cam=new T.PerspectiveCamera(fov,width/height,.13,5000)
  cam.position.fromArray(camera)
  cam.lookAt(...focus)
  cam.rotateZ(roll*Math.PI/180)
  cam.updateMatrixWorld()
  const {west,width:span,base,foot}=courtStep
  const office=scene==='mingyuanPhoto'
  const edgePoints=office?officeStepCorners():scene?[west,west+span].map(x=>[x,base,foot]):
    [-bridgeSlab.outer,bridgeSlab.outer].map(z=>bridgeFrame.p(-4,bridgeSill,z))
  const y=edgePoints.map((p,i)=>{
    const v=new T.Vector3(...p).project(cam)
    // The left end of the office steps continues out of a narrow
    // frame. Its height still bounds the visible part of the edge.
    const x=v.x+shift[0]*2
    assert(Math.abs(v.z)<1)
    if(office&&i===0&&width/height<1.1)assert(x<0&&x>-1.4)
    else assert(Math.abs(x)<1)
    return (.5-.5*v.y+shift[1])*height
  })
  const gap=bar-Math.max(...y)
  console.log(name,width,height,'dock',dock,'offset',+(shift[1]*height).toFixed(2),
    'gap',gap.toFixed(2),'missed',misses)
  await page.screenshot({path:'artifacts/'+tag+'-'+name+'.png',animations:'disabled'})
  assert.deepEqual(misses,[])
  assert(dock>=bottom+17)
  assert(gap>=(scene?10:3.5),'lower edge obscured '+gap)
  return {camera,focus,fov,shift}
}
async function visit(scene=''){
  await client.send('Emulation.setSafeAreaInsetsOverride',{insets:{bottom:0,left:0,right:0}})
  await page.setViewportSize({width:tiny[0],height:tiny[1]})
  await page.goto(entry+'?quality='+quality+(scene?'&scene='+scene:''),{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
}
try{
  if(group==='office'){
    const office='mingyuanPhoto'
    await visit(office)
    const from=await inspect('office-short',tiny,office)
    await inspect('office-wide',landscape,office)
    await inspect('office-tall',portrait,office)
    const again=await inspect('office-return',tiny,office)
    assert.deepEqual(again,from)
    await page.tap('#walk')
    await page.waitForFunction(()=>window.__metrics().mode==='walk')
    const foot=await page.evaluate(()=>window.__metrics())
    assert(Math.abs(foot.fov-69)<.001)
    assert(foot.shift.every(v=>Math.abs(v)<.00001))
    assert(Math.hypot(...[0,2].map(i=>foot.camera[i]-from.camera[i]))<.015)
  }
  if(group==='home'||group==='both'){
    await visit()
    const short=await inspect('home-short',tiny)
    assert(short.shift[1]<0)
    await inspect('home-wide',landscape)
    const tall=await inspect('home-tall',portrait)
    assert.equal(Math.abs(tall.shift[1]),0)
    const again=await inspect('home-return',tiny)
    assert(Math.abs(again.shift[1]-short.shift[1])<.00001)
    await page.tap('#walk')
    await page.waitForFunction(()=>window.__metrics().mode==='walk')
    const walk=await page.evaluate(()=>window.__metrics())
    assert(Math.abs(walk.shift[1])<.00001)
    assert(Math.hypot(...walk.camera.map((v,i)=>v-[-123.52,1.82,193.52][i]))<.14)
    await page.tap('#reset')
    const reset=await inspect('home-reset',tiny)
    assert(Math.abs(reset.shift[1]-short.shift[1])<.00001)
  }
  if(group==='stairs'||group==='both'){
    const stairs='artStairPhoto'
    await visit(stairs)
    await inspect('steps-short',tiny,stairs)
    await inspect('steps-wide',landscape,stairs)
    await inspect('steps-tall',portrait,stairs)
  }
  assert.deepEqual(errors,[])
  console.log('PASS',group)
}finally{await browser.close()}
