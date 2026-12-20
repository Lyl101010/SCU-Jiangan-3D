import * as T from 'three'
import assert from 'node:assert/strict'
import reference from '../data/qizhi-study.json'
import {views} from '../src/core/views'
import {qizhi} from '../src/model/labs'
import {inside} from '../src/core/geometry'
import {tileCount,herringbone} from '../src/world/labPaving'
import type {Plant} from '../src/world/planting'
import court from '../data/qizhi-garden.json'
import {qizhiFront,qizhiPlan} from '../src/model/qizhiPlan'
import {Batch,release} from '../src/model/batch'
import type {Campus,Vec} from '../src/core/types'
import type {Materials} from '../src/world/materials'
import type {Ground} from '../src/navigation/ground'

const {p,q}=qizhiFront
const marks:Vec[]=[
  [1.54,39.7,58.33],[7.58,39.7,58.33],[1.58,.01,58.36],[7.4,17.94,57.61],
  [2.126,17.99,76.72],[2.31,0,76.72],[24.21,20.652,48.18],
  [23.14,17.51,50.29],[40.82,17.51,50.29],[23.16,15.05,57.56],
  [8.89,15.05,57.55],[8.89,13.06,57.55],[43.74,22.15,47.83],
  [1.08,9.14,66.36],[1.08,13.68,66.36],[1.08,18.25,66.36]
]

/** Find the closest rendered surface to every landmark. Include instanced
 * metalwork and use the same projected camera as the browser. */
function positions(root:T.Group){
  const targets=marks.map(m=>new T.Vector3(...p(...m)))
  const nearest=targets.map(()=>new T.Vector3())
  const distance=targets.map(()=>Infinity)
  const v=new T.Vector3(),tri=new T.Triangle(),matrix=new T.Matrix4()
  root.traverse(child=>{
    if(!(child instanceof T.Mesh))return
    const geometry=child.geometry
    const xyz=geometry.attributes.position,index=geometry.index
    const instances=child instanceof T.InstancedMesh
    for(let k=0;k<(instances?child.count:1);k++){
      if(instances){
        child.getMatrixAt(k,matrix)
        matrix.premultiply(child.matrixWorld)
      }else matrix.copy(child.matrixWorld)
      const get=(v:T.Vector3,i:number)=>v.fromBufferAttribute(xyz,index?index.getX(i):i).applyMatrix4(matrix)
      for(let j=0;j<(index?.count??xyz.count);j+=3){
        get(tri.a,j);get(tri.b,j+1);get(tri.c,j+2)
        for(const [i,t] of targets.entries()){
          if(distance[i]<1e-11)continue
          const d=tri.closestPointToPoint(t,v).distanceToSquared(t)
          if(d<distance[i]){distance[i]=d;nearest[i].copy(v)}
        }
      }
    }
  })
  for(const [i,d] of distance.entries())assert.ok(d<.058**2,'missing anchor '+i+' by '+Math.sqrt(d))
  return nearest
}

export function checkQizhi(data:Campus,ground:Ground){
  const building=data.buildings.find(b=>b.kind==='qizhi')!
  const {r,outline}=qizhiPlan(building)
  assert.equal(outline.length,r.length+4)
  const {eye,aim,fov}=views.qizhiPhoto
  assert.deepEqual([eye,aim,fov],[reference.eye,reference.aim,reference.fov])
  const [width,height]=reference.viewport
  const camera=new T.PerspectiveCamera(fov,width/height,.1,4400)
  camera.position.fromArray(eye);camera.lookAt(...aim);camera.updateMatrixWorld()
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const detail of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    m.sign=()=>{}
    qizhi(m,building,detail)
    const root=m.build(building.id)
    root.updateMatrixWorld()
    const deviations=positions(root).map((pt,i)=>{
      const [x,y]=reference.marks[i]
      const a=pt.project(camera)
      return Math.hypot((a.x+1)*width/2-x,(1-a.y)*height/2-y)
    })
    const mean=deviations.reduce((a,b)=>a+b)/deviations.length
    assert.ok(mean<5&&Math.max(...deviations)<10&&Math.max(...deviations.slice(-3))<3)
    const down=(u:number,y:number,v:number)=>
      new T.Raycaster(new T.Vector3(...p(u,y,v)),new T.Vector3(0,-1,0)).intersectObject(root,true)[0]?.point.y
    for(const y of [9.14,13.68,18.25]){
      const deck=down(1.63,y+.61,64.46)
      assert.ok(Math.abs(deck-y)<.003,'open platform deck '+deck)
    }
    const lobby=new T.Vector3(...views.qizhiPorch.eye)
    const trace=(dir:T.Vector3)=>new T.Raycaster(lobby,dir).intersectObject(root,true)[0]
    const floor=trace(new T.Vector3(0,-1,0)),above=trace(new T.Vector3(0,1,0))
    assert.ok(Math.abs(floor.distance-1.64)<.001,'actual floor at preset')
    // The vertical ray alone can miss a louvre. The floor above starts
    // 41 cm ahead, inside the camera margin. Check it independently.
    assert(!above||above.point.y>4.63,'clearance at the eye')
    const next=new T.Raycaster(new T.Vector3(...p(103.1,3.14,74.1)),new T.Vector3(0,1,0))
    const landing=next.intersectObject(root,true)[0]
    assert(Math.abs(landing.point.y-5.17)<.001,'actual underside at edge of landing')
    for(let k=0;k<32;k++){
      const theta=k*Math.PI/16
      const hit=trace(new T.Vector3(Math.cos(theta),0,Math.sin(theta)))
      assert(!hit||hit.distance>.52,'porch camera clips mesh '+[k,hit?.distance])
    }
    // Test the exposed stone above and below the backing cylinder. Both
    // must be flush across the same chord, including near each end.
    const n=detail?24:16
    for(const [u,v,r] of court.roundBeds){
      const [x,z]=q(u,v)
      for(let i=0;i<n;i++)for(const k of [.12,.5,.88]){
        const a=(i+k)*2*Math.PI/n
        const ray=new T.Vector3(-Math.cos(a),0,-Math.sin(a))
        const edge=(h:number)=>{
          const origin=new T.Vector3(x,h,z).addScaledVector(ray,-r-.14)
          const hit=new T.Raycaster(origin,ray,0,.32).intersectObject(root,true)[0]
          assert(hit,'missing face on stone rim '+[u,i,k,h])
          return hit.distance
        }
        const raised=edge(.2),base=edge(.139)
        assert(Math.abs(raised-base)<.0002,'backing breaks through stone by '+(raised-base))
      }
    }
    const crown=down(4.7,44,59.54)
    assert.ok(Math.abs(crown-39.7)<.001)
    for(const v of [66.6,68.25,70.91,72.45,74.68,76.24]){
      assert.ok(Math.abs(down(103.1,3.6,v)-1.5)<.001,'uncovered entrance floor')
    }
    console.log('Qizhi',detail?'near':'far','16 marks, mean / max',mean.toFixed(2),
      Math.max(...deviations).toFixed(2),'px, platforms',...deviations.slice(-3).map(d=>d.toFixed(2)))
    release(root)
  }
  mat.dispose()
  for(const [u,v] of [[1.63,60],[18,57.71],[23.79,51.87],[43,49.75],
    [97.5,71.46],[99.4,72.64],[107.8,70.26],[110.4,79.3],[94.67,79.3],[103.12,65.35]])
    assert.equal(ground.at(...q(u,v)),null,'missed wall '+[u,v])
  let visits=0
  for(const u of [102.57,103.08,103.62]){
    const a=q(u,91.1),b=q(u,65.92)
    let last=0
    for(let j=0;j<=310;j++){
      const h=ground.at(...q(u,91.1-j*25.18/310))
      assert.ok(h!==null&&Math.abs(last-h)<.15,'entrance obstructed '+[u,j,h])
      last=h
      visits++
    }
    assert.equal(last,1.5)
    for(const [left,right] of [[a,b],[b,a]]){
      const dest=ground.move(left,right[0]-left[0],right[1]-left[1])
      assert.ok(Math.hypot(dest[0]-right[0],dest[1]-right[1])<.00001)
    }
  }
  console.log('Qizhi porch',visits,'walkable samples, 6 traversals')
}

export function checkQizhiCourt(data:Campus,ground:Ground,trees:Plant[]){
  const grid=new Uint8Array(tileCount*tileCount)
  for(const [x,y,w,h] of herringbone()){
    assert.equal(w*h,2)
    for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++)
      grid[(j%tileCount)*tileCount+i%tileCount]++
  }
  assert.ok(grid.every(n=>n===1),'herringbone seam')

  const aprons=data.areas.filter(a=>a.id.startsWith('qizhi-'))
  const at=(u:number,v:number)=>aprons.filter(a=>inside(q(u,v),a.plan))
  assert.ok(aprons.every(a=>a.layer==='plaza'))
  for(const [u,v] of [...court.roundBeds,...court.islands,...court.verge]){
    const [x,z]=q(u,v)
    assert.equal(trees.filter(t=>Math.hypot(t[0]-x,t[1]-z)<.08).length,1)
    assert.equal(ground.at(x,z),null)
  }
  const test=(u:number,v:number,open:boolean)=>{
    assert.equal(ground.at(...q(u,v))!==null,open,'well or post '+[u,v])
    assert.equal(at(u,v).length,1)
  }
  for(const [u,v,r] of court.roundBeds){
    for(let i=0;i<12;i++){
      const radial=(d:number,open:boolean)=>
        test(u+d*Math.cos(i*Math.PI/6),v+d*Math.sin(i*Math.PI/6),open)
      radial(r-.02,false)
      radial(r+.53,true)
    }
  }
  for(const [u,v] of court.islands){
    for(const k of [-1,1]){
      test(u+2.58*k,v,false)
      test(u,v+1.64*k,false)
      test(u+3.16*k,v,true)
      test(u,v+2.16*k,true)
    }
  }
  for(const [u,v] of court.lanterns){
    test(u,v,false)
    test(u,v-.69,true)
  }
  let samples=0,runs=0
  // The lane, both pale dividers, and the long walk between tree rows.
  for(const v of [27.41,27.86,29.3,30.77,32.08,32.65,38.66,40.68,41.98]){
    const a=q(-9.41,v),b=q(84.26,v)
    for(let j=0;j<=950;j++){
      const u=-9.41+93.67*j/950
      const areas=at(u,v)
      assert.equal(areas.length,1,'seam '+[u,v])
      if(v>27.61&&v<32.46)assert.equal(areas[0].id,'qizhi-lane')
      assert.equal(ground.at(...q(u,v)),.07,'path '+[u,v])
      samples++
    }
    for(const [start,end] of [[a,b],[b,a]]){
      const dest=ground.move(start,end[0]-start[0],end[1]-start[1])
      assert.ok(Math.hypot(dest[0]-end[0],dest[1]-end[1])<.00001,'traverse '+v)
      runs++
    }
  }
  console.log('Qizhi garden',aprons.length,'surfaces',grid.length,'brick cells',samples,'clear samples',runs,'traversals')
}
