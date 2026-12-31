/** Hold actual submitted frames for comparison. No changes to the
 * camera, scene, graphics layers, normal loading or input handlers. */
import {strict as assert} from 'node:assert'
import {open,entry,viewTimeout} from './browser.mjs'
const [tag='jing',device='mobile',root='diagnostic',shot='jingxingLine']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL,'Use the local VITE_PROFILE build')
assert.match(tag,/^[\w-]+$/)
assert.ok(['desktop','mobile'].includes(device))
assert.ok(['jingxingLine','jingxingPark'].includes(shot))
const mobile=device==='mobile'
const {browser,page,errors}=await open({...mobile?{width:390,height:844,mobile}:{width:1080,height:680},root})
page.setDefaultTimeout(viewTimeout(120000))
const release=()=>page.evaluate(()=>{document.body.dataset.ready='campus'})
const settle=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return !m.fast&&!m.drawing&&!m.loading&&m.scale===1
})
async function sample(stage){
  const m=await page.evaluate(()=>{
    const metrics=window.__metrics(),w=window.profileScene
    const rows=w.furniture.root.children.filter(a=>a.visible&&a.name.startsWith('景行路')&&a.count)
    return {...metrics,rows:rows.map(a=>[a.geometry.index.count/3,a.count])}
  })
  assert.equal(m.mode,'walk')
  assert.ok(m.software&&m.rows.length)
  const count=m.rows.reduce((s,[,n])=>s+n,0)
  assert.ok(count>0&&count<=63)
  await page.screenshot({path:'artifacts/'+tag+'-'+stage+'.png'})
  console.log(stage,m.fast,m.frames,m.camera.map(n=>+n.toFixed(3)),m.draws,m.triangles,m.rows)
  // Current detailed frames are the only ones with over 1,000 triangles.
  const near=m.rows.reduce((sum,[size,n])=>sum+(size>1000?n:0),0)
  return {m,count,near}
}
try{
  await page.addInitScript(()=>{
    const observer=new MutationObserver(()=>{
      if(document.body?.dataset.ready!=='campus')return
      observer.disconnect()
      document.body.dataset.ready='probe'
    })
    observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-ready']})
  })
  await page.goto(entry+'?mode=walk&shot='+shot+'&quality=medium',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=probe]')
  await page.waitForSelector('#loader',{state:'hidden'})
  const first=await sample('first')
  await release()
  await settle()
  const full=await sample('full')
  await page.keyboard.down('w')
  try{
    await page.waitForFunction(start=>{
      const m=window.__metrics()
      if(!m.fast||m.frames<=start.frames||Math.hypot(m.camera[0]-start.x,m.camera[2]-start.z)<.08)return false
      document.body.dataset.ready='probe'
      return true
    },{frames:full.m.frames,x:full.m.camera[0],z:full.m.camera[2]})
  }finally{await page.keyboard.up('w')}
  const moving=await sample('moving')
  await release()
  await settle()
  const after=await sample('after')
  assert.ok(first.m.fast&&moving.m.fast&&!full.m.fast&&!after.m.fast)
  assert.deepEqual(first.m.camera,full.m.camera)
  assert.equal(first.count,full.count)
  assert.ok(first.near<full.near,'missing first refinement')
  assert.ok(moving.near<after.near,'missing detail on release')
  assert.ok(after.count>=full.count*.8,'lost the parked row after walking')
  assert.ok(Math.hypot(moving.m.camera[0]-full.m.camera[0],moving.m.camera[2]-full.m.camera[2])>.079)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
