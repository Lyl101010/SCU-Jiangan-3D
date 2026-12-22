import * as T from 'three'
import {pavingLevel} from '../core/elevation'
import {parkedCycle} from '../model/arenaCycles'
import {beamPose} from '../model/beam'
import {jingxingCycles} from '../model/jingxingPlan'
import type {Quality} from '../core/types'

/** One geometry per detail level, no per-wheel or per-spoke transforms in
 * the render loop. Only the painted frame and rims receive instance tint. */
export function cycleGeometry(detail:boolean){
  const paint=0xffffff
  const pos:number[]=[],normals:number[]=[],finish:number[]=[],idx:number[]=[]
  const cube=new T.BoxGeometry(1,1,1)
  const rod=detail?cube:new T.CylinderGeometry(.55,.55,1,3,1,true).rotateZ(-Math.PI/2)
  const pose=new T.Object3D(),axis=new T.Matrix3(),v=new T.Vector3(),c=new T.Color()
  function append(g:T.BufferGeometry,tint:number){
    pose.updateMatrix()
    axis.getNormalMatrix(pose.matrix)
    const start=pos.length/3
    const {position,normal}=g.attributes
    c.setHex(tint)
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(pose.matrix)
      pos.push(v.x,v.y,v.z)
      v.fromBufferAttribute(normal,i).applyNormalMatrix(axis)
      normals.push(v.x,v.y,v.z)
      finish.push(c.r,c.g,c.b,tint===paint?-1:0)
    }
    for(const k of g.index!.array)idx.push(start+k)
  }
  parkedCycle({
    beam(a,b,w,h,tint){
      if(beamPose(pose,a,b,w,h))append(rod,tint)
    },
    box(p,size,tint,yaw=0){
      pose.position.fromArray(p)
      pose.rotation.set(0,yaw,0)
      pose.scale.fromArray(size)
      append(cube,tint)
    }
  },detail,[0,0],0,0,paint)
  cube.dispose()
  if(rod!==cube)rod.dispose()
  const g=new T.BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('finish',new T.Float32BufferAttribute(finish,4))
  // The triangular tubes of the distance model and the rectangular
  // mitres of the near one have different inscribed radii. Lower each
  // finished template to its actual tyre contacts, only once.
  g.computeBoundingBox()
  g.translate(0,-g.boundingBox!.min.y,0)
  g.computeBoundingSphere()
  return g
}

function instances(detail:boolean,mat:T.ShaderMaterial){
  const mesh=new T.InstancedMesh(cycleGeometry(detail),mat,jingxingCycles.length)
  mesh.name=detail?'景行路 · 近处自行车':'景行路 · 远处自行车'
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
  private rows=jingxingCycles.map(({origin:[x,z],yaw,color})=>({
    sphere:new T.Sphere(new T.Vector3(x,.57,z),1.07),
    matrix:new T.Matrix4().makeRotationY(yaw).setPosition(x,pavingLevel.plaza,z),
    paint:new T.Color(color)
  }))
  private bounds=new T.Box3().setFromPoints(this.rows.map(r=>r.sphere.center)).expandByScalar(1.07)
  constructor(private parent:T.Group,private mat:T.ShaderMaterial){}
  private create(detail:boolean){
    const mesh=instances(detail,this.mat)
    this.parent.add(mesh)
    return mesh
  }
  tick(camera:T.PerspectiveCamera,frustum:T.Frustum,q:Quality,fast:boolean){
    for(const mesh of [this.near,this.far])if(mesh){mesh.visible=false;mesh.count=0}
    const range=fast?82:q==='low'?112:q==='medium'?163:209
    const eye=camera.position
    if(this.bounds.distanceToPoint(eye)>range||!frustum.intersectsBox(this.bounds))return
    const close=fast?9:q==='low'?13:q==='medium'?23:34
    for(const {sphere,matrix,paint} of this.rows){
      const d2=eye.distanceToSquared(sphere.center)
      if(d2>range*range||!frustum.intersectsSphere(sphere))continue
      const mesh=d2<close*close?(this.near??=this.create(true)):(this.far??=this.create(false))
      mesh.setMatrixAt(mesh.count,matrix)
      mesh.setColorAt(mesh.count++,paint)
    }
    for(const mesh of [this.near,this.far])if(mesh?.count){
      mesh.visible=true
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor!]){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,mesh.count*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }
}
