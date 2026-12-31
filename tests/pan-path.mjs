/** Fixed camera path on a local VITE_PROFILE=1 build. Four submissions
 * per readback. The first traversal includes any first uses seen from the
 * moving camera. Later traversals reuse the same scene, poses and clock.
 * Optional comma-separated groups skip just their main-view draws. For
 * example, landmarks,ground,id:w599647565,area:entrance. Changing occlusion
 * changes other work, so deltas cannot be added or read as isolated costs.
 * The durations include the software driver queue, NOT on-screen FPS. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [name='pan',root='diagnostic',device='mobile',steps='32',variants='full']=process.argv.slice(2)
assert.ok(['desktop','mobile'].includes(device))
assert.match(name,/^[\w-]+$/)
const count=Number(steps),mobile=device==='mobile'
assert.ok(Number.isInteger(count)&&count>=8&&count%4===0&&count<=64)
const select=variants.split(',')
assert.ok(select.length&&select.length<=16&&select.every(v=>/^[a-z]+(?::[\w-]+)?$/.test(v)))
const {browser,page,errors}=await open({root,...mobile?{width:390,height:844,mobile,deviceScaleFactor:2}:{width:1280,height:800}})
page.setDefaultTimeout(viewTimeout(240000))
try{
  await page.goto(entry+'?quality=medium',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForFunction(()=>{
    const m=window.__metrics()
    return m.frames>1&&!m.fast&&!m.loading&&!m.drawing
  })
  const setup=await page.evaluate(n=>{
    document.body.dataset.ready='probe'
    const w=window.profileScene,nav=window.profileNav
    if(!w?.software)throw Error('Use a local software diagnostic build')
    const {scene,camera,renderer:r}=w,gl=r.getContext(),pixel=new Uint8Array(4)
    const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    sync()
    const start=camera.position.clone(),poses=[]
    let t=performance.now()*.001
    nav.last=t
    nav.keys.add('ArrowRight')
    for(let i=0;i<n;i++){
      t+=.16
      nav.tick(t)
      poses.push({eye:camera.position.clone(),focus:nav.focus.clone(),q:camera.quaternion.clone()})
    }
    nav.keys.delete('ArrowRight')
    const total=start.distanceTo(poses.at(-1).eye)
    const labels=new Map([
      [w.visitors.root,'people'],[w.details.trees,'crowns'],[w.grove.root,'near'],[w.grove.walking,'near'],
      [w.details.groundCover,'shrubs'],[w.shorePlants.root,'near'],[w.furniture.root,'street'],
      [w.water.mesh,'water'],[w.atmosphere.sky,'sky'],[w.distant?.mesh,'distant'],
      [w.surfaces?.group,'ground'],[w.skyline?.mesh,'skyline'],...w.landmarks.map(b=>[b.coarse,'landmarks'])
    ])
    let muted='full',counts=Object.create(null),part=[]
    const ids=new Map(w.landmarks.map(b=>[b.coarse,b.id]))
    const others=new Set()
    const lookup=new WeakMap(),render=r.renderBufferDirect
    r.renderBufferDirect=function(eye,stage,geo,m,object,sub){
      let groups
      if(eye===camera&&stage===scene){
        groups=lookup.get(object)
        if(!groups){
          let p=object
          while(p.parent&&p.parent!==scene)p=p.parent
          const group=labels.get(p)||(p.name==='草地、道路与岸线'?'ground':'other')
          const src=w.motion.regular.get(object)??w.motion.regular.get(object.parent)??m
          groups=[group]
          if(group==='landmarks')groups.push('id:'+ids.get(p))
          if(src.userData.physicalArea)groups.push('area:'+src.userData.physicalArea)
          if(src.name)groups.push('material:'+src.name)
          lookup.set(object,groups)
          if(group==='other')others.add([p.name,object.name,m.name,m.type].join('/'))
        }
        if(groups.includes(muted)||muted==='all')return
        for(const group of groups)counts[group]=(counts[group]||0)+1
      }
      const before=r.info.programs.length
      const result=render.call(this,eye,stage,geo,m,object,sub)
      if(r.info.programs.length>before)part.push([groups,object.name,m.name])
      return result
    }
    window.track=key=>{
      muted=key
      counts=Object.create(null)
      const blocks=[],frames=[]
      w.clock=w.env.clock.value=2
      w.lastRender=w.stageAt=t
      for(let j=0;j<n;j+=4){
        const from=performance.now()
        for(let i=j;i<j+4;i++){
          const {eye,focus,q}=poses[i]
          camera.position.copy(eye)
          camera.quaternion.copy(q)
          nav.focus.copy(focus)
          part=[]
          const a=performance.now()
          if(!w.render(t+=.16,nav.focus,true)||!w.fast)throw Error('No moving submission')
          const ms=performance.now()-a
          const {calls,triangles}=r.info.render
          frames.push({i,ms,calls,triangles,part})
        }
        sync()
        blocks.push(performance.now()-from)
      }
      if(gl.getError()!==gl.NO_ERROR)throw Error('Invalid GL state')
      return {frames,blocks,counts,key,others:[...others],width:w.canvas.width,height:w.canvas.height}
    }
    return {total,poses:poses.map(p=>p.eye.toArray()),dpr:devicePixelRatio}
  },count)
  assert.ok(setup.total>count*5)
  const runs=[]
  const warm=select[0]==='full'?select:['full',...select]
  for(const key of ['full',...warm,...warm.toReversed()]){
    const row=await page.evaluate(k=>window.track(k),key)
    if(runs.length===0){
      const overview=Object.fromEntries(Object.entries(row.counts).filter(([name])=>!name.includes(':')))
      console.log('Track',setup.total.toFixed(1),'m',row.width,row.height,overview)
      for(const target of select)if(!['all','full'].includes(target))
        assert.ok(row.counts[target],'Group absent on this path: '+target)
    }
    if(key!=='full'&&key!=='all'){
      assert.ok(runs[0].counts[key]&&!row.counts[key],'No omitted '+key)
    }
    console.log(runs.length?key:'first',Math.round(row.blocks.reduce((a,b)=>a+b)/count),
      'ms',row.blocks.map(t=>Math.round(t/4)).join(' '),'links',row.frames.flatMap(f=>f.part).length)
    if(runs.length){
      assert.equal(row.width,runs[0].width)
      assert.equal(row.height,runs[0].height)
      const repeat=runs.find(r=>r.key===key)
      if(repeat){
        assert.deepEqual(row.counts,repeat.counts)
        assert.deepEqual(row.frames.map(f=>[f.calls,f.triangles]),repeat.frames.map(f=>[f.calls,f.triangles]))
      }
    }
    runs.push(row)
    await writeFile('artifacts/'+name+'.json',JSON.stringify({setup,runs},null,2))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
