import assert from 'node:assert/strict'
import * as T from 'three'
import {frameView} from '../src/core/views'
import {shiftLens} from '../src/core/lens'
import {inside} from '../src/core/geometry'
import {frame} from '../src/model/api'
import {bridgeFrame} from '../src/model/axialPlan'
import {qimingFrame} from '../src/model/qimingArcade'
import {jingxingCycles,jingxingBarriers,vergePlots} from '../src/model/jingxingPlan'
import {JingxingCycles} from '../src/world/jingxingCycles'
import type {Ground} from '../src/navigation/ground'
import type {Campus,Point,Vec} from '../src/core/types'
import type {Model} from '../src/model/api'
import {gardenDetail,hedgeBarriers} from '../src/model/qimingGarden'
import {roadVerge} from '../src/model/jingxingGarden'

// Count covered pixel centres in orthographic views of one complete
// template. Use front faces as the renderer does. The result measures
// silhouette area, not the brightness or occlusion in the street.
function outline(g:T.BufferGeometry,azimuth:number,elevation:number){
  const a=azimuth*Math.PI/180,b=elevation*Math.PI/180
  const s=Math.sin(a),c=Math.cos(a),v=Math.sin(b),u=Math.cos(b)
  const attr=g.attributes.position,idx=g.index!.array
  const size=512,scale=220,mask=new Uint8Array(size*size)
  const xy=Array.from({length:attr.count},(_,i)=>{
    const x=attr.getX(i),y=attr.getY(i)-.5,z=attr.getZ(i)
    return [size/2+scale*(c*x-s*z),size/2+scale*(u*y-v*(s*x+c*z))]
  })
  for(let k=0;k<idx.length;k+=3){
    const [a,b]=xy[idx[k]],[c,d]=xy[idx[k+1]],[e,f]=xy[idx[k+2]]
    if((c-a)*(f-b)<=(e-a)*(d-b))continue
    const left=Math.ceil(Math.min(a,c,e)),right=Math.floor(Math.max(a,c,e))
    const bottom=Math.ceil(Math.min(b,d,f)),top=Math.floor(Math.max(b,d,f))
    assert.ok(left>=0&&bottom>=0&&right<size&&top<size,'cycle outside outline crop')
    for(let j=bottom;j<=top;j++)for(let i=left;i<=right;i++){
      if((c-a)*(j-b)<(d-b)*(i-a)||(e-c)*(j-d)<(f-d)*(i-c)||
         (a-e)*(j-f)<(b-f)*(i-e))continue
      mask[j*size+i]=1
    }
  }
  return mask
}

function checkOutlines(meshes:T.InstancedMesh[]){
  const [near,medium,row]=meshes.map(m=>m.geometry).sort((a,b)=>b.index!.count-a.index!.count)
  let nearJump=0,farJump=0,overlap=1
  // Include front and rear views, both sides of the stays, and the
  // transition from eye height to a steep overhead camera.
  for(const yaw of [0,22,45,67,90,95,140,180,225,270,315])for(const elevation of [0,3,30,60,68,90]){
    const [a,b,c]=[near,medium,row].map(g=>outline(g,yaw,elevation))
    let x=0,y=0,z=0,first=0,last=0
    for(let i=0;i<a.length;i++){
      x+=a[i];y+=b[i];z+=c[i]
      first+=a[i]&b[i];last+=b[i]&c[i]
    }
    assert(x>4000&&y>4000&&z>4000)
    nearJump=Math.max(nearJump,Math.abs(y/x-1))
    farJump=Math.max(farJump,Math.abs(z/y-1))
    overlap=Math.min(overlap,first/(x+y-first),last/(y+z-last))
  }
  console.log('Cycle projected area steps and minimum overlap',...[nearJump,farJump,overlap].map(v=>v.toFixed(4)))
  assert.ok(nearJump<.14&&farJump<.12,'abrupt change in projected area')
  assert.ok(overlap>.50,'displaced cycle parts between detail levels')
}

function checkClipping(){
  const plan=[...hedgeBarriers(),...jingxingBarriers.slice(-vergePlots.length)]
  let panels=0,shoots=0
  for(const detailed of [true,false]){
    const edges=new Map<string,number>()
    const mesh:Pick<Model,'quad'|'box'>={
      box(){},
      quad(a,b,c,d,colour,surface,uv){
        if(surface!=='foliage')return
        const pts=[a,b,c,d]
        const bed=plan.find(poly=>inside([a[0],a[2]],poly))
        assert.ok(bed)
        for(const [x,y,z] of pts)assert.ok(y<.86&&inside([x,z],bed),'hedge beyond kerb')
        assert.ok(uv&&uv[2]>uv[0]&&uv[3]>uv[1])
        const distance=(p:Vec,q:Vec)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])
        if(distance(a,c)<.08&&distance(b,d)<.08){
          shoots++
          return
        }
        for(let i=0;i<4;i++){
          const p=pts[i],q=pts[(i+1)%4]
          assert.ok(distance(p,q)>.003)
          if(Math.max(p[1],q[1])<.18)continue // hidden in the soil
          const key=[p.join(','),q.join(',')].sort().join('/')
          edges.set(key,(edges.get(key)||0)+1)
        }
        panels++
      }
    }
    gardenDetail(mesh,detailed)
    roadVerge(mesh,detailed)
    for(const [key,count] of edges)assert.equal(count,2,'open or doubled edge '+key)
  }
  assert.ok(shoots>200&&panels>2000&&panels+shoots<6000)
  console.log('Clipped hedges',panels,'closed surface panels,',shoots,'tips')
}

export function checkJingxing(data:Campus,ground:Ground){
  checkClipping()
  const plaza=data.areas.filter(a=>a.id==='knowledge')
  const {q}=bridgeFrame
  assert.equal(jingxingCycles.length,63)
  assert.equal(vergePlots.length,11)
  for(const {origin,yaw} of jingxingCycles){
    const loc=frame(origin,yaw)
    for(const r of [-.527,.527]) {
      const p=loc.q(0,r)
      assert.ok(plaza.some(a=>inside(p,a.plan)),'wheel off plaza')
      assert.equal(ground.at(...p),null,'through parked wheel')
    }
    for(const [x,z] of [[0,-.857],[0,.857],[.267,.309],[-.267,.309]]){
      assert.ok(jingxingBarriers.some(h=>inside(loc.q(x,z),h)),'handle or wheel beyond rack')
    }
  }
  let trips=0
  function cross(a:Point,b:Point){
    assert.notEqual(ground.at(...a),null)
    const end=ground.move(a,b[0]-a[0],b[1]-a[1])
    assert.ok(Math.hypot(b[0]-end[0],b[1]-end[1])<.01,'blocked at '+end+' towards '+b)
    trips++
  }
  for(let i=0;i<vergePlots.length;i++){
    const {u,v}=vergePlots[i]
    assert.equal(ground.at(...q(u,v)),null)
    if(i)for(const e of [-.34,0,.34]){
      const z=(vergePlots[i-1].v+v)*.5+e
      cross(q(101,z),q(110,z))
      for(let j=0;j<=34;j++)
        assert.equal(ground.at(...q(101+j*.25,z)),.07,'unsealed path between beds '+i)
    }
  }
  for(const v of [16.38,25.54,34.78])for(const e of [-.36,0,.36])cross(q(77.6,v+e),q(101,v+e))
  for(const u of [82.99,84.1,88.03,92,93.08,96.65,100.54])cross(q(u,1),q(u,44))
  // An inset at the yellow corner is narrower than the route grid.
  const corner=qimingFrame.q(2.506,-.892)
  assert.equal(ground.at(...corner),.069)
  cross(corner,qimingFrame.q(4.39,.3))
  cross(qimingFrame.q(4.39,.3),qimingFrame.q(7.3,2.25))
  assert.equal(ground.at(...qimingFrame.q(5.6,-.55)),null)
  const group=new T.Group()
  const park=new JingxingCycles(group,new T.ShaderMaterial())
  const camera=new T.PerspectiveCamera(70,1.5,.1,750)
  const frustum=new T.Frustum()
  const tick=(y:number)=>{
    camera.position.fromArray(bridgeFrame.p(91,y,21))
    camera.up.set(0,0,-1)
    camera.lookAt(...bridgeFrame.p(91,0,21))
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    park.tick(camera,frustum,'medium',false)
  }
  tick(500)
  assert.equal(group.children.length,0,'distant view created cycle geometry')
  tick(24)
  tick(20)
  const meshes=group.children as T.InstancedMesh[]
  assert.equal(meshes.length,2)
  for(const mesh of meshes){
    const p=mesh.geometry.getAttribute('position')
    const triangles=mesh.geometry.index!.count/3
    if(triangles>300){
      let bottom=Infinity
      for(let i=0;i<p.count;i++)if(p.getX(i)<-.176&&Math.abs(p.getZ(i)+.144)<.048)
        bottom=Math.min(bottom,p.getY(i))
      assert.ok(Math.abs(bottom)<.0001,'kickstand is not level with the wheels')
      assert.ok(triangles<=1700,'keep close cycles small')
    }else assert.ok(triangles<=210,'do not add near parts to distant cycles')
    for(const sign of [-1,1]){
      let low=Infinity
      for(let i=0;i<p.count;i++)if(p.getZ(i)*sign>.4)low=Math.min(low,p.getY(i))
      assert.ok(Math.abs(low)<.00001,'floating wheel on template')
    }
  }
  tick(62)
  let count=0
  for(const mesh of meshes)for(let i=0;i<mesh.count;i++){
    const mat=new T.Matrix4()
    mesh.getMatrixAt(i,mat)
    const [x,y,z]=mat.elements.slice(12)
    assert.ok(Math.abs(y-.056)<.00001)
    const site=jingxingCycles.find(b=>Math.hypot(x-b.origin[0],z-b.origin[1])<.001)!
    assert.ok(site)
    const tint=new T.Color()
    mesh.getColorAt(i,tint)
    assert.equal(tint.getHex(),site.color)
    count++
  }
  assert.equal(count,63)
  tick(500)
  for(const mesh of meshes)assert.ok(!mesh.visible&&mesh.count===0)
  // From the far end of the bridge the last two rows straddle the
  // former 163 m cutoff. Include the measured crop and roll.
  const view=frameView('plazaAerial',760/438)!
  const wide=new T.PerspectiveCamera(view.fov,760/438,.1,1300)
  wide.position.set(...view.eye)
  wide.lookAt(...view.aim)
  wide.rotateZ((view.roll??0)*Math.PI/180)
  shiftLens(wide,view.shift)
  wide.updateMatrixWorld()
  frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(wide.projectionMatrix,wide.matrixWorldInverse))
  for(const q of ['low','medium','high'] as const)for(const fast of [false,true]){
    park.tick(wide,frustum,q,fast)
    const batches=meshes.filter(m=>m.visible)
    assert.equal(batches.length,1,'one batch for the long rows')
    const [mesh]=batches
    assert.equal(mesh.count,63)
    assert.ok(mesh.count*mesh.geometry.index!.count/3<=6100)
    const mat=new T.Matrix4(),tint=new T.Color()
    for(const [i,{origin:[x,z],color,yaw}] of jingxingCycles.entries()){
      mesh.getMatrixAt(i,mat)
      const e=mat.elements
      assert.ok(Math.hypot(e[12]-x,e[13]-.056,e[14]-z)<.00002)
      assert.ok(Math.hypot(e[8]-Math.sin(yaw),e[10]-Math.cos(yaw))<.000001)
      mesh.getColorAt(i,tint)
      assert.equal(tint.getHex(),color)
    }
  }
  const row=meshes.find(m=>m.visible)!
  const pts=row.geometry.attributes.position
  for(const s of [-1,1]){
    let bottom=Infinity
    for(let i=0;i<pts.count;i++){
      const x=pts.getX(i),y=pts.getY(i),z=pts.getZ(i)
      assert.ok(Math.abs(x)<.28&&Math.abs(z)<.86&&y>=-.00001&&y<1.09)
      assert.ok(Math.hypot(x,y+.056-.57,z)<1.07,'outside cycle culling sphere')
      if(Math.abs(z-s*.527)<.002)bottom=Math.min(bottom,y)
    }
    assert.ok(Math.abs(bottom)<.00001,'distant tyre height')
  }
  for(const y of [19,22,64,93,94,95,112,156]){
    tick(y)
    const placed=new Set<number>()
    for(const batch of meshes){
      assert.equal(batch.visible,batch.count>0)
      for(let i=0;i<batch.count;i++){
        const mat=new T.Matrix4()
        batch.getMatrixAt(i,mat)
        const [x,,z]=mat.elements.slice(12)
        const index=jingxingCycles.findIndex(b=>Math.hypot(x-b.origin[0],z-b.origin[1])<.00002)
        assert.ok(index>=0&&!placed.has(index),'duplicate cycle in two levels')
        placed.add(index)
      }
    }
    if(y>=64)assert.equal(placed.size,63)
  }
  assert.equal(meshes.length,3)
  checkOutlines(meshes)
  tick(500)
  for(const mesh of meshes)assert.ok(!mesh.visible&&mesh.count===0)
  console.log('Jingxing aerial',63*row.geometry.index!.count/3,'triangles, all qualities')
  console.log('Jingxing Road',count,'cycles, wheel support,',trips,'aisles and access checks')
}
