import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus,Vec} from '../src/core/types'
import {views} from '../src/core/views'
import {Batch,release} from '../src/model/batch'
import {residence} from '../src/model/residence'
import {oldEast,residenceDoor} from '../src/model/residencePlan'
import {eastTrees} from '../src/model/eastCourtPlan'
import {catalog} from '../src/navigation/places'
import {destination} from '../src/navigation/destination'
import type {Ground} from '../src/navigation/ground'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Materials} from '../src/world/materials'
import study from '../data/east-four-door.json'

export function checkEastPairDoor(data:Campus,ground:Ground){
  const b=data.buildings.find(o=>o.id===study.building)!
  const {f,x}=residenceDoor(b)!
  const place=catalog(data).find(p=>p.id===b.id)!
  const walls=new OrbitWalls(data)
  const [width,height]=study.size
  const {eye,aim,fov,roll}=views[study.view]
  const camera=new T.PerspectiveCamera(fov,width/height,.05,120)
  camera.position.fromArray(eye)
  camera.lookAt(...aim)
  camera.rotateZ(T.MathUtils.degToRad(roll??0))
  camera.updateMatrixWorld()
  assert.ok(walls.clear(eye)&&ground.at(eye[0],eye[2])===.056)
  assert.ok(Math.abs(x-18.18)<.01)
  const other=data.buildings.find(o=>o.id===oldEast[1])!
  const [a,c]=other.plan[0].slice(3,5)
  assert.ok(Math.abs(residenceDoor(other)!.x-Math.hypot(a[0]-c[0],a[1]-c[1])/2)<1e-6)

  // The directory, navigation endpoint and a clear approach across the
  // shortened planter must all agree with the axis on the labelled side.
  for(const [i,p] of [place.walk!,destination(place),place.look!].entries()){
    const [u,v]=f.local(p)
    assert.ok(Math.abs(u-x)<.01&&Math.abs(v-[13.96,3.96,.96][i])<.01)
  }
  let samples=0
  for(const dx of [-1.28,-.64,0,.64,1.28]){
    const start=f.q(x+dx,13.96),wall=f.q(x+dx,0)
    const stop=ground.move(start,wall[0]-start[0],wall[1]-start[1])
    const [u,v]=f.local(stop)
    assert.ok(Math.abs(u-x-dx)<.02&&v>.88&&v<.99)
    assert.equal(ground.at(...stop),.214)
    for(let i=0;i<=130;i++){
      const d=13.96-.1*i
      assert.equal(ground.at(...f.q(u,d)),d>1.57?.056:d>1.25?.15:.214)
      if(d>=1.16)assert.ok(walls.clear(f.p(u,1.8,d)))
      samples++
    }
    assert.ok(!walls.clear(f.p(u,1.8,.65)))
    assert.ok(!walls.clear(f.p(u,3.19,1.96)))
    assert.ok(walls.clear(f.p(u,3.9,1.63)))
  }
  assert.equal(ground.at(...f.q(14.83,3.60)),null)
  assert.equal(ground.at(...f.q(17.12,3.60)),.056)

  const ray=new T.Raycaster(),errors:number[]=[],trees:number[]=[]
  const compare=(p:Vec,[x,y]:number[],limit:number,record=errors)=>{
    const q=new T.Vector3(...p).project(camera)
    const delta=Math.hypot((1+q.x)*width/2-x,(1-q.y)*height/2-y)
    assert.ok(delta<limit&&q.z>0&&q.z<1,[x,y,delta].join(' '))
    record.push(delta)
  }
  for(const [i,axis] of [15.11,21.36].entries()){
    const tree=eastTrees.find(t=>t.band===0&&Math.abs(f.local([t.x,t.z])[0]-axis)<.3)!
    const [u,v]=f.local([tree.x,tree.z])
    assert.ok(Math.abs(v-3.6)<.1&&Math.abs(u-x)>3)
    compare([tree.x,tree.height+tree.soil,tree.z],study.trees[i],22,trees)
    assert.equal(ground.at(tree.x,tree.z),null)
  }
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  let rays=0
  for(const detail of [false,true]){
    const batch=new Batch({use:()=>material} as unknown as Materials)
    const signs=new Map<string,Vec>()
    batch.sign=(text,point)=>{signs.set(text,point)}
    residence(batch,b,detail)
    const group=batch.build('homes-east')
    group.updateMatrixWorld()
    const faceCorner=(mesh:T.Mesh,k:number)=>
      new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,k)
    const hit=(u:number,y:number,depth:number,surface:string,rect?:number[])=>{
      const origin=new T.Vector3(...f.p(u,y,3.4))
      ray.set(origin,new T.Vector3(...f.p(u,y,0)).sub(origin).normalize())
      const first=ray.intersectObject(group,true)[0]
      assert.equal(first?.object.name.replace(/-instances$/,''),surface,[detail,u,y].join(' '))
      assert.ok(Math.abs(3.4-first.distance-depth)<.001,[detail,u,y,first.distance].join(' '))
      if(rect){
        const start=4*Math.floor(first.face!.a/4)
        // Read the real pane corners. Compare the aperture edges on the
        // outside of the wall, independent of the glass recess depth.
        for(const [i,k] of [3,1].entries()){
          const pt=faceCorner(first.object as T.Mesh,start+k)
          const [s]=f.local([pt.x,pt.z])
          compare(f.p(s,pt.y,0),rect.slice(2*i),12)
        }
      }
      rays++
      return first.point.toArray()
    }
    for(const [i,u] of [12.28,13.25,14.41,21.97].entries()){
      for(const y of [1.24,2.33])hit(u,y,detail?-.124:.035,detail?'eastGlass':'darkGlass',
        y===1.24?study.windows[i]:undefined)
    }
    for(const u of [14,21.4])hit(u,3.365,.31,'metal')
    for(const u of [17.65,18.67])hit(u,4.50,detail?-3.05:.035,detail?'eastGlass':'darkGlass')
    if(detail){
      for(const [i,[u,y]] of [[17.8,4.625],[18.70,5.30],[19.60,6.075]].entries()){
        const [a,,c]=hit(u,4.50,-3.02,'metal')
        const [,b]=hit(18.28,y,-3.015,'metal')
        compare([a,b,c],study.mullions[i],4)
      }
      // From inside the stair opening shoot across to its tile reveals.
      // Test the front sill and the inner jamb on the visible right side.
      for(const [i,side] of [-1,1].entries()){
        const from=new T.Vector3(...f.p(18.29,5.34,-1))
        ray.set(from,new T.Vector3(...f.p(18.29+side,5.34,-1)).sub(from).normalize())
        const wall=ray.intersectObject(group,true)[0]
        assert.ok(wall?.object.name==='residenceTile'&&Math.abs(wall.distance-1.43)<.001)
        const start=4*Math.floor(wall.face!.a/4)
        const front=faceCorner(wall.object as T.Mesh,start+i)
        compare(front.toArray(),study.stair[i],5)
        if(i){
          const back=faceCorner(wall.object as T.Mesh,start)
          back.y=5.34
          compare(back.toArray(),study.stair[2],5)
        }
        rays++
      }
    }
    for(const y of [.77,1.75,2.39])for(const u of [x-.55,x+.55])hit(u,y,.39,'foyerGlass')
    for(const [i,mark] of study.arms.entries())compare(hit(18.24+.793*(i-2),3.193,2.05,'metal'),mark,6)
    const pane=group.getObjectByName('foyerGlass') as T.Mesh
    for(const [i,k] of [3,2].entries())compare(faceCorner(pane,k).toArray(),study.door[i],5)
    compare(hit(x,2.181,.418,'metal'),study.door[2],6)
    compare(faceCorner(pane,0).lerp(faceCorner(pane,1),.5).toArray(),study.door[3],11)
    for(const [i,[u,y,v]] of [[20.38,.198,1.25],[20.48,.121,1.57]].entries())
      compare(hit(u,y,v,'stone'),study.steps[i],8)
    hit(20.30,1.883,.05,'plaster')
    hit(20.30,1.62,.05,'plaster')
    if(detail){
      compare(f.p(19.964,2.058,.05),study.plaque[0],4)
      compare(f.p(20.636,1.532,.05),study.plaque[1],4)
      compare(signs.get('东园四舍')!,study.plaque[2],4)
      compare(signs.get('邮政编码 610207')!,study.plaque[3],4)
      for(const direction of [-1,1])hit(x+direction*.109,1.31,.566,'metal')
    }else assert.equal(signs.size,0)
    release(group)
  }
  material.dispose()
  console.log('East 4 door',rays,'rays,',samples,'approach samples,',errors.length,'marks mean/max px',
    (errors.reduce((s,d)=>s+d,0)/errors.length).toFixed(2),Math.max(...errors).toFixed(2),'tree tips px',trees.map(d=>d.toFixed(1)))
}
