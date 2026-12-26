/** Offline Node diagnostic. No browser, WebGL, network or production build. */
import {strict as assert} from 'node:assert'
import {mkdir,readFile,unlink} from 'node:fs/promises'
import {build} from 'esbuild'
import {MathUtils,PerspectiveCamera} from 'three'

await mkdir('artifacts',{recursive:true})
const outfile='artifacts/interaction-'+process.pid+'.mjs'
await build({platform:'node',format:'esm',bundle:true,external:['three'],outfile,
  stdin:{resolveDir:process.cwd(),contents:`
    export {Labels} from './src/ui/labels'
    export {catalog} from './src/navigation/places'
    export {views,frameView} from './src/core/views'
    export {shiftLens} from './src/core/lens'
    export {MotionResolution} from './src/world/motionResolution'
    export {checkMotionResolution} from './tests/motionResolution'
    export {checkLabelOcclusion} from './tests/labelOcclusion'
  `}})
const {Labels,catalog,views,frameView,shiftLens,MotionResolution,checkMotionResolution,checkLabelOcclusion}=
  await import('../'+outfile).finally(()=>unlink(outfile))

// Feed consecutive moving submissions. Show the requested buffer at 390×844,
// DPR 2, medium (capped at 1.28). No GPU throughput is measured here.
checkMotionResolution()
for(const ms of [16.67,33.33,50,150,499,501,850,1800]){
  const motion=new MotionResolution(),changes=[]
  let current=1
  for(let i=1;i<=86;i++){
    const next=motion.before(true,true,current)
    if(next!==current){
      current=next
      const size=[390,844].map(d=>Math.floor(d*(1.28*next))).join('x')
      changes.push('#'+i+' '+size)
    }
    motion.submitted(ms*i/1000)
  }
  console.log(ms+' ms',changes.join(', ')||'full size')
}

const data=JSON.parse(await readFile('public/data/layout.json','utf8')),places=catalog(data)
checkLabelOcclusion(places)
const noop=()=>{}
const element=()=>({style:{},dataset:{},classList:{toggle:noop},append:noop,appendChild:noop,addEventListener:noop,setAttribute:noop})
globalThis.document={createElement:element,createTextNode:noop}
const camera=new PerspectiveCamera(55,1,.13,4700)
// Exercise the ordinary building picker, including every hull. Detailed
// landmark picking needs a rendered scene and is outside this diagnostic.
const nav={camera,places,index:new Map(places.map(p=>[p.id,p])),world:{data,blocks:data.buildings,landmarks:[]}}
const full=new Labels(element(),nav,noop),filtered=new Labels(element(),nav,noop)
const triangles=full.proxy.geometry.index.count/3
let rays=0,candidates=0,t=0
full.occlusion.first=caster=>{
  rays++
  const hit=caster.intersectObject(full.proxy,false)[0]
  return hit&&full.ranges.find(range=>hit.faceIndex<range.max)?.place
}
const mesh=filtered.occlusion.mesh,cast=mesh.raycast.bind(mesh)
mesh.raycast=(ray,hits)=>{
  candidates+=mesh.geometry.drawRange.count/3
  cast(ray,hits)
}
function pose(id){
  const {eye,aim,fov,roll,shift}=frameView(id,camera.aspect)??views[id]
  camera.position.fromArray(eye)
  camera.fov=fov||48
  camera.lookAt(...aim)
  camera.rotateZ(MathUtils.degToRad(roll||0))
  shiftLens(camera,shift)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
const pins=labels=>labels.placed.map(p=>[p.place.id,p.x,p.y,p.pin.style.transform])
function compare(id){
  full.draw(++t)
  filtered.draw(t)
  assert.deepEqual(pins(filtered),pins(full),id+' / '+nav.mode)
  return full.placed.length
}
function timings(id){
  pose(id)
  const old=rays,previous=candidates
  compare(id)
  const counts=[(rays-old)*triangles,candidates-previous]
  // Advance the clock beyond the 56 ms reuse window to force a layout.
  for(let i=0;i<5;i++){full.draw(++t);filtered.draw(++t)}
  const times=[[],[]]
  for(const index of [0,1,1,0,1,0,0,1,0,1,1,0,1,0,0,1]){
    const labels=index?filtered:full,start=performance.now()
    for(let j=0;j<5;j++)labels.draw(++t)
    times[index].push((performance.now()-start)/5)
  }
  const median=values=>{
    values.sort((a,b)=>a-b)
    return ((values[3]+values[4])/2).toFixed(3)
  }
  console.log(id,'triangles',counts.join(' -> '),'ms',times.map(median).join(' -> '))
}

const northwest=['northwestRows','northwestNorth','northwestMaterials'].filter(id=>Object.hasOwn(views,id))
const pickViews=['home','overview','library','lake','bridgePhoto','gymPass','wingFoyer','wingAccess','street',
  'eastLane','westLane','eastApproach',...northwest]
console.log('Northwest presets',northwest.join(', ')||'none')
for(const [w,h] of [[390,844],[1280,800]]){
  Object.assign(globalThis,{innerWidth:w,innerHeight:h})
  camera.aspect=w/h
  let layouts=0,placed=0,picks=0,hits=0
  rays=candidates=0
  for(const id of Object.keys(views)){
    pose(id)
    for(const mode of camera.position.y<13?['aerial','walk']:['aerial']){
      nav.mode=mode
      placed+=compare(id)
      layouts++
    }
  }
  assert(candidates>0&&candidates<rays*triangles)
  console.log(w+'x'+h,{views:Object.keys(views).length,layouts,placed,rays,full:rays*triangles,candidates})
  for(const id of pickViews){
    pose(id)
    nav.mode=camera.position.y<3?'walk':'aerial'
    for(const [u,v] of [[.5,.5],[.16,.38],[.86,.73],[.5,.85],[.18,.18]]){
      const x=u*w,y=v*h
      nav.selected=filtered.pick(x,y)
      compare(id)
      assert.equal(filtered.pick(x,y),nav.selected,id)
      assert.equal(full.pick(x,y),nav.selected,id)
      assert.deepEqual(filtered.proxy.geometry.drawRange,{start:0,count:Infinity})
      picks++
      if(nav.selected)hits++
      nav.selected=undefined
    }
  }
  assert(hits>0&&hits<picks)
  console.log('Picking',picks,'checks,',hits,'hits')
  nav.mode='aerial'
  for(const id of ['home','overview','westLane','eastLane'])timings(id)
}
