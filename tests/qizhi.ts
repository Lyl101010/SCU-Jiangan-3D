import * as T from 'three'
import assert from 'node:assert/strict'
import reference from '../data/qizhi-study.json'
import {views} from '../src/core/views'
import {qizhi} from '../src/model/labs'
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
