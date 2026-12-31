import * as T from 'three'
import {pavingLevel} from '../core/elevation'
import {cycleGeometry,type CycleLevel} from '../model/jingxingCycleMesh'
import {jingxingCycles} from '../model/jingxingPlan'
import type {Quality} from '../core/types'

function instances(level:CycleLevel,mat:T.ShaderMaterial){
  const mesh=new T.InstancedMesh(cycleGeometry(level),mat,jingxingCycles.length)
  mesh.name=level==='row'?'景行路 · 自行车排':level==='near'?'景行路 · 近处自行车':'景行路 · 远处自行车'
  mesh.layers.set(1)
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.setColorAt(0,new T.Color())
  mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=0
  return mesh
}

export class JingxingCycles{
  private near?:T.InstancedMesh
  private far?:T.InstancedMesh
  private row?:T.InstancedMesh
  private rows=jingxingCycles.map(({origin:[x,z],yaw,color})=>({
    sphere:new T.Sphere(new T.Vector3(x,.57,z),1.07),
    matrix:new T.Matrix4().makeRotationY(yaw).setPosition(x,pavingLevel.plaza,z),
    paint:new T.Color(color)
  }))
  private bounds=new T.Box3().setFromPoints(this.rows.map(r=>r.sphere.center)).expandByScalar(1.07)
  constructor(private parent:T.Group,private mat:T.ShaderMaterial){}
  private create(level:CycleLevel){
    const mesh=instances(level,this.mat)
    this.parent.add(mesh)
    return mesh
  }
  tick(camera:T.PerspectiveCamera,frustum:T.Frustum,q:Quality,fast:boolean){
    for(const mesh of [this.near,this.far,this.row])if(mesh){mesh.visible=false;mesh.count=0}
    const range=fast?182:q==='low'?189:q==='medium'?217:258
    const middle=fast?55:q==='low'?66:q==='medium'?95:130
    const eye=camera.position
    if(this.bounds.distanceToPoint(eye)>range||!frustum.intersectsBox(this.bounds))return
    const close=fast?9:q==='low'?13:q==='medium'?23:34
    for(const {sphere,matrix,paint} of this.rows){
      const d2=eye.distanceToSquared(sphere.center)
      if(d2>range*range||!frustum.intersectsSphere(sphere))continue
      const mesh=d2<close*close?(this.near??=this.create('near')):
        d2<middle*middle?(this.far??=this.create('far')):(this.row??=this.create('row'))
      mesh.setMatrixAt(mesh.count,matrix)
      mesh.setColorAt(mesh.count++,paint)
    }
    for(const mesh of [this.near,this.far,this.row])if(mesh?.count){
      mesh.visible=true
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor!]){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,mesh.count*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }
}
