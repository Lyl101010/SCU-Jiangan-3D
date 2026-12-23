import {strict as assert} from 'node:assert'
import * as T from 'three'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {libraryRim} from '../src/model/libraryRim'
import type {Materials} from '../src/world/materials'
import {views} from '../src/core/views'
import lip from '../data/library-west-lip-study.json'
import study from '../data/library-eave-study.json'
import {scale,upperEdge} from './libraryUpper.mjs'

const yaw=Math.atan2(60.63,62.72)
const front={...frame([-107.5,88.225],yaw),yaw}
const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
const average=(a:number[])=>a.reduce((s,x)=>s+x,0)/a.length

// Test the roof plane on both sides of the new diagonal and the join to
// the roof over the rear windows. Begin below the visible drum or tower.
function fold(group:T.Group){
  const x0=-35.8,x1=-23.855,z0=-61.38
  const low=24.4-(61.38-59.4)*2.45/40.02-.18,top=25.79
  const z1=z0+(top-low)*40.02/2.45
  let probes=0
  function height(x:number,z:number,estimate:number){
    const p=new T.Vector3(...front.p(x,estimate+.064,z))
    ray.set(p,down)
    const q=ray.intersectObject(group,true).find(hit=>hit.point.y<estimate+.023)
    probes++
    assert.ok(q&&Math.abs(q.point.y-estimate)<.019,'roof join '+[x,z,estimate,q?.point.y])
    return q.point.y
  }
  for(let i=1;i<32;i++){
    const u=i/32,x=x0+u*(x1-x0),z=z1-u*(z1-z0)
    const base=low+u*(top-low)
    for(const d of [-.01,.01]){
      height(x,z+d,top+Math.min(0,d*2.45/40.02))
      height(x,z0+d,base)
    }
    // Include points well inside the sloped face to catch a flat
    // panel that meets at the corners but fills the dip in the middle.
    height(x,(z+z0)*.5,(base+top)*.5)
  }
  assert.equal(probes,155)
}

/** A visible skyline can include the other half of the roof behind
 * the edge. Check the actual vertices and overall outline separately. */
function eaveCheck(group:T.Group,point:Anchor){
  const corners=study.edge.map(([x,y,z])=>point(x,y,z))
  const photos=[
    ['library',1024,682,study.whole.library,7.4,22.2],
    ['libraryStep',1280,960,study.whole.libraryStep,3.8,8.7],
    ['libraryMirror',1024,601,study.whole.libraryMirror,4.2,4.9],
    ['libraryNorth',1653,1102,study.north,10.3,23.5]
  ] as const
  for(const [key,w,h,marks,limit,peak] of photos){
    const v=views[key]
    const c=new T.PerspectiveCamera(v.fov,w/h,.1,1100)
    c.position.fromArray(v.eye)
    c.lookAt(...v.aim)
    c.updateMatrixWorld()
    const skyline=upperEdge(group,c,w,h)
    const errors=marks.map(([x,y])=>Math.abs(skyline[Math.round(x*scale)]-y))
    console.log('Library left eave, complete building',key,marks.length,
      average(errors).toFixed(2),Math.max(...errors).toFixed(2))
    assert.ok(average(errors)<limit&&Math.max(...errors)<peak,'eave silhouette '+key)
  }
  // The front facing and rear arris each land on an actual mesh edge.
  const ray=new T.Raycaster()
  for(let i=1;i<=16;i++){
    const a=corners[0].clone().lerp(corners[1],i/24)
    const b=corners[2].clone().lerp(corners[3],i/24)
    // The east end seats in the raised atrium. Check only the open span.
    for(const t of [.14,.5,.87]){
      const p=a.clone().lerp(b,t)
      ray.set(p.clone().add(new T.Vector3(0,1,0)),down)
      const hit=ray.intersectObject(group,true)[0]
      assert.ok(hit&&Math.abs(hit.point.y-p.y)<.16,'eave roof missing or warped')
    }
  }
}

type Anchor=(x:number,y:number,z:number)=>T.Vector3
export function libraryLipCheck(group:T.Group,point:Anchor,detail:boolean){
  fold(group)
  eaveCheck(group,point)
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  const batch=new Batch({use:()=>material} as unknown as Materials)
  libraryRim(batch,front,detail)
  const screen=batch.build('screen')
  screen.updateMatrixWorld(true)
  const edge=[point(-35.836,24.4,-59.4),point(-35.836,26.85,-19.38)]
  const pt=new T.Vector2()
  for(const [i,source] of [lip.step,lip.west].entries()){
    const view=views[source.view as keyof typeof views],[w,h]=source.size
    const camera=new T.PerspectiveCamera(view.fov,w/h,.1,900)
    camera.position.fromArray(view.eye)
    camera.lookAt(...view.aim)
    camera.updateMatrixWorld()
    const [[x0,y0],[x1,y1]]=edge.map(p=>{
      const q=p.clone().project(camera)
      return [(1+q.x)*w*.5,(1-q.y)*h*.5]
    })
    const wall=source.wall.map(([x,y])=>Math.abs(y0+(y1-y0)*(x-x0)/(x1-x0)-y))
    assert.ok(average(wall)<(i?1.01:.36)&&Math.max(...wall)<(i?2.3:.9))
    // At a given image sample only count the rim if no other part of the
    // building comes before it. This includes the coping and roof slope.
    const gap=source.ring.map(([x,upper])=>{
      const lower=source.wall.find(([u])=>u===x)![1]
      let visible=0
      for(let y=upper-14;y<=lower+5;y+=.5){
        ray.setFromCamera(pt.set(x*2/w-1,1-y*2/h),camera)
        const hit=ray.intersectObject(screen,true)[0]
        if(!hit)continue
        const first=ray.intersectObject(group,true)[0]
        assert.ok(first,'missing rim')
        if(Math.abs(first.distance-hit.distance)<.001)visible+=.5
      }
      return Math.abs(visible-(lower-upper))
    })
    assert.ok(average(gap)<(i?1.3:4.4)&&Math.max(...gap)<(i?4.6:10.6),'rim occlusion '+gap)
    console.log('Library west roof',source.view,'wall, exposed rim mean/max px',
      ...[average(wall),Math.max(...wall),average(gap),Math.max(...gap)].map(v=>v.toFixed(2)))
  }
  release(screen)
  material.dispose()
}
