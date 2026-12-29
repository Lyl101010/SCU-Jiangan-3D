import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Campus} from '../src/core/types'
import {views} from '../src/core/views'
import {hallFrame,hallYaw,panel} from '../src/model/auditoriumPlan'
import {HallView,bearings,stations,glassHeight,glassZ,projectShore} from '../src/world/hallView'
import type {Plant} from '../src/world/planting'

function observe(view:HallView,name:string,done:()=>void,reverse=false){
  const {eye,aim,fov}=views[name]
  const c=new T.PerspectiveCamera(fov,1.5,.1,4000)
  c.position.set(...eye)
  c.lookAt(...aim)
  if(reverse)c.rotateY(Math.PI)
  c.updateMatrixWorld(true)
  const frustum=new T.Frustum().setFromProjectionMatrix(c.projectionMatrix.clone().multiply(c.matrixWorldInverse))
  view.detail(c,frustum,done)
}

export async function checkHallView(data:Campus,trees:Plant[]){
  const view=new HallView(data,trees)
  let changes=0
  const notify=()=>{changes++}
  observe(view,'home',notify)
  observe(view,'bridgeRail',notify,true)
  assert.equal(view.pending,false)
  assert.equal(view.texture.value,null)
  observe(view,'bridgeRail',notify)
  observe(view,'overview',notify)
  observe(view,'bridgeRail',notify)
  const until=performance.now()+6000
  while(view.pending){
    assert(performance.now()<until,'hall reflection stalled')
    await new Promise(done=>setTimeout(done,6))
  }
  const read=()=>view.texture.value
  const tex=read()
  assert(tex)
  assert.equal(tex.image.data.byteLength,110592)
  assert.equal(tex.generateMipmaps,false)
  assert.equal(tex.magFilter,T.LinearFilter)
  assert(changes>0)
  // Independent geometric ray from the bridge to the glass centre.
  const normal=new T.Vector3(Math.sin(hallYaw),-(panel.lip-panel.nose)/(panel.top-panel.deck),Math.cos(hallYaw)).normalize()
  const target=new T.Vector3(...hallFrame.p((panel.a+panel.b)*.5,glassHeight,glassZ))
  const reflected=target.sub(new T.Vector3(...views.bridgeRail.eye)).normalize().reflect(normal)
  const angle=Math.atan2(reflected.x,reflected.z)-hallYaw
  const slot=Math.floor((angle/Math.PI+.5)*bearings)
  assert.equal(slot,869)
  const hits=[0,1,2].map(layer=>{
    const at=(bearings*(Math.floor(stations/2)+layer*stations)+slot)*4
    const [e,g,b,a]=tex.image.data.slice(at,at+4)
    assert(g>0)
    const range=110*(255/g-1)
    const height=glassHeight+Math.tan(Math.PI*((e+a/256)/255-.5))*range/4
    const ray=glassHeight+range*reflected.y/Math.hypot(reflected.x,reflected.z)
    return {range,height,lit:b/255,visible:ray<height}
  })
  // Independent plan intersections in the centre of bearing 869.
  // West 12, West Dining Hall 1 and the crown at (-379.8, 286.2).
  for(const [i,[range,y]] of [[509.453,20.1],[436.607,14.2],[179.244,11.486]].entries()){
    const h=hits[i]
    assert(Math.abs(h.range-range)<10)
    assert(Math.abs(h.height-y)<.15)
    // Quantised distance is less accurate than the encoded roof angle.
    assert(Math.abs((h.height-glassHeight)/h.range-(y-glassHeight)/range)<.000025)
  }
  assert(hits[0].lit>.93)
  assert.deepEqual(hits.map(h=>h.visible),[false,false,false])
  // Lower the slope between the two buildings. The further residence
  // must still be resolved above the nearer dining room.
  assert.deepEqual(hits.map(h=>glassHeight+.01*h.range<h.height),[true,false,false])
  let freed=0
  tex.addEventListener('dispose',()=>{freed++})
  observe(view,'overview',notify)
  assert.equal(freed,1)
  assert.equal(read(),null)
  const v=tex.version
  observe(view,'bridgeRail',notify)
  assert.strictEqual(read(),tex)
  assert(tex.version>v)
  assert(!view.pending)
  console.log('Qiming glazing profile, 108 KiB, reflected ranges',hits.map(h=>h.range.toFixed(1)).join('/'),'m, evict and restore')
}

// Compare sampling densities against a dense set, not against a photo.
// 261 points span the panel at the bridge and the front, at f = 1108 px.
export function compareStations(data:Campus,trees:Plant[]){
  function sample(n:number){
    const task=projectShore(data,trees,n)
    for(;;){
      const next=task.next()
      if(next.done)return next.value.image.data
    }
  }
  const ref=sample(65)
  for(const n of [3,5,9,17]){
    const image=sample(n)
    for(const [a,b] of [[59,67.5],[-20,22]]){
      const errors=[0,2].map(layer=>{
        const e=Array.from({length:261},(_,i)=>{
          const ratio=i/260
          const column=Math.floor(((a+(b-a)*ratio)/180+.5)*bearings)
          const altitude=(map:Uint8Array|Uint8ClampedArray,k:number)=>{
            const x=ratio*(k-1),j=Math.min(k-2,Math.floor(x))
            const u=(column+bearings*(j+layer*k))*4
            const decoded=(i:number)=>map[i]+map[i+3]/256
            const v=decoded(u)+(x-j)*(decoded(u+bearings*4)-decoded(u))
            return 1108*T.MathUtils.clamp(Math.tan(Math.PI*(v/255-.5))/4,-.05,.08)
          }
          return Math.abs(altitude(image,n)-altitude(ref,65))
        }).sort((x,y)=>x-y)
        return [e.reduce((s,x)=>s+x,0)/e.length,e[247]].map(x=>x.toFixed(2)).join('/')
      })
      console.log(n,a+'°',errors.join(' '))
    }
  }
}
