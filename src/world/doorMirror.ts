import * as T from 'three'
import type {Quality} from '../core/types'
import {drawMirror,type MirrorPrograms} from './mirrorPrograms'

// Paving belongs in vertical reflections. Water and rain cameras must
// still exclude it, together with their own reflective surfaces.
export const doorGroundLayer=5

// A vertical window is an off-axis aperture viewed from the reflected
// eye. Its four corners define the rendering frustum, even from a side
// approach. Looking around from one position does not change the image.
export class DoorMirror {
  private readonly view=new T.PerspectiveCamera()
  private readonly normal:T.Vector3
  private readonly across:T.Vector3
  private readonly eye=new T.Vector3()
  private readonly bounds=new T.Box3()
  private readonly offset=new T.Vector3()
  private readonly aim=new T.Vector3()
  private readonly image={value:null as T.Texture|null}
  private readonly gain={value:0}
  readonly uniforms={doorScene:this.image,doorGain:this.gain}
  private target?:T.WebGLRenderTarget
  private dirty=true
  private last=-1
  passes=0
  constructor(readonly center:T.Vector3,readonly yaw:number,readonly width:number,readonly height:number){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    this.normal=new T.Vector3(s,0,c)
    this.across=new T.Vector3(c,0,-s)
    this.view.layers.enable(2)
    this.view.layers.enable(doorGroundLayer)
    for(const sign of [-1,1]){
      const p=center.clone().addScaledVector(this.across,sign*width/2)
      for(const dy of [-height*.5,height*.5])this.bounds.expandByPoint(p.clone().setY(p.y+dy))
    }
  }
  get size(){return this.target?[this.target.width,this.target.height]:null}
  changed(){this.dirty=true}
  discard(){
    this.image.value=null
    this.gain.value=0
    this.target?.dispose()
    this.target=undefined
    this.dirty=true
  }
  project(eye:T.Vector3){
    const view=this.view
    const u=this.offset.subVectors(eye,this.center)
    const d=u.dot(this.normal)
    if(d<=.13)return
    view.position.copy(eye).addScaledVector(this.normal,-2*d)
    view.lookAt(this.aim.copy(view.position).add(this.normal))
    view.updateMatrixWorld()
    // Start just beyond the glass and the flush mullions. The reversed
    // right axis is compensated when reading this image on the pane.
    const x=u.dot(this.across),y=-u.y
    const near=d+.047,f=near/d,w=this.width/2,h=this.height/2
    view.near=near
    view.far=6200
    view.projectionMatrix.makePerspective(f*(x-w),f*(x+w),f*(y+h),f*(y-h),near,view.far)
    view.projectionMatrixInverse.copy(view.projectionMatrix).invert()
    return view
  }
  update(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,
         frustum:T.Frustum,quality:Quality,fast:boolean,region:T.Vector4,shared?:MirrorPrograms,motionTime?:number){
    const p=camera.position,d2=p.distanceToSquared(this.center)
    if(quality==='low'||d2>36*36){
      if(this.target)this.discard()
      return
    }
    if(fast||d2>=26*26||!frustum.intersectsBox(this.bounds)){
      this.gain.value=0
      return
    }
    const view=this.project(p)
    if(!view){this.gain.value=0;return}
    const w=quality==='high'?976:608,h=Math.round(w*this.height/this.width)
    const blend=1.-T.MathUtils.smoothstep(Math.sqrt(d2),16,26)
    // Hardware motion uses the full scene. Bound updates while walking,
    // then return to the final eye without reusing the travelling pose.
    const delta=this.eye.distanceToSquared(p)
    const reuse=motionTime!==undefined&&motionTime-this.last<(quality==='high'?.073:.13)&&delta<.19
    if(this.target&&this.target.width===w&&!this.dirty&&(delta<.0001||reuse)){
      this.gain.value=blend
      return
    }
    this.target??=new T.WebGLRenderTarget(w,h,{
      generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:true
    })
    this.target.setSize(w,h)
    const saved=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate
    // Even geometry behind the near plane binds its samplers.
    this.image.value=null
    this.gain.value=0
    renderer.shadowMap.needsUpdate=false
    // The ordinary view drops tree cards inside the detailed grove.
    // The upright virtual camera sees only the cards. Restore this
    // region even if a render fails, before drawing the real view.
    const previous=region.w
    region.w=0
    try{
      drawMirror(renderer,scene,view,this.target,shared)
    }finally{
      region.w=previous
      renderer.setRenderTarget(saved)
      renderer.shadowMap.needsUpdate=shadow
    }
    this.image.value=this.target.texture
    this.gain.value=blend
    this.dirty=false
    this.last=motionTime??-1
    this.eye.copy(p)
    this.passes++
  }
}
