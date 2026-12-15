import {strict as assert} from 'node:assert'
import * as T from 'three'
import type { Campus,Point,Vec } from '../src/core/types'
import { inside, signedArea } from '../src/core/geometry'
import { views } from '../src/core/views'
import { frame } from '../src/model/api'
import { Batch,release } from '../src/model/batch'
import { westCourt,westCourtLamps } from '../src/model/westCourts'
import type { Materials } from '../src/world/materials'

const photo:Point[]=[[272,129],[251,272],[244,435],[180,216],[331,221],[177,619],[1002,221],[1005,601],[319,244],[188,244]]
const sites=[
  [8,'w599579631',[-758.43,531.33],-76],
  [10,'w599573411',[-892.05,390.98],104]
] as const

/** The reference uses one hand-marked frame. Residuals are a regression
 * for the model, not an estimate of the real campus survey accuracy. */
export function checkWestEntries(data:Campus){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const camera=new T.PerspectiveCamera(views.westEightPhoto.fov,4/3,.1,800)
  camera.position.fromArray(views.westEightPhoto.eye)
  camera.lookAt(...views.westEightPhoto.aim)
  camera.updateMatrixWorld()
  function project(v:Vec):Point{
    const xy=new T.Vector3(...v).project(camera)
    return [540*(xy.x+1),405*(1-xy.y)]
  }
  for(const [n,id,origin,angle] of sites){
    const f=frame([...origin],angle*Math.PI/180)
    const surface=data.areas.filter(a=>a.id==='west-entry-'+n)
    assert.equal(surface.length,1)
    const g=surface[0].plan,area=Math.abs(signedArea(g[0]))
    assert.ok(area>155&&area<185)
    for(const u of [-1.3,0,1.3])for(let v=-5;v<4;v+=.2)assert.ok(inside(f.q(u,v),g))
    const b=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const signs=new Map<string,Vec>(),lamp=new T.Box3()
    const boxes:{pos:Vec,size:Vec}[]=[]
    b.sign=(text,p)=>{signs.set(text,p)}
    const box=b.box.bind(b),panel=b.quad.bind(b)
    b.box=(p,size,...args)=>{boxes.push({pos:p,size});box(p,size,...args)}
    b.quad=(a,c,d,e,color,key)=>{
      panel(a,c,d,e,color,key)
      if(color===0xfff2d0)for(const p of [a,c,d,e]){
        if(f.local([p[0],p[2]])[0]<0)lamp.expandByPoint(new T.Vector3(...p))
      }
    }
    westCourt(b,data.buildings.find(a=>a.id===id)!,true)
    const root=b.build(id)
    root.updateMatrixWorld(true)
    const unit=root.getObjectByName('fanPanel')
    assert.ok(unit instanceof T.Mesh)
    const uv=unit.geometry.attributes.uv
    for(let i=0;i<uv.count;i+=4){
      assert.ok(Math.abs(uv.getX(i+1)-uv.getX(i)-.84)<.0001)
      assert.ok(Math.abs(uv.getY(i+2)-uv.getY(i)-.53)<.0001)
    }
    const lights=westCourtLamps(n)
    assert.equal(lights.length,2)
    const lightPositions=root.getObjectByName('opal')
    assert.ok(lightPositions instanceof T.Mesh)
    for(const centre of lights){
      const axis=new T.Vector3(...centre)
      const radius=new T.Raycaster(axis,new T.Vector3(0,0,1),0,.3).intersectObject(lightPositions)[0]?.distance
      assert.ok(radius>.221&&radius<.236,'lamp centre inside glass')
    }
    for(const u of [-1.42,-.5,0,.5,1.42]){
      const a=new T.Vector3(...f.p(u,1.68,3.9))
      const direction=new T.Vector3(...f.p(u,1.68,-3.6)).sub(a).normalize()
      assert.equal(new T.Raycaster(a,direction,0,7.5).intersectObject(root).length,0,'open gate '+n)
    }
    if(n===8){
      const poles=boxes.filter(b=>b.size[1]===2.44&&b.size[0]===.8)
      assert.equal(poles.length,2)
      const sign=boxes.find(b=>b.size[0]===.763&&b.size[1]===.5)!
      const corner=(b:typeof sign,u:number,y:number)=>{
        const [x,z]=f.local([b.pos[0],b.pos[2]])
        return f.p(x+u*b.size[0]*.5,y,z+b.size[2]*.5)
      }
      const refs:Vec[]=[lamp.getCenter(new T.Vector3()).toArray(),signs.get('西园八舍')!,signs.get('出口')!,
        corner(poles[0],-1,2.42),corner(poles[0],1,2.42),corner(poles[0],-1,.074),
        corner(poles[1],-1,2.42),corner(poles[1],-1,.074),
        corner(sign,1,2.247),corner(sign,-1,2.247)]
      const residuals=refs.map((v,i)=>{
        const [u,w]=project(v)
        return Math.hypot(u-photo[i][0],w-photo[i][1])
      })
      const mean=residuals.reduce((a,b)=>a+b)/refs.length
      assert.ok(mean<8&&Math.max(...residuals)<15)
      console.log('West gate No. 8,',refs.length,'marks, mean',mean.toFixed(2),'max',Math.max(...residuals).toFixed(2),'px')
      assert.ok(inside(f.q(-1.63,2.30),g))
    }
    release(root)
  }
  mat.dispose()
}
