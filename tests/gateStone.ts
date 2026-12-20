/** Check the actual front and back faces, independent of GL lighting. */
import assert from 'node:assert/strict'
import * as T from 'three'
import {gateFrame,eastGate} from '../src/model/axial'
import {Batch,release} from '../src/model/batch'
import {brickCourse,brickPitch} from '../src/model/gateCourses'
import type {Materials} from '../src/world/materials'
import {views,frameView} from '../src/core/views'
import photo from '../data/east-gate.json'

function checkPhoto(root:T.Group){
  const [width,height]=photo.viewport
  const view=views.gate
  const lens=new T.PerspectiveCamera(view.fov,width/height,.1,4800)
  lens.position.fromArray(view.eye)
  lens.lookAt(...view.aim)
  lens.updateMatrixWorld()
  const surfaces:T.BufferGeometry[]=[]
  root.traverse(o=>{
    if(o instanceof T.Mesh&&!(o instanceof T.InstancedMesh))surfaces.push(o.geometry)
  })
  const face=new T.Triangle(),near=new T.Vector3()
  // Some marked points lie between two vertices on a cap or a plinth.
  // Check both the location of the mesh and the in-frame placement.
  const offsets:number[]=[]
  const errors=photo.marks.map(([[u,y,v],[a,b]])=>{
    const p=new T.Vector3(...gateFrame.p(u,y,v))
    let nearest=Infinity
    for(const g of surfaces){
      const index=g.getIndex()!
      for(let i=0;i<index.count;i+=3){
        face.setFromAttributeAndIndices(g.attributes.position,index.getX(i),index.getX(i+1),index.getX(i+2))
        nearest=Math.min(nearest,face.closestPointToPoint(p,near).distanceToSquared(p))
      }
    }
    offsets.push(Math.sqrt(nearest))
    p.project(lens)
    return Math.hypot(width*.5*(1+p.x)-a,height*.5*(1-p.y)-b)
  })
  const mean=errors.reduce((sum,e)=>sum+e,0)/errors.length
  console.log('East gate photo',errors.length,mean.toFixed(2),Math.max(...errors).toFixed(2),
    'px, closest surface max',Math.max(...offsets).toFixed(4))
  assert.equal(errors.length,27)
  assert.ok(mean<3.5&&Math.max(...errors)<11)
  assert.ok(Math.max(...offsets)<.06)
  // The six characters and the dark inset rim should fit even on portrait.
  for(const ratio of [.32,.38,390/844,.56,.74,1,1.099,1.1,1.5,1.78]){
    for(const [key,w,y,z] of [['gatePanel',2.81,9.6,2.36],['gateArch',2.08,4.84,2.08],
      ['gateRelief',2.08,7.7,2.08]] as const){
      const v=frameView(key,ratio)??views[key]
      const camera=new T.PerspectiveCamera(v.fov,ratio,.1,4800)
      camera.position.fromArray(v.eye)
      camera.lookAt(...v.aim)
      camera.updateMatrixWorld()
      for(const side of [-1,1]){
        const q=new T.Vector3(...gateFrame.p(side*w,y,z)).project(camera)
        assert.ok(Math.abs(q.x)<.96&&Math.abs(q.y)<.9&&q.z<1,
          key+' aspect '+ratio+' x='+q.x.toFixed(3)+' y='+q.y.toFixed(3))
      }
    }
  }
}

export function checkGateStone(){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const near of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const inscriptions:string[]=[]
    m.sign=text=>{inscriptions.push(text.replaceAll(' ',''))}
    eastGate(m,near)
    assert.deepEqual(inscriptions,['學大川四立國','严谨勤奋','求是创新'])
    const root=m.build('east')
    root.updateMatrixWorld()
    if(near)checkPhoto(root)
    const brick=root.getObjectByName('brick') as T.Mesh
    const {position:p,normal:n,uv}=brick.geometry.attributes
    let courses=0,faces=0
    for(let i=0;i<p.count;i++){
      const [x,z]=gateFrame.local([p.getX(i),p.getZ(i)])
      if(Math.abs(n.getY(i))>.7)continue
      // Read back metres from the eight by 24 atlas, not from input UVs.
      const dy=uv.getY(i)*24/2.24*brickCourse
      assert.ok(Math.abs(p.getY(i)-1.48-dy)<.0001,'course height')
      courses=Math.max(courses,dy/brickCourse)
      if(Math.abs(Math.abs(z)-2.08)<.0001){
        const dx=uv.getX(i)*8/2.24*brickPitch
        if(Math.abs(dx-x)<.0001)faces++
        else assert.ok(Math.abs(dx-z)<.0001,'end face projection')
      }
    }
    assert.ok(faces>=56&&Math.abs(courses-79)<.001)
    const stone=root.getObjectByName('stone') as T.Mesh
    const {position,uv:map}=stone.geometry.attributes
    const spans=[-6.94,0,6.94]
    let strips=0,rays=0
    for(const u of spans){
      const local=(i:number)=>gateFrame.local([position.getX(i),position.getZ(i)])
      const rows=[]
      // Vertices at the start and end of a strip cross the entire tunnel.
      for(let i=0;i+3<position.count;i++){
        if(position.getY(i)<4.839||position.getY(i)>6.921)continue
        const [x,z]=local(i)
        if(Math.abs(z+2.08)>.0001||Math.abs(x-u)>2.0801)continue
        const [end,d]=local(i+3)
        if(Math.abs(d-2.08)>.0001||Math.abs(x-end)>.0001||Math.abs(position.getY(i)-position.getY(i+3))>.0001)continue
        if(Math.abs(map.getY(i+3)-4.16)<.0001)rows.push(i)
      }
      assert.equal(rows.length,near?48:16)
      let dist=0
      for(const i of rows){
        const a=new T.Vector3().fromBufferAttribute(position,i)
        const b=new T.Vector3().fromBufferAttribute(position,i+1)
        assert.ok(Math.abs(map.getX(i)-dist)<.0002,'soffit joint')
        dist+=a.distanceTo(b)
        assert.ok(Math.abs(map.getX(i+1)-dist)<.0002,'length along vault')
      }
      strips+=rows.length
      for(const dx of [-1.83,-.88,0,.88,1.83]){
        for(const y of [.28,1.68,4.83,5.4]){
          for(const dir of [-1,1]){
            const a=new T.Vector3(...gateFrame.p(u+dx,y,dir*3.2))
            const d=new T.Vector3(...gateFrame.p(u+dx,y,-dir*3.2)).sub(a).normalize()
            assert.equal(new T.Raycaster(a,d,0,6.4).intersectObject(root).length,0,'blocked arch')
            rays++
          }
        }
      }
    }
    console.log('East gate',near?'near':'far',faces,'brick vertices',strips,'segments',rays,'rays')
    release(root)
  }
  mat.dispose()
}
