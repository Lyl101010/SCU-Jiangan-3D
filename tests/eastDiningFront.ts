import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Campus,Vec} from '../src/core/types'
import {views} from '../src/core/views'
import {shiftLens} from '../src/core/lens'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {canteen} from '../src/model/commons'
import type {Ground} from '../src/navigation/ground'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Materials} from '../src/world/materials'
import {columns,marks} from '../data/east-dining-study.json'

// SCU Security Office 1971, ninth photograph at 1728 x 1152.
// Two lower corners hidden by a helmet are omitted.
export function checkEastDining(data:Campus,ground:Ground){
  const b=data.buildings.find(o=>o.id==='w914373394')!
  const r=b.plan[0],side=(i:number)=>{
    const [x,z]=r[i],[u,v]=r[(i+1)%r.length]
    return frame([x,z],Math.atan2(z-v,u-x))
  }
  const f=side(3),front=side(0),walls=new OrbitWalls(data)
  const point=(v:Vec)=>new T.Vector3(...v)
  for(const id of ['eastDiningFace','eastDiningCourt','eastDiningWindows'] as const){
    const {eye}=views[id]
    assert.ok(walls.clear(eye))
    assert.notEqual(ground.at(eye[0],eye[2]),null)
  }
  const cameras=['eastDiningFace','eastDiningCourt'].map(id=>{
    const {eye,aim,fov,roll,shift}=views[id]
    const camera=new T.PerspectiveCamera(fov,1.5,.1,300)
    camera.position.fromArray(eye)
    camera.lookAt(...aim)
    camera.rotateZ(T.MathUtils.degToRad(roll??0))
    shiftLens(camera,shift)
    camera.updateMatrixWorld()
    return camera
  })
  for(let i=115;i<=565;i++){
    const u=i/10
    assert.equal(ground.at(...f.q(u,.28)),null)
    assert.notEqual(ground.at(...f.q(u,.64)),null)
    assert.ok(!walls.clear(f.p(u,2.1,.46)))
    assert.ok(walls.clear(f.p(u,2.1,.61)))
  }
  for(const detail of [false,true]){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
    const batch=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    batch.sign=()=>{}
    canteen(batch,b,detail)
    const root=batch.build(b.id)
    root.updateMatrixWorld()
    const vertices:T.Vector3[]=[]
    let triangles=0,rays=0
    for(const o of root.children)if(o instanceof T.Mesh){
      const g=o.geometry,p=g.getAttribute('position')
      const n=o instanceof T.InstancedMesh?o.count:1
      triangles+=n*g.index!.count/3
      if(o instanceof T.InstancedMesh){
        assert.ok(o.instanceMatrix.array.every(Number.isFinite))
        continue
      }
      assert.ok(p.array.every(Number.isFinite))
      if(o.name!==(detail?'residenceTile':'plaster'))continue
      for(let i=0;i<p.count;i++)vertices.push(new T.Vector3().fromBufferAttribute(p,i))
    }
    const sum=[0,0]
    let matched=0
    for(const [y,points] of marks as [number,(number|null)[]][])for(const [i,u] of columns.entries()){
      const x=points[2*i],v=points[2*i+1]
      if(x===null||v===null)continue
      matched++
      const expected=point(f.p(u,y,0))
      const actual=vertices.find(v=>v.distanceTo(expected)<.001)
      assert.ok(actual,'lost jamb '+[u,y])
      for(const [j,camera] of cameras.entries()){
        const screen=actual.clone().project(camera)
        const err=Math.hypot((screen.x+1)*864-x,(1-screen.y)*576-v)
        assert.ok(err<(j?5:8),'projected corner '+[u,y,err])
        sum[j]+=err**2
      }
    }
    assert.equal(matched,38)
    const rms=sum.map(s=>+Math.sqrt(s/matched).toFixed(3))
    assert.ok(rms[0]<3.2&&rms[1]<2.5)
    const cast=(a:Vec,b:Vec)=>{
      const start=point(a),goal=point(b)
      const ray=new T.Raycaster(start,goal.clone().sub(start).normalize(),0,start.distanceTo(goal))
      const hit=ray.intersectObject(root,true)[0]
      assert.ok(hit,'no surface between '+a+' and '+b)
      rays++
      return hit
    }
    const check=(u:number,y:number,d:number,tolerance=.002)=>{
      const hit=cast(f.p(u,y,1),f.p(u,y,-2.6))
      assert.ok(Math.abs(1-hit.distance-d)<tolerance,'wrong depth '+[u,y,1-hit.distance,d])
      return hit.object.name
    }
    // The split lower lights leave four full piers under open upper bays.
    for(const u of [25.32,30.45,33.58,39.49]){
      check(u,10.56,0)
      check(u,14.64,-1.14,.036)
    }
    for(const u of [13.1,19.83,22.14,24.68,27.64,30.30,33.50,36.61,39.52,42.46,45.46,48.21]){
      const d=u>47?-1.61:u===42.46?-.205:-1.14
      check(u,14.67,d,.036)
    }
    for(const u of [19.87,22.06,24.44,25.84,27.64,29.8,31.25,32.82,34.38,36.56,38.89,40.3,42.23,45.42,48.25,50.66]){
      check(u,10.57,u===42.23?-.205:-1.14,.036)
      assert.match(check(u,10.217,-.085,.05),/^metal/)
    }
    check(42.16,12.86,-.205,.036)
    check(53.31,7.68,-.206,.036)
    for(let i=0;i<7;i++)check(22.45+1.14*i,6.5,-2.128,.036)
    for(const [l,right] of [[21.29,23.31],[41.74,43.94],[47.52,52.24]]){
      const mid=(l+right)*.5
      for(const x of [l,right]){
        const h=cast(f.p(mid,15,-.105),f.p(x+Math.sign(x-mid)*.45,15,-.105))
        assert.ok(Math.abs(h.distance-(right-l)/2)<.001,'missing side of reveal')
      }
    }
    // The northwest corner formerly had an overlap at the podium seam.
    for(const [u,y] of [[52.31,6.28],[52.48,11.2],[52.48,14.9],[53.32,16.18]]){
      const start=point(f.p(u,y,1)),direction=point(f.p(u,y,0)).sub(start)
      const ray=new T.Raycaster(start,direction.normalize(),0,1.001)
      const hits=ray.intersectObject(root,true)
      assert.equal(hits.length,1,'overlapping or missing wall at '+[u,y])
      rays++
    }
    // The old entrance flight and upper roof keep their modelled levels.
    const steps=detail?28:14
    for(let i=0;i<steps;i++){
      const z=-8.4*(i+.5)/steps
      const t=cast(front.p(8.5,6,z),front.p(8.5,0,z))
      assert.ok(Math.abs(t.point.y-4.77*(i+1)/steps)<.001)
    }
    for(const u of [13,24,33,42,49]){
      const t=cast(f.p(u,22,-.88),f.p(u,17,-.88))
      assert.ok(Math.abs(t.point.y-18.11)<.001)
    }
    release(root)
    mat.dispose()
    console.log('East dining side',detail?'near':'far',{triangles,rays,steps,rms})
  }
}
