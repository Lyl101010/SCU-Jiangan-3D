import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import profile from '../data/forecourt.json'
import {shiftLens} from '../src/core/lens'
import {views} from '../src/core/views'
import type {Point,Vec} from '../src/core/types'
import {specimenParts} from '../src/world/grove'
import {bridgeTree,plots,gardenLamps,gardenStructure} from '../src/model/bridgeBeds'
import {bridgeFrame,bridgeLamps,eastForecourt} from '../src/model/axial'
import {BridgeShrubs} from '../src/world/bridgeLeaves'
import {bedShoots} from '../src/model/bedShoots'
import {Batch,release} from '../src/model/batch'
import type {Materials} from '../src/world/materials'
import type {Ground} from '../src/navigation/ground'

const study=JSON.parse(readFileSync('data/bridge-garden.json','utf8'))
const {p,q}=bridgeFrame
const line=(i:number,t:number,offset=0):Point=>{
  const sign=i<4?-1:1
  return q(profile.u+t+offset/Math.SQRT2,profile.stations[i]+sign*(t-offset/Math.SQRT2))
}

/** Check the actual bars and the post locations in both meshes, so
 * dropping to the moving view cannot remove alternating bays. */
function checkRails(ground:Ground){
  for(const detail of [false,true]){
    const posts:number[]=[],bars:number[][]=[]
    eastForecourt({
      prism(){},cylinder(){},
      box([x,y,z],[w,h,d],_,yaw=0,surface){
        const [u,v]=bridgeFrame.local([x,z])
        if(Math.abs(u+.14)>1e-6)return
        if(surface==='metal'){
          assert.ok(Math.abs(yaw-Math.atan(.25))<1e-6)
          assert.equal(w,.062)
          assert.equal(h,.053)
          bars.push([v-d/2,v+d/2,y])
        }else if(y===.627){
          assert.equal(w,.328)
          assert.equal(d,.338)
          posts.push(v)
        }
      }
    },detail)
    assert.equal(posts.length,11)
    assert.equal(bars.length,6)
    for(const [start,end,n] of [[-34.95,-13.78,5],[13.78,28.17,4]]){
      for(let i=0;i<=n;i++){
        const v=start+.173+(end-start-.346)*i/n
        assert.ok(posts.some(x=>Math.abs(x-v)<1e-5))
        assert.equal(ground.at(...q(-.14,v)),null)
      }
      for(const y of [.37,.662,1.022]){
        assert.ok(bars.some(([a,b,h])=>Math.abs(a-start)+Math.abs(b-end)+Math.abs(h-y)<1e-5))
      }
    }
  }
  assert.equal(ground.at(...q(-.14,28.45)),null)
  assert.notEqual(ground.at(...q(-.14,28.55)),null)
}

export function checkGarden(ground:Ground){
  checkRails(ground)
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  assert.equal(plots.length,14)
  // Tree and paving data are generated separately. Check all eight
  // trunks, the two rings and the walkable paving in the same frame.
  const canopy=JSON.parse(readFileSync('public/data/canopy.json','utf8')) as number[][]
  assert.equal(profile.trees.length,8)
  assert.equal(canopy.filter(([x,z])=>bridgeTree(x,z)).length,8)
  // Rotation does not change the distance to the vertical midpoint.
  // Bound the vertex positions and the largest displacement in rain.
  const [bark,leaf]=specimenParts(JSON.parse(readFileSync('public/data/boughs.json','utf8'))[0],0)
  for(const geometry of [bark,leaf]){
    const coords=geometry.getAttribute('position')
    for(let i=0;i<coords.count;i++){
      const y=coords.getY(i)
      assert.ok(Math.hypot(coords.getX(i),y-.5,coords.getZ(i))<.71)
      if(geometry===leaf)assert.ok(Math.hypot(.132*y*y,.025*y)<.2)
    }
    geometry.dispose()
  }
  for(const [u,v,h] of profile.trees){
    const [x,z]=q(u,v)
    assert.ok(bridgeTree(x,z))
    assert.deepEqual(canopy.filter(([a,b])=>Math.hypot(a-x,b-z)<.08).map(t=>t.slice(2)),[[h,0]])
    assert.equal(ground.at(x,z),null,'bridge tree collision '+v)
    for(const sign of [-1,1])for(const [d,y] of [[.67,.139],[.98,.156],[1.17,.099]])
      assert.equal(ground.at(...q(u,v+sign*d)),y,'foot height at tree '+v+' offset '+d*sign)
  }
  let samples=0
  for(const plot of plots){
    const t=plot.leg/3
    assert.equal(ground.at(...q(plot.a+t*plot.dx,plot.b+t*plot.dz)),null,'solid planter')
  }
  for(const [i,v] of profile.stations.entries()){
    assert.equal(ground.at(...line(i,0,.51)),null,'lower edge clearance '+v)
    assert.equal(ground.at(...line(i,0,-.51)),null,'upper edge clearance '+v)
    for(const offset of [-.43,0,.43])for(const direction of [-1,1]){
      let at=line(i,-4*direction,offset)
      for(let j=0;j<=120;j++){
        const next=line(i,(-4+j/15)*direction,offset)
        assert.notEqual(ground.at(...next),null,'diagonal path '+i+' offset '+offset)
        at=ground.move(at,next[0]-at[0],next[1]-at[1])
        assert.ok(Math.hypot(at[0]-next[0],at[1]-next[1])<.001,'no sliding')
        samples++
      }
    }
  }
  for(const detail of [false,true]){
    const b=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const edges:Vec[][]=[],hedges:Vec[][]=[],lights:Vec[]=[],heads:Vec[]=[]
    // Record actual calls from the model, not a second reconstruction.
    const solid=b.prism.bind(b),column=b.cylinder.bind(b)
    b.prism=(plan,lo,h,c,s)=>{
      const points:Vec[]=plan[0].map(([x,z])=>[x,lo+h,z])
      if(c===0xb9a088)edges.push(points)
      if(c===0x637821)hedges.push(points)
      solid(plan,lo,h,c,s)
    }
    b.cylinder=(pt,r,h,c,s,end,n)=>{
      if(s==='lit')lights.push(pt)
      if(c===0xf3e0cb)heads.push([pt[0],pt[1]+h/2,pt[2]])
      column(pt,r,h,c,s,end,n)
    }
    gardenStructure(b,bridgeFrame,Math.atan(.25),detail)
    assert.equal(edges.length,14)
    assert.equal(hedges.length,7)
    assert.equal(heads.length,7)
    assert.equal(lights.length,7)
    for(const [i,v] of lights.entries()){
      const lamp=bridgeLamps()[i]
      assert.ok(new T.Vector3(...v).distanceTo(new T.Vector3(...lamp))<.001)
      assert.equal(ground.at(...q(...gardenLamps[i])),null)
    }
    const root=b.build('garden')
    root.updateMatrixWorld()
    // Test the real mesh after tessellation at both detail levels.
    // Stay away from chord sag on the inscribed 12-sided stone ring.
    for(const [u,v] of profile.trees)for(const sign of [-1,1]){
      for(const [d,y] of [[.18,.139],[.67,.139],[.98,.156],[1.17,.099]]){
        const point=p(u,1,v+d*sign)
        const ray=new T.Raycaster(new T.Vector3(...point),new T.Vector3(0,-1,0),0,1)
        const hit=ray.intersectObject(root,true)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.001,'tree surface at '+v+' offset '+d*sign)
      }
    }
    let rays=0
    for(let i=0;i<7;i++)for(const y of [.14,.459,.547,.75,1.67]){
      for(const shift of [-.46,0,.46]){
        const at=(t:number)=>{const [x,z]=line(i,t,shift);return new T.Vector3(x,y,z)}
        const from=at(-4),delta=at(4).sub(from),len=delta.length()
        const ray=new T.Raycaster(from,delta.normalize(),0,len)
        assert.equal(ray.intersectObject(root,true).length,0,'aisle at '+i)
        rays++
      }
    }
    const errors:number[]=[]
    for(const [photo,site,marked] of study.visits){
      const i=4+site
      const v=views[photo==='1700'?'bridgePhoto':'sun']
      const [,,,w,h]=study.cameras[photo]
      const cam=new T.PerspectiveCamera(v.fov,w/h,.1,2000)
      shiftLens(cam,v.shift)
      cam.position.fromArray(v.eye)
      cam.lookAt(...v.aim)
      cam.rotateZ(T.MathUtils.degToRad(v.roll??0))
      cam.updateMatrixWorld()
      const points=[...edges[i*2],...edges[i*2+1],...hedges[i],p(gardenLamps[i][0],.63,gardenLamps[i][1]),heads[i]]
      const keys=[...'abcdefABC','base','head']
      for(const [name,px] of Object.entries(marked) as [string,Point][]){
        const point=new T.Vector3(...points[keys.indexOf(name)]).project(cam)
        errors.push(Math.hypot((1+point.x)*w/2-px[0],(1-point.y)*h/2-px[1]))
      }
    }
    const mean=errors.reduce((a,b)=>a+b,0)/errors.length
    const peak=Math.max(...errors)
    console.log('Forecourt',detail?'near':'far',samples,'walk',rays,'rays',errors.length,'marks',mean.toFixed(2),peak.toFixed(2))
    assert.ok(errors.length===23&&mean<5&&peak<9)
    release(root)
  }
  let total=0
  for(const plot of plots)bedShoots(plot,(x,y,z,w)=>{
    assert.equal(ground.at(...q(x,z)),null,'clipped foliage within planter')
    const aisle=Math.abs((x-profile.u)-(z-plot.v)*plot.turn)/Math.SQRT2
    assert.ok(aisle-w/Math.SQRT2-.03>profile.gap*.5,'tips clear of diagonal')
    assert.ok(y>=.58&&y-w*.5>.39)
    total++
  })
  const group=new T.Group()
  const foliage=new BridgeShrubs(group,new T.Texture(),{env:{},groundMap:new T.Texture()} as unknown as Materials)
  const close=new T.Vector3(...views.bridgePhoto.eye)
  const far=new T.Vector3(...views.gate.eye)
  foliage.update(far,true)
  assert.equal(group.children.length,0)
  foliage.update(close,true)
  const hedge=group.children[0] as T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  assert.equal(hedge.geometry.instanceCount,total)
  assert.equal(group.children.length,2,'the high island shrubs remain visible from the east abutment')
  let freed=0
  hedge.geometry.addEventListener('dispose',()=>freed++)
  hedge.material.addEventListener('dispose',()=>freed++)
  foliage.update(close,false)
  assert.equal(hedge.visible,false)
  foliage.update(close,true)
  assert.equal(group.children[0],hedge)
  foliage.update(far,false)
  assert.equal(group.children.length,0)
  assert.equal(freed,2)
  console.log('Forecourt shoots',total,'one draw, released geometry and material')
  const midView=new T.Vector3(...views.bridgeMedian.eye)
  foliage.update(midView,true)
  const meshes=group.children as T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>[]
  assert.equal(meshes.reduce((n,m)=>n+m.geometry.instanceCount,0),12138)
  for(const mesh of meshes)mesh.geometry.addEventListener('dispose',()=>freed++)
  foliage.update(new T.Vector3(521,1.7,-315),false)
  assert.equal(group.children.length,0)
  assert.equal(freed,4)
  mat.dispose()
}
