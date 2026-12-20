/** Check the actual front and back faces, independent of GL lighting. */
import assert from 'node:assert/strict'
import * as T from 'three'
import {gateFrame,eastGate} from '../src/model/axial'
import {Batch,release} from '../src/model/batch'
import {brickCourse,brickPitch} from '../src/model/gateCourses'
import type {Materials} from '../src/world/materials'

export function checkGateStone(){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const near of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    m.sign=()=>{}
    eastGate(m,near)
    const root=m.build('east')
    root.updateMatrixWorld()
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
