import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus,Point} from '../src/core/types'
import {inside} from '../src/core/polygon'
import {signedArea} from '../src/core/geometry'
import {views,frameView} from '../src/core/views'
import {canalWater} from '../src/core/elevation'
import {canalHit,canalSite,canalAxis,edge,opposite,run,rise,seatZ,blocks,deckTop} from '../src/model/canalPlan'
import {canalSurfaces} from '../src/model/canalSurface'
import approach from '../data/canal-approach.json'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Ground} from '../src/navigation/ground'
import type {Plant} from '../src/world/planting'
import type {Materials} from '../src/world/materials'
import {Batch,release} from '../src/model/batch'
import {canalGarden} from '../src/model/canalGarden'
import {attachFrondShade} from '../src/world/canalShadow'
import {roadGarden} from '../src/model/canalBridge'
import {pots,hedges,canalSprays,wellSprays,potSoil} from '../src/model/canalBeds'
import {alleyTree,avenue,canalDetailDistance,canalLamps,causewayBlocks,history} from '../src/model/canalGardenPlan'

// Keep the canal opening visible below the phone header and above the
// bottom controls. A centred start can otherwise hide both rows of trees.
function phoneCanal(){
  for(const ratio of [.36,.4,390/844,.54,.64,1]){
    function project(name:string){
      const view=frameView(name,ratio)!
      const camera=new T.PerspectiveCamera(view.fov,ratio,.13,4700)
      camera.position.set(...view.eye)
      camera.lookAt(...view.aim)
      camera.updateMatrixWorld()
      return (u:number,v:number,y=0)=>{
        const [x,z]=canalAxis.q(u,v)
        const p=new T.Vector3(x,y,z).project(camera)
        assert.ok(p.z>0&&p.z<1)
        return [(1+p.x)/2,(1-p.y)/2]
      }
    }
    const aerial=project('plazaAerial')
    for(const [u,v] of [[-96,-45],[-96,37],[-206,-4],[-55,-18],[-55,11]]){
      const [x,y]=aerial(u,v)
      assert.ok(x>.06&&x<.94&&y>.105&&y<.76)
    }
    const opening=project('canalOpening')
    for(const [u,v] of [[-55,-18.75],[-55,11.75],[-40,-16.1],[-40,12.96],[0,-6.4],[0,6.4]]){
      const [x,y]=opening(u,v)
      assert.ok(x>.018&&x<.935&&y>.26&&y<.72)
    }
    const eye=project('canalEntry')
    const [left,leftY]=eye(4,-5.9,canalWater)
    const [right,rightY]=eye(4,5.9,canalWater)
    assert.ok(left>.005&&left<.36&&right>.64&&right<.995)
    assert.ok(Math.max(leftY,rightY)<.68&&Math.min(leftY,rightY)-eye(54,0,canalWater)[1]>.04)
    // Returning along the bank, the near corner of the pool lies within
    // the view, clear of the phone's vertical tools.
    const [x,y]=project('canalReturn')(.47,-6.69,canalWater)
    assert.ok(x>.44&&x<.846&&y>.56&&y<.78)
  }
}

export function checkCanal(data:Campus,ground:Ground,trees:Plant[]){
  phoneCanal()
  const pools=canalSite(data)
  for(const pool of pools){
    for(const x of [-2,0,2])for(const z of [.1,1.13])
      assert.equal(canalHit(data,pool.point(x,z)),pool.east?'culture-walk':'culture-west')
    for(const u of pool.weirs)assert.equal(canalHit(data,canalAxis.q(u,0)),'w604526845')
  }
  for(const x of [-12,0,11.26])for(const r of [-19,0,18])
    assert.equal(canalHit(data,avenue.q(x,r)),'corridor-bridge')
  assert.equal(canalHit(data,canalAxis.q(390,18)),undefined)
  const {stone,benches,aprons}=canalSurfaces(data)
  assert.equal(aprons.size,5)
  assert.equal([...aprons].filter(a=>a.id==='canal-grove').length,2)
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const base=new T.Mesh(stone.bake(),mat),seats=new T.Mesh(benches.bake(),mat)
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
  for(const g of [stone,benches]){
    assert(g.indices.length&&g.positions.every(Number.isFinite)&&g.uvs.every(Number.isFinite))
    assert.equal(g.positions.length*2,g.uvs.length*3)
  }
  let checks=0,runs=0
  const height=(p:Point,y:number,seat=false)=>{
    ray.ray.origin.set(p[0],5,p[1])
    const hits=ray.intersectObject(seat?seats:base,false)
    assert.ok(hits.length&&Math.abs(hits[0].point.y-y)<.0001,'stone height at '+p)
    if(seat)assert.equal(ground.at(...p),null)
    else assert.equal(ground.at(...p),y,'walk level at '+p)
    checks++
  }
  function step(a:Point,b:Point){
    return ground.move(a,b[0]-a[0],b[1]-a[1])
  }
  const through=(a:Point,b:Point)=>{
    const q=step(a,b)
    assert.ok(Math.hypot(q[0]-b[0],q[1]-b[1])<.0001,'stopped at '+q+' before '+b)
    runs++
  }
  assert.equal(blocks.length,13)
  for(const pool of pools){
    const {point,local,origin,plan,sides,id}=pool
    const water=data.areas.find(a=>a.id===id)!
    assert.ok(inside(origin,plan)&&inside(origin,water.plan))
    assert.ok(Math.abs(signedArea(plan[0]))>104&&Math.abs(signedArea(plan[0]))<110)
    for(const x of blocks){
      const p=point(x,seatZ)
      assert.ok(inside(p,plan))
      height(p,deckTop+.341,true)
      const q=step(point(x,.17),p)
      assert.ok(local(q)[1]>seatZ+.51)
    }
    // Five tracks between bank stations 1.68 m beyond each end. The
    // farthest tracks pass just inside the stones and the exposed edge.
    for(const z of [-.9,0,.62,1.75,2.63]){
      const [p,q]=sides.map(({limits,shore})=>{
        const l=limits(-1.68)
        const a=local(shore(l[1],-1.68)),b=local(shore(l[2],-1.68))
        return point(a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]),z)
      })
      through(p,q)
      through(q,p)
      for(let j=0;j<=64;j++)height([p[0]+(q[0]-p[0])*j/64,p[1]+(q[1]-p[1])*j/64],deckTop)
    }
    // The previous exhibition slab blocked one of the west approaches.
    const [a,b]=[-28,28].map(x=>point(x,.6))
    through(a,b)
    through(b,a)
    for(const z of [edge,opposite]){
      const p=step(origin,point(0,2*z))
      const r=local(p)[1]
      assert.ok(r>=edge+.239&&r<=opposite-.239)
    }
    for(const {shore,limits} of sides){
      const [start,l,r,end]=limits(0)
      for(let u=start+4;u<end-4;u+=6.13){
        if(u>l-4&&u<r+4)continue
        const a=shore(u,-.87),b=shore(u,run*1.49)
        height(a,deckTop)
        height(shore(u,run*.5),deckTop-rise)
        height(b,deckTop-2*rise)
        through(a,b)
        through(b,a)
        const [x,z]=step(a,shore(u,3))
        assert.equal(ground.at(x,z),deckTop-2*rise)
        assert.equal(ground.at(...shore(u,run*1.8)),null)
      }
    }
    for(const u of pool.weirs)assert.equal(ground.at(...canalAxis.q(u+.11,0)),null)
  }
  const entrance=[...aprons].find(a=>a.id==='canal-mouth')!
  const pits=entrance.plan.slice(1)
  assert.equal(pits.length,16)
  for(const hole of pits){
    assert.equal(hole.length,4)
    const inPit=trees.filter(([x,z])=>inside([x,z],[hole]))
    assert.equal(inPit.length,1)
    const [[x,z]]=inPit
    assert.equal(ground.at(x,z),null)
    for(const [a,b] of hole)
      assert.ok(Math.abs(Math.hypot(a-x,b-z)-Math.SQRT2*approach.pitRadius)<.011)
  }
  // Follow both old/new seams. Probe actual stone triangles as well as
  // Ground so a gap in either representation fails independently.
  for(const v of [-10,-8,-4,0,5,8,10]){
    const a=canalAxis.q(-52,v),b=canalAxis.q(-3.8,v)
    through(a,b)
    through(b,a)
    for(let u=-48;u< -3.85;u+=2.1)height(canalAxis.q(u,v),deckTop)
  }
  for(const u of [-37,-34,-32]){
    const a=canalAxis.q(u,-39.5),b=canalAxis.q(u,31.9)
    through(a,b)
    through(b,a)
    for(let v=-39;v<32;v+=2.43)height(canalAxis.q(u,v),deckTop)
  }
  const walls=new OrbitWalls(data)
  assert.equal(approach.beds.length,6)
  for(const [u,start,end,width,h] of approach.beds){
    const v=(start+end)*.5
    const p=canalAxis.q(u,v)
    assert.equal(ground.at(...p),null)
    assert.equal(walls.clear(canalAxis.p(u,h-.04,v)),false)
    assert.ok(walls.clear(canalAxis.p(u,h+.68,v)))
    for(const sign of [-1,1]){
      const a=canalAxis.q(u+sign*(width*.5+.61),v)
      assert.notEqual(ground.at(...a),null)
      const stop=canalAxis.local(step(a,p))
      assert.ok((stop[0]-u)*sign>width*.5)
    }
  }
  const holes=[...aprons].filter(a=>a.id==='canal-grove').flatMap(a=>a.plan.slice(1))
  const roots=trees.filter(([x,z])=>alleyTree(x,z))
  assert.equal(holes.length,220)
  assert.equal(roots.length,holes.length)
  for(const hole of holes){
    const found=roots.filter(([x,z])=>inside([x,z],[hole]))
    assert.equal(found.length,1)
    const [x,z]=found[0]
    const delta=Math.max(...hole.map(([a,b])=>Math.abs(Math.hypot(a-x,b-z)-Math.SQRT2*history.pitRadius)))
    assert(delta<.011)
  }
  assert.equal(history.books.length*2,36)
  assert.equal(canalLamps.length,98)
  for(const {u,v} of canalLamps){
    const p=canalAxis.q(u,v)
    assert.equal(ground.at(...p),null)
    assert.ok(!holes.some(h=>inside(p,[h])))
    assert.ok(history.books.every(x=>Math.abs(x-u)>1.8))
  }
  for(const u of history.books)for(const s of [-1,1]){
    for(const d of [.4,4.1,8.2])assert.equal(ground.at(...canalAxis.q(u,s*(history.edge+d))),null)
    for(const dx of [-1.49,1.49])assert.notEqual(ground.at(...canalAxis.q(u+dx,s*(history.edge+2))),null)
  }
  const finish={use:()=>mat,floor:()=>mat} as unknown as Materials
  let pages=0,rings=0,lights=0
  for(const detail of [false,true])for(const block of causewayBlocks){
    const m=new Batch(finish)
    canalGarden({m,detail},block)
    const group=m.build(block.id)
    group.traverse(obj=>{
      if(!(obj instanceof T.Mesh))return
      const g=obj.geometry
      assert.ok(g.attributes.position.array.every(Number.isFinite))
      if(obj.name==='folio')pages+=g.index.count/6
      if(obj.name==='日历 · 装订环')rings+=obj.count
      if(obj.name==='长廊 · 金色灯罩'&&detail)lights+=obj.count
    })
    release(group)
  }
  assert.equal(pages,72)
  assert.equal(rings,540)
  assert.equal(lights,98)
  const shrubs=canalSprays()
  const lawn=causewayBlocks.flatMap(s=>wellSprays(data,s))
  assert.ok(shrubs.length>10000)
  assert.ok(shrubs.every(p=>78+p[3]*222<146)&&lawn.every(p=>78+p[3]*222<137))
  // A close view of a page on the bridge must not load the cycad row
  // 170 m behind it. Zooming across the pool can bring it back.
  const range=(id:string,name:string,zoom=1.86)=>canalDetailDistance(id,...views[name].eye,zoom)
  assert.ok(range('canal','canalHedge')<105)
  assert.ok(range('canal','canalCalendar')>211*1.2)
  assert.ok(range('canal','canalCalendar',4.5)<211)
  assert.ok(range('canal-gym','canalHedge')>211*1.2)
  assert.ok(range('canal-west','canalHedge')<105)
  for(const {id} of causewayBlocks)assert.ok(range(id,'home')>211)
  const allWells=[...holes,...pits]
  // Test off-centre points as well. The trunk alone must not pass this
  // check, and the camera must still be able to go round a pit on foot.
  for(const ring of allWells){
    assert.equal(ring.length,4)
    const [x,z]=ring[0],[a,b]=ring[2]
    const u=(x+a)*.5,v=(z+b)*.5
    for(const [px,pz] of ring)assert.equal(ground.at(u+.63*(px-u),v+.63*(pz-v)),null)
  }
  assert.equal(lawn.length,59*allWells.length)
  for(const [x,,z] of lawn)assert.ok(allWells.some(h=>inside([x,z],[h])))
  assert.equal(pots.length,16)
  assert.equal(hedges.length,14)
  for(const {x,r} of [...pots,...hedges])assert.equal(ground.at(...avenue.q(x,r)),null)
  for(const {x,r} of pots){
    const side=Math.sign(x)
    const inner=avenue.q(side*13.438,r)
    assert.equal(ground.at(...inner),.13)
    ray.ray.origin.set(inner[0],5,inner[1])
    const hit=ray.intersectObject(base,false)[0]
    assert(hit&&Math.abs(hit.point.y-.125)<.00001)
    const stop=step(avenue.q(side*10,r),avenue.q(x,r))
    assert(Math.abs(avenue.local(stop)[0])<13.81)
  }
  for(const x of [-13.5,-11.5,-9,-7,7,9,11.5,13.5]){
    const a=avenue.q(x,-27),b=avenue.q(x,23)
    through(a,b)
    through(b,a)
  }
  const shoulder=data.areas.find(a=>a.id==='canal-shoulder')!.plan
  assert(Math.abs(signedArea(shoulder[0]))>12)
  for(const detail of [true,false]){
    const m=new Batch(finish)
    roadGarden({m,detail})
    const garden=m.build('canal')
    garden.updateMatrixWorld(true)
    for(const {cycad:{root:[x,y,z]}} of pots){
      assert.equal(y,potSoil)
      ray.ray.origin.set(x,1.9,z)
      assert(ray.intersectObject(garden,true).some(h=>Math.abs(h.point.y-potSoil)<.0001))
    }
    const uniform:{value:T.DataTexture|null}={value:null}
    attachFrondShade(garden,uniform)
    let released=false
    if(detail){
      const map=uniform.value!
      const {width,height,data:alpha}=map.image
      assert.ok(alpha.byteLength<=350000)
      const hits=[0,0],cover=[0,0]
      for(let i=0;i<width*height*2;i++){
        const x=Math.floor(i/2)%width
        if(alpha[i]){
          cover[i%2]++
          if(x<.72*width)hits[i%2]++
        }
      }
      console.log('Cycad shadows',cover,'pixels,',hits,'on inner pavement')
      // Both rows cast onto the stone. The east-side leaves throw a much
      // longer shadow inwards, since the model's daylight comes from the east.
      assert.ok(cover.every(x=>x>1000&&x<50000))
      assert.ok(hits[0]>300&&hits[0]<20000&&hits[1]<hits[0]*.15)
      map.addEventListener('dispose',()=>released=true)
    }
    release(garden)
    assert.equal(released,detail)
    assert.equal(uniform.value,null)
  }
  const [x,y,z]=views.culturePhoto.eye
  assert.ok(Math.hypot(x-pools[1].origin[0],z-pools[1].origin[1],y-deckTop-1.19)<.001)
  base.geometry.dispose()
  seats.geometry.dispose()
  mat.dispose()
  console.log('Promenade',pages,'pages,',rings,'rings,',lights,'lamps,',allWells.length,'tree wells,',approach.beds.length,'low hedges')
  console.log('Canal',pools.length,'crossings,',checks,'height probes,',runs,'walks')
}
