import * as T from 'three'

// WaterSight reserves the same room for a future moving observer.
export const snapshotWalk=(a:number)=>Math.min(62,5+.54*a)
export const snapshotLift=(a:number)=>.55+.17*a

/** Reuse a nearby planar reflection while a software renderer is moving.
 * A turn in place can use the previous projection exactly. A moving eye
 * changes parallax. Choose one reference height over the water for the
 * trees and windows and fade the reflection as the baseline grows. */
export class LakeSnapshot {
  private readonly horizon=11
  readonly sample=new T.Vector4(0,0,0,this.horizon)
  private readonly from=new T.Vector3()
  private surface=0
  private at=-Infinity
  private movingSince=Infinity
  private strength=0
  invalidate(){
    this.at=-Infinity
    this.sample.set(0,0,0,this.horizon)
  }
  capture(eye:T.Vector3,water:number,now:number,strength:number){
    this.from.copy(eye)
    this.surface=water
    this.at=now
    this.movingSince=Infinity
    this.strength=strength
    this.sample.set(0,0,0,this.horizon)
  }
  reuse(eye:T.Vector3,now:number){
    const a=this.from.y-this.surface,b=eye.y-this.surface
    // The regularly presented stationary image can be as old as a tab
    // left open overnight. Start the fade clock on the first moving draw.
    if(this.movingSince===Infinity)this.movingSince=now
    const elapsed=now-this.movingSince
    if(this.at===-Infinity||a<=0||b<=0||now<this.at||elapsed<0||elapsed>=18){
      this.invalidate()
      return 0
    }
    const dx=this.from.x-eye.x,dz=this.from.z-eye.z
    const walk=Math.hypot(dx,dz)/snapshotWalk(a)
    const lift=Math.abs(b-a)/snapshotLift(a)
    const travel=Math.max(walk,lift)
    if(travel>=1){
      this.invalidate()
      return 0
    }
    // Intersect the mirrored ray with the reference plane and then the
    // old ray with the reflected surface. The surface height may differ
    // from the camera plane when the lake and pools share an aerial view.
    const k=1/(a+this.horizon)
    this.sample.set(dx*k,dz*k,(a-b)*k,this.horizon)
    return this.strength*(1-T.MathUtils.smoothstep(travel,.18,1))*
      (1-T.MathUtils.smoothstep(elapsed,9,18))
  }
}
