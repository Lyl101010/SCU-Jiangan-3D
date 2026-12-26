import assert from 'node:assert/strict'
import * as T from 'three'
import {views} from '../src/core/views'
import type {Wing} from '../src/model/wingRoof'
import study from '../data/wing-roof-study.json'

/** Work from the assembled mesh, independent of the plan constructor.
 * Same camera and crop as the public comparison shots. */
export function checkWingRoof(root:T.Group,k:Wing,detail:boolean){
  const pane=root.children.find(o=>o.name==='skylight') as T.Mesh
  assert.ok(pane,'missing wing glazing')
  const {position:p,uv}=pane.geometry.attributes
  const pt=(i:number)=>new T.Vector3().fromBufferAttribute(p,i)
  const cells=k==='B'?6:4
  const facets=detail?4:2
  const strips=(p.count/4-cells)/facets
  assert.ok(Number.isInteger(strips)&&strips>=8)
  const camera=k==='B'?views.wingSkylight:views.wingCourts
  const cam=new T.PerspectiveCamera(camera.fov,1280/848,.1,4600)
  cam.position.fromArray(camera.eye)
  cam.lookAt(...camera.aim)
  cam.rotateZ(T.MathUtils.degToRad(camera.roll||0))
  cam.updateMatrixWorld()
  const project=(i:number)=>{
    const {x,y}=pt(i).project(cam)
    return new T.Vector3(805+640*x,540-424*y,0)
  }
  const marks=study.surfaces[k]
  const observed=([x,y]:number[])=>new T.Vector3(x/study.surfaces.scale+marks.offset[0],
    y/study.surfaces.scale+marks.offset[1],0)
  const corners=k==='B'?[0,1,cells*4-2]:[1,cells*4-2,cells*4-1,0]
  const errors=corners.map((i,j)=>project(i).distanceTo(observed(marks.light[j])))
  const lineErrors=(outer:boolean)=>{
    const trace=outer?marks.outer:marks.inner
    const lines=Array.from({length:strips},(_,j)=>{
      const i=(cells+j*facets)*4+(outer?facets*4-1:0)
      return new T.Line3(project(i),project(i+(outer?-1:1)))
    })
    for(const xy of trace){
      const target=observed(xy)
      errors.push(Math.min(...lines.map(l=>
        l.closestPointToPoint(target,true,new T.Vector3()).distanceTo(target))))
    }
  }
  lineErrors(false)
  lineErrors(true)
  const mean=errors.reduce((x,y)=>x+y)/errors.length,max=Math.max(...errors)
  console.log('Wing light',k,'pixels',errors.length,'mean/max',mean.toFixed(2),max.toFixed(2))
  assert.ok(mean<4.4&&max<8.2,'light moved relative to the eaves')
  const roof=root.children.filter(o=>o.name==='roof')
  const ray=new T.Raycaster()
  ray.ray.direction.set(0,-1,0)
  ray.far=.66
  const support=(v:T.Vector3)=>{
    ray.ray.origin.set(v.x,21.49,v.z)
    const h=ray.intersectObjects(roof,false)
    assert.ok(h.some(x=>Math.abs(x.point.y-21.08)<.005),'glass beyond upper plate '+[k,v.x,v.z])
  }
  for(let i=0;i<p.count;i+=4){
    const a=pt(i),b=pt(i+1),c=pt(i+2),d=pt(i+3)
    const cross=(u:T.Vector3,v:T.Vector3)=>u.clone().sub(a).cross(v.clone().sub(a)).y
    assert.ok(cross(b,c)>.001&&cross(c,d)>.001,'folded roof glass')
    for(const f of [.061,.5,.943]){
      const begin=a.clone().lerp(b,f),end=d.clone().lerp(c,f)
      support(begin.clone().lerp(end,.04))
      support(begin.clone().lerp(end,.58))
    }
    if(i>=cells*4)continue
    for(const j of [0,1,2,3]){
      const r=i+j,s=i+(j+1)%4
      const size=pt(r).distanceTo(pt(s))/Math.hypot(uv.getX(r)-uv.getX(s),uv.getY(r)-uv.getY(s))
      assert.ok(size>.95&&size<2.12,'squeezed roof pane '+[k,i,j,size])
    }
  }
}
