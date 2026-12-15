/** A real trip between both ends of campus, then a walk from Youth Plaza. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'

const [tag='youth',mode='desktop',quality='medium']=process.argv.slice(2)
const mobile=mode==='mobile'
const {browser,page,errors}=await open(mobile?{width:390,height:844,mobile}:{width:1024,height:668})
page.setDefaultTimeout(80000)
const read=()=>page.evaluate(()=>window.__metrics())
const press=sel=>mobile?page.tap(sel):page.click(sel)
const settle=async(scene,mode='aerial')=>{
  await page.waitForFunction(([scene,mode])=>{
    const m=window.__metrics()
    return m.mode===mode&&(mode==='walk'||m.scene===scene)&&!m.loading&&!m.flight&&
      !m.drawing&&!m.fast&&m.scale===1&&m.frames>0
  },[scene,mode])
  const m=await read(),here=scene==='youthWalk'
  assert.equal(m.plazaLeaves,here)
  assert.equal(m.detail.includes('youth'),here)
  assert.equal(m.detail.includes('w599571305'),here)
  console.log(scene,mode,m.geometry,m.textures,m.active.length,m.nearTrees,m.plazaLeaves)
  return m
}
try{
  await page.goto(entry+'?scene=youthWalk&quality='+quality,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  const initial=await settle('youthWalk')
  for(let i=0;i<2;i++){
    await press('#sceneNext')
    await settle('eastPorch')
    await press('#sceneBack')
    const back=await settle('youthWalk')
    assert.deepEqual(back.camera,initial.camera)
    assert.deepEqual(back.detail,initial.detail)
    assert.deepEqual([...back.active].sort(),[...initial.active].sort())
    assert.ok(back.geometry<=initial.geometry+2,'extra geometry after return')
  }
  await page.screenshot({path:'artifacts/'+tag+'-return.png'})
  await press('#walk')
  const start=await settle('youthWalk','walk')
  assert.ok(Math.hypot(initial.camera[0]-start.camera[0],initial.camera[2]-start.camera[2])<.03)
  await page.keyboard.down('w')
  try{
    await page.waitForFunction(([x,,z])=>{
      const [a,,b]=window.__metrics().camera
      return Math.hypot(x-a,z-b)>3.6
    },start.camera)
  }finally{await page.keyboard.up('w')}
  const end=await settle('youthWalk','walk')
  assert.ok(Math.hypot(initial.camera[0]-end.camera[0],initial.camera[2]-end.camera[2])>3.6)
  await page.screenshot({path:'artifacts/'+tag+'-approach.png'})
  assert.deepEqual(errors,[])
  console.log('PASS',mode,'two round trips, bridge end to plaza',end.camera)
}finally{await browser.close()}
