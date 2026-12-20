import assert from 'node:assert/strict'
import * as T from 'three'
import study from '../data/white-bridge-study.json'
import type {Campus,Point} from '../src/core/types'
import {views} from '../src/core/views'
import {inside} from '../src/core/polygon'
import {Batch,release} from '../src/model/batch'
import {publicPlaces} from '../src/model/landscape'
import {whiteFrame as f,whitePlan as plan,whiteLength as length,whiteSpan,whiteWalks,whiteBulbs} from '../src/model/whitePlan'
import {catalog} from '../src/navigation/places'
import type {Ground} from '../src/navigation/ground'
import type {Materials} from '../src/world/materials'
import {closestSurfaces} from './photoPoints'

export function checkWhiteBridge(data:Campus,ground:Ground){
  const way=data.ways.find(w=>w.id===plan.way)!
  assert.deepEqual(way.path,[plan.end,plan.start])
  const surface=data.areas.filter(a=>a.deck?.way===plan.way)
  assert.equal(surface.length,1)
  const lines=data.paint.filter(([x,z,,,k])=>k>=3&&inside([x,z],surface[0].plan))
  assert.equal(lines.length,8)
  const yellow=lines.filter(l=>l[4]===4)
  assert.equal(yellow.length,2)
  for(const [x,z,a,b] of yellow){
    assert(Math.abs(Math.abs(f.local([x,z])[1])-.115)<.008)
    assert(Math.hypot(a-x,b-z)>length-1)
  }
  // Traverse the actual search arrival without steering.
  const place=catalog(data).find(p=>p.id===study.deck)!
  const [x,z]=place.walk!,[a,b]=place.look!
  assert(Math.abs(f.local([x,z])[1]-plan.lane)<.005)
  let pos:Point=[x,z]
  for(let k=0;k<400;k++)pos=ground.move(pos,(a-x)/400,(b-z)/400)
  assert(Math.hypot(pos[0]-a,pos[1]-b)<.004,'walkway obstructed')
  for(const [u,v] of plan.lamps)assert.equal(ground.at(...f.q(u,v)),null)
  for(const rail of plan.rail)for(let i=0;i<=plan.posts;i++){
    const u=.185+i*whiteSpan
    assert.equal(ground.at(...f.q(u,rail)),null)
    if(i<plan.posts)assert.equal(ground.at(...f.q(u+whiteSpan/2,rail)),null)
  }
  const curb=data.areas.filter(a=>a.layer==='curb')
  const samples:WalkSample[]=[]
  let step=0
  for(const path of whiteWalks){
    for(const [u,l,r] of [path[0],path[path.length-1]])for(const v of [l,(l+r)/2,r]){
      assert(curb.some(a=>inside(f.q(u,v),a.plan)),'join misses curb')
    }
    for(const weight of [.5,.64]){
      let last:number|undefined
      for(let k=1;k<path.length;k++){
        const [u,l,r,y]=path[k-1],[v,left,right,top]=path[k]
        const n=Math.ceil((v-u)*15)
        for(let i=0;i<=n;i++){
          const t=i/n,X=u+(v-u)*t
          const Z=(l*(1-t)+left*t)*(1-weight)+(r*(1-t)+right*t)*weight
          const point=f.q(X,Z),h=ground.at(...point)
          assert(h!==null,'walk obstruction '+[X,Z])
          if(last!==undefined)step=Math.max(step,Math.abs(last-h))
          last=h
          assert(Math.abs(h-(y*(1-t)+top*t))<.0051,'walk surface mismatch')
          if(i>0&&i<n&&(i%29===2||i===Math.floor(n/2)))samples.push({point,y:h})
        }
      }
    }
  }
  assert(step<.005)
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const detail of [false,true]){
    const batch=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const box=batch.box.bind(batch),bulbs=whiteBulbs()
    batch.box=(pos,size,color,yaw,surface)=>{
      if(surface==='lit'&&pos[1]>8){
        const index=bulbs.findIndex(p=>Math.hypot(...p.map((v,i)=>v-pos[i]))<.003)
        if(index>=0)bulbs.splice(index,1)
      }
      box(pos,size,color,yaw,surface)
    }
    publicPlaces(batch,data,detail,'white')
    assert.equal(bulbs.length,0,'glow without a matching lamp')
    const root=batch.build('white')
    root.updateMatrixWorld(true)
    const stone=root.children.find(o=>o.name==='plaster'&&!(o instanceof T.InstancedMesh))!
    for(const {point:[x,z],y} of samples){
      const hit=new T.Raycaster(new T.Vector3(x,.33,z),new T.Vector3(0,-1,0),0,.32).intersectObject(stone)
      assert.equal(hit.length,1,'missing or overlapping walking surface '+[x,z])
      assert(Math.abs(hit[0].point.y-y)<.0051,'height mismatch '+[x,z])
    }
    const {eye,aim,fov}=views.whitePhoto
    const [w,h]=study.viewport,camera=new T.PerspectiveCamera(fov,w/h,.05,500)
    camera.position.fromArray(eye)
    camera.lookAt(...aim)
    camera.updateMatrixWorld()
    const anchors=study.eastCaps.map((_,i)=>
      new T.Vector3(...f.p(.185+(plan.posts-25+i)*whiteSpan,1.676,plan.rail[1])))
    const errors=closestSurfaces(root,anchors,.002).map((point,i)=>{
      const p=point.project(camera)
      return Math.hypot((1+p.x)*w/2-study.eastCaps[i][0],(1-p.y)*h/2-study.eastCaps[i][1])
    })
    const mean=errors.reduce((a,b)=>a+b,0)/errors.length
    assert(mean<2.5&&Math.max(...errors)<5,'cap error '+errors)
    console.log('White bridge',detail?'near':'far',samples.length,'rays, step',step.toFixed(4),
      'm, 16 caps mean/max px',mean.toFixed(2),Math.max(...errors).toFixed(2))
    release(root)
  }
  mat.dispose()
}
type WalkSample={point:Point;y:number}
