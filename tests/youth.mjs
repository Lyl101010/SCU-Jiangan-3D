/** A real trip between both ends of campus, then a walk from Youth Plaza. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'

const [tag='youth',mode='desktop',quality='medium']=process.argv.slice(2)
const mobile=mode==='mobile'
const trace=process.argv[5]==='trace'
if(trace&&process.env.CAMPUS_URL)throw Error('Trace requires an isolated local profile build')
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
  if(trace){
    const lifecycle=await page.evaluate(()=>{
      const world=window.profileScene
      if(!world)throw Error('Use VITE_PROFILE=1 in a temporary build')
      const pending=window.probedGeometries??=new Map()
      const retained=new Set(),active=new Set(),residents=new Set()
      const counts={near:0,coarse:0,tiles:0,other:0}
      const note=(o,kind)=>{
        const g=o.geometry
        // The pinned Three r-version registers a WebGLGeometries disposal
        // listener once when a geometry is first used by this renderer.
        if(!g||active.has(g.id)||!g._listeners?.dispose?.length)return
        active.add(g.id)
        const key=g.id
        if(pending.has(key))retained.add(key)
        else{
          pending.set(key,kind)
          g.addEventListener('dispose',()=>pending.delete(key))
        }
        counts[kind]++
        if(kind==='coarse')residents.add(key)
      }
      for(const o of world.landmarks){
        o.coarse.traverse(child=>note(child,'coarse'))
        if(o.detail)o.current.traverse(child=>note(child,'near'))
      }
      for(const t of world.tiles.values())t.root?.traverse(child=>note(child,'tiles'))
      world.scene.traverse(child=>note(child,'other'))
      const missing=[...pending].filter(([id])=>!active.has(id))
      const previous=window.previousResidents
      const extra=previous?[...residents].filter(id=>!previous.has(id)).length:0
      window.previousResidents=residents
      return {count:active.size,...counts,extra,reused:retained.size,missing}
    })
    console.log('Trace',JSON.stringify(lifecycle))
    assert.deepEqual(lifecycle.missing,[],'geometry detached without disposal')
  }
  return m
}
try{
  await page.goto(entry+'?scene=youthWalk&quality='+quality,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  const initial=await settle('youthWalk')
  let prior
  for(let i=0;i<3;i++){
    await press('#sceneNext')
    await settle('eastPorch')
    await press('#sceneBack')
    const back=await settle('youthWalk')
    assert.deepEqual(back.camera,initial.camera)
    assert.deepEqual(back.detail,initial.detail)
    assert.deepEqual([...back.active].sort(),[...initial.active].sort())
    // A first trip can upload pre-existing coarse models for the other
    // side of campus. No new region should enter on the following trips.
    if(prior){
      assert.equal(back.geometry,prior.geometry,'repeat trip increased geometry count')
      assert.equal(back.textures,prior.textures,'repeat trip increased texture count')
    }
    prior=back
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
  console.log('PASS',mode,'three round trips, bridge end to plaza',end.camera)
}finally{await browser.close()}
