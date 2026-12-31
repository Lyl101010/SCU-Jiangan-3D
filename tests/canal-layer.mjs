// Exercise the real rendering path at the poster visibility boundaries.
// Run on an isolated VITE_PROFILE=1 build. No clock or network assumptions.
import assert from 'node:assert/strict'
import {open,entry,viewTimeout} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [root='diagnostic']=process.argv.slice(2)
const {browser,page,errors}=await open({root,width:390,height:844,mobile:true})
page.setDefaultTimeout(viewTimeout(120000))
try{
  await page.goto(entry+'?quality=medium',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForFunction(()=>{
    const m=window.__metrics()
    return m.frames>1&&!m.drawing&&!m.loading&&!m.fast
  })
  const states=await page.evaluate(()=>{
    const w=window.profileScene,n=window.profileNav
    if(!w?.software)throw Error('Need a local VITE_PROFILE software build')
    document.body.dataset.ready='probe'
    const centre=w.landmarks.find(o=>o.id==='park-display').center
    const get=()=>w.scene.getObjectByName('park-pictures')
    if(get())throw Error('Picture texture loaded on home screen')
    const c=w.camera,t=performance.now()*.001
    const seen=new Set(),record=[]
    let i=0,maps=0,materials=0
    for(const d of [73,71,76,89,91,78,65,11,13,130]){
      c.position.set(centre[0]-d,1.65,centre[1])
      n.focus.set(centre[0],1.2,centre[1])
      c.lookAt(n.focus)
      if(!w.render(t+.16*(++i),n.focus,true)||!w.fast)throw Error('Expected a moving frame')
      const art=get()
      if(art){
        const mesh=art.children[0]
        if(art.children.length!==1||mesh.geometry.index.count!==36||
          !mesh.layers.test(c.layers)||!mesh.visible||!art.visible)throw Error('Unexpected display mesh')
        const m=mesh.material
        if(!seen.has(m)){
          seen.add(m)
          m.map.addEventListener('dispose',()=>maps++)
          m.addEventListener('dispose',()=>materials++)
        }
      }
      record.push([d,!!art,seen.size,maps,materials])
    }
    return record
  })
  assert.deepEqual(states.map(s=>s[1]),[false,true,true,true,false,false,true,true,true,false])
  assert.deepEqual(states.at(-1).slice(2),[2,2,2])
  for(const [,active,n,mats,maps] of states){
    assert.equal(mats,maps)
    assert.equal(n-maps,+active)
  }
  console.log('No pictures on home, two visits, two materials and two textures released')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
