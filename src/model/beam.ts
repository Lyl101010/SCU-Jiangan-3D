import * as T from 'three'
import type {Vec} from '../core/types'

const up=new T.Vector3(0,1,0),unit=new T.Vector3(1,0,0)

/** Align the local X axis to the two endpoints. Keep the same mitres
 * in the shared bicycle template and the individual building models. */
export function beamPose(obj:T.Object3D,a:Vec,b:Vec,width:number,height:number){
  const dir=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)),length=dir.length()
  if(length<.0001)return false
  dir.normalize()
  obj.scale.set(length,height,width)
  obj.position.fromArray(a).addScaledVector(dir,length*.5)
  if(Math.abs(dir.y)>.999)obj.quaternion.setFromUnitVectors(unit,dir)
  else {
    const z=dir.clone().cross(up).normalize()
    obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(dir,z.clone().cross(dir),z))
  }
  return true
}
