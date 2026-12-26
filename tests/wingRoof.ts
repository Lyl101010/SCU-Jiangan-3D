import assert from 'node:assert/strict'
import * as T from 'three'
import type {Point,Ring} from '../src/core/types'
import type {OrbitWalls} from '../src/navigation/orbitWalls'
import {frame} from '../src/model/api'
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
  // Lower panes belong to the gallery and skybridge.
  let count=0
  while(count<p.count&&p.getY(count)>16)count++
  assert.ok(count<p.count-4)
  for(let i=count;i<p.count;i++)
    assert.ok(Math.abs(p.getY(i)-(i<p.count-4?6.166:12.24))<.001)
  const strips=(count/4-cells)/facets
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
  for(let i=0;i<count;i+=4){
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

/** Independent samples on the assembled roof, including the detached
 * C shaft. Each plinth needs a solid slab below it on both LODs. */
export function checkRoofEquipment(root:T.Group,r:Ring,k:Wing,walls:OrbitWalls){
  const anchor=(a:Point,b:Point)=>frame(a,Math.atan2(a[1]-b[1],b[0]-a[0]))
  const front=anchor(r.at(-1)!,r[0])
  const end=anchor(r[10],r[11])
  const centres:Record<Wing,number[][]>={
    D:[[12.39,-8.63,35],[12.58,-3.79,24.51],[7.86,-10.27],[9.36,-10.35],[11.4,-47.31],[12.79,-48.19]],
    C:[[.69,-10.72,27.87],[12.53,-10.52,27.29],[26.68,-9.66,27.24],[7.23,-11.14],[8.67,-11.29],[9.32,-9.8]],
    B:[[10.16,-13.75],[10.47,-15.28],[11.87,-15.37],[11.19,-51.74],[12.61,-49.8]]
  }
  const roof=root.children.filter(x=>x.name==='roof')
  const ray=new T.Raycaster()
  ray.ray.direction.set(0,-1,0)
  let n=0
  const deck=([x,z]:Point)=>{
    ray.ray.origin.set(x,21.38,z)
    const hit=ray.intersectObjects(roof,false)[0]
    assert.ok(hit&&hit.point.y>=21.075,'missing plant support '+[x,z,hit?.point.y])
    n++
  }
  const cast=([x,z]:Point,y:number,room=false)=>{
    ray.ray.origin.set(x,38,z)
    const top=ray.intersectObjects(root.children,false)[0]
    assert.ok(top&&Math.abs(top.point.y-y)<(room?.135:.081),'equipment height '+[k,x,z,y,top?.point.y])
    assert.ok(!walls.clear([x,y-.061,z])&&walls.clear([x,y+.72,z]),'roof avoidance '+[x,z,y])
  }
  for(const [x,z,high] of centres[k]){
    for(const u of [-.54,.54])for(const v of [-.44,.44])deck(front.q(x+u,z+v))
    const loc=front.q(x,z)
    if(high)cast(loc,high)
    else{
      const [a,b]=loc
      ray.ray.origin.set(a,22.19,b)
      const hit=ray.intersectObjects(root.children,false)[0]
      assert.ok(hit&&hit.point.y>21.82&&hit.point.y<22.16)
      assert.ok(!walls.clear([a,22.08,b]))
    }
  }
  if(k==='B'){
    for(const u of [1.07,3.07,7.37])for(const d of [-3.39,-.56]){
      const loc=end.q(u,d)
      deck(loc);cast(loc,24.12,true)
    }
    const look=new T.Vector3(...end.p(0,0,0)).sub(new T.Vector3(...end.p(0,0,1))).normalize()
    ray.ray.direction.copy(look)
    ray.far=1.96
    for(const u of [1.4,2.72,3.35,4.3,5.22,5.8,6.8]){
      ray.ray.origin.fromArray(end.p(u,22.56,1.03))
      const first=ray.intersectObjects(root.children,false)[0]
      assert.ok(first)
      assert.equal(first.object.name==='darkGlass',u>2.4&&u<3.73||u>4.8&&u<6.04)
    }
  }
  console.log('Wing',k,n,'base probes plus roof avoidance')
}
