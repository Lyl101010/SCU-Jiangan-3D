import * as T from 'three'

/** Reuse a nearby planar reflection while a software renderer is moving.
 * A turn in place can use the previous projection exactly. A moving eye
 * changes parallax. Choose one reference height over the water for the
 * trees and windows and fade the reflection as the baseline grows. */
export class LakeSnapshot {
  readonly sample=new T.Vector3(1,0,0)
  private readonly from=new T.Vector3()
  private surface=0
  private at=-Infinity
  private strength=0
  private readonly horizon=11
  invalidate(){
    this.at=-Infinity
    this.sample.set(1,0,0)
  }
  capture(eye:T.Vector3,water:number,now:number,strength:number){
    this.from.copy(eye)
    this.surface=water
    this.at=now
    this.strength=strength
    this.sample.set(1,0,0)
  }
  reuse(eye:T.Vector3,now:number){
    const a=this.from.y-this.surface,b=eye.y-this.surface
    if(this.at===-Infinity||a<=0||b<=0||now<this.at||now-this.at>=18){
      this.invalidate()
      return 0
    }
    const dx=this.from.x-eye.x,dz=this.from.z-eye.z
    const walk=Math.hypot(dx,dz)/Math.min(62,5+.54*a)
    const lift=Math.abs(b-a)/(.55+.17*a)
    const travel=Math.max(walk,lift)
    if(travel>=1){
      this.invalidate()
      return 0
    }
    // Intersect a ray from the current mirror eye with the reference
    // plane, then intersect that point's old ray with the water plane.
    // This collapses to q = p * scale + offset in XZ on the GPU.
    const k=this.horizon/(this.horizon+a)
    const scale=(b+this.horizon)*a/(b*(a+this.horizon))
    this.sample.set(scale,dx*k+(1-scale)*eye.x,dz*k+(1-scale)*eye.z)
    return this.strength*(1-T.MathUtils.smoothstep(travel,.18,1))*
      (1-T.MathUtils.smoothstep(now-this.at,9,18))
  }
}
