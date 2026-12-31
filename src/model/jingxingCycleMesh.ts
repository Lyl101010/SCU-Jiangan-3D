import * as T from 'three'
import {parkedCycle} from './arenaCycles'
import {beamPose} from './beam'

export type CycleLevel='near'|'far'|'row'

/** One geometry per detail level, no per-wheel or per-spoke transforms in
 * the render loop. Only the painted frame and rims receive instance tint. */
export function cycleGeometry(level:CycleLevel){
  const detail=level==='near'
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
  if(!detail){
    // Retain the same axle spacing, open wheel centres and main joints.
    // A sloping rim on each side keeps a readable edge when an individual
    // tyre is thinner than one pixel. Only the middle level needs spokes.
    const distant=level==='row'
    const rubber=0x26272f,steel=0xbccbd4
    const width=distant?.055:.042
    const rim=new T.CylinderGeometry(distant?.235:.26,.329,width,distant?6:10,1,true,Math.PI/2)
    rim.translate(0,width*.5,0)
    for(const z of [-.527,.527]){
      pose.scale.set(1,1,1)
      pose.position.set(0,.329,z)
      for(const side of [-1,1]){
        pose.rotation.set(0,0,side*Math.PI/2)
        append(rim,rubber)
      }
      if(distant)continue
      for(let k=0;k<3;k++){
        const t=k*Math.PI/3,y=.277*Math.sin(t),s=.277*Math.cos(t)
        if(beamPose(pose,[0,.329-y,z-s],[0,.329+y,z+s],.038,.019))append(rod,steel)
      }
      pose.position.set(0,.329,z)
      pose.rotation.set(0,0,0)
      pose.scale.set(.149,.099,.097)
      append(rod,paint)
    }
    rim.dispose()
    // Merge the two fork stays and pedal arms into broader tubes. Vary
    // the width independently to preserve the silhouette from above.
    const tube=(z:number,y:number,b:number,h:number,w:number)=>{
      if(beamPose(pose,[0,y,z],[0,h,b],w*(distant?1.26:1.75),w*(distant?.9:.83)))append(rod,paint)
    }
    tube(-.527,.329,-.071,.296,distant?.105:.061)
    tube(-.071,.296,-.238,.863,distant?.113:.068)
    tube(-.071,.296,.38,.724,distant?.133:.078)
    tube(.527,.329,.308,1.012,distant?.105:.068)
    if(!distant){
      tube(-.527,.329,-.186,.654,.05)
      tube(-.135,.515,.359,.785,.052)
      tube(.336,.866,.526,.84,.064)
    }
    if(beamPose(pose,[0,.881,-.36],[0,.881,-.13],.23,.121))append(rod,rubber)
    if(beamPose(pose,[-.265,1.012,.309],[.265,1.012,.309],.064,.063))append(rod,steel)
    if(!distant)for(const x of [-.238,.238]){
      if(beamPose(pose,[x,1.012,.309],[x,1.027,.171],.051,.05))append(rod,rubber)
    }
    pose.position.set(0,.83,.53)
    pose.rotation.set(0,0,0)
    pose.scale.set(.34,.203,.27)
    append(cube,0x464e54)
  }else parkedCycle({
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
  // Each level uses its own rim cross section. Set both wheels on
  // the pavement once, before placing any instances.
  g.computeBoundingBox()
  g.translate(0,-g.boundingBox!.min.y,0)
  g.computeBoundingSphere()
  return g
}
