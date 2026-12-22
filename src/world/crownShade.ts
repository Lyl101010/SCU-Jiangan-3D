import * as T from 'three'
import type {Plant} from './planting'
import {forecourtGeometry,forecourtVertex,forecourtFragment} from './forecourtShade'

// A low sun sees the side of a tree, not the circular crown from above.
// Store projected silhouettes in light coordinates. Long shadows can use
// coarser sampling along the ray than across a trunk. One single-channel
// target contains a full-campus strip and a local strip, side by side.
const size=2048
export const localSpan=384
// Include the tree belts beyond the campus outline and their longest
// projections. The light-aligned axes differ from the ground texture.
export const shadeSpan=[4096,2944] as const
const [width,depth]=shadeSpan

export function lightAxes(sun:T.Vector3){
  const h=Math.hypot(sun.x,sun.z)
  return new T.Vector3(sun.x/h,sun.z/h,h/sun.y)
}
export function floorPoint(axes:T.Vector3,x:number,y:number,z:number){
  return new T.Vector2(x*axes.x+z*axes.y-axes.z*y,z*axes.x-x*axes.y)
}
export function shadowCentre(eye:T.Vector3,axes:T.Vector3){
  const p=floorPoint(axes,eye.x,0,eye.z)
  // Snap to whole texels on both axes so a replacement map does not
  // shuffle the edges of shadows around a stationary object.
  const step=localSpan/8
  return p.divideScalar(step).round().multiplyScalar(step)
}

const vertex=/* glsl */`
attribute vec4 plant;
attribute vec2 profile;
uniform vec3 shadeAxes;
uniform vec2 halfArea,origin;
varying vec2 texel;
varying float along;
void main(){
  float h=profile.x+uv.y*plant.z;
  vec2 centre=vec2(dot(plant.xy,shadeAxes.xy),dot(plant.xy,vec2(-shadeAxes.y,shadeAxes.x)));
  // Signed width also reflects the silhouette. The mask is double sided.
  vec2 projected=centre+vec2(-h*shadeAxes.z,profile.y*(uv.x-.5));
  gl_Position=vec4((projected-origin)/halfArea,0.,1.);
  texel=(vec2(mod(plant.w,4.),1.-floor(plant.w/4.))+.002+.996*uv)*vec2(.25,.5);
  along=uv.y;
}`
const fragment=/* glsl */`
uniform sampler2D treeSheet;
varying vec2 texel;
varying float along;
void main(){
  // The same alpha atlas as the visible distant canopy. A larger
  // penumbra at the top of a tree keeps leaf gaps soft in the distance.
  float a=texture2D(treeSheet,texel,.18+along*.78).a;
  float shade=smoothstep(.051,.87,a)*(.94-.20*along);
  gl_FragColor=vec4(shade,0.,0.,1.);
}`

export const crownOcclusion=/* glsl */`
uniform sampler2D lowShade;
uniform vec3 shadeAxes;
uniform vec2 nearCrown;
float treeShadow(vec3 p){
  vec2 plane=vec2(dot(p.xz,shadeAxes.xy)-p.y*shadeAxes.z,
                  dot(p.xz,vec2(-shadeAxes.y,shadeAxes.x)));
  vec2 campus=plane/vec2(${width}.,${depth}.);
  vec2 local=(plane-nearCrown)/${localSpan}.;
  float blend=1.-smoothstep(.31,.476,max(abs(local.x),abs(local.y)));
  float border=1.-smoothstep(.475,.499,max(abs(campus.x),abs(campus.y)));
  vec2 farUV=vec2(.25,.5)+clamp(campus,-.492,.492)*vec2(.5,1.);
  vec2 nearUV=vec2(.75,.5)+clamp(local,-.49,.49)*vec2(.5,1.);
  float broad=texture2D(lowShade,farUV).r;
  return mix(broad,texture2D(lowShade,nearUV).r,blend)*border;
}`

type Source={trees:Plant[],image:T.Texture,base:(x:number,z:number)=>number,scale:(x:number,z:number)=>number}

function canopy(source:Source){
  const g=new T.InstancedBufferGeometry()
  g.setIndex([0,1,2,0,2,3])
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
  const plants=new Float32Array(4*source.trees.length),profiles=new Float32Array(2*source.trees.length)
  for(const [i,tree] of source.trees.entries()){
    const [x,z,h,k]=tree
    plants.set(tree,i*4)
    profiles[2*i]=source.base(x,z)
    profiles[2*i+1]=h*source.scale(x,z)*(k===2?.433:k===3?1.15:k===4?.78:.965)
  }
  g.setAttribute('plant',new T.InstancedBufferAttribute(plants,4))
  g.setAttribute('profile',new T.InstancedBufferAttribute(profiles,2))
  g.instanceCount=source.trees.length
  return g
}

export class CrownShade {
  readonly field={lowShade:{value:null as T.Texture|null},shadeAxes:{value:new T.Vector3()},nearCrown:{value:new T.Vector2()}}
  private source?:Source
  private scene=new T.Scene()
  private mesh?:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  private forecourt?:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private gardenBounds=new T.Box2()
  private mask?:T.WebGLRenderTarget
  private halfArea={value:new T.Vector2()}
  private origin={value:new T.Vector2()}
  revisions=0
  get active(){return !!this.mask}
  configure(source:Source){this.source=source}
  private allocate(source:Source){
    this.mask=new T.WebGLRenderTarget(size,size,{format:T.RedFormat,depthBuffer:false,stencilBuffer:false,
      generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter})
    this.mask.scissorTest=true
    const material=new T.ShaderMaterial({
      vertexShader:vertex,fragmentShader:fragment,transparent:true,side:T.DoubleSide,
      blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
      depthTest:false,depthWrite:false,toneMapped:false,
      uniforms:{treeSheet:{value:source.image},shadeAxes:this.field.shadeAxes,origin:this.origin,halfArea:this.halfArea}
    })
    // Overlap is a union. A deeper forest does not darken the same
    // ground once per tree. Front/back winding does not vary by instance.
    material.forceSinglePass=true
    this.mesh=new T.Mesh(canopy(source),material)
    this.mesh.frustumCulled=false
    this.scene.background=new T.Color(0)
    const garden=new T.ShaderMaterial({
      vertexShader:forecourtVertex,fragmentShader:forecourtFragment,transparent:true,side:T.DoubleSide,
      blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
      depthTest:false,depthWrite:false,toneMapped:false,
      uniforms:{shadeAxes:this.field.shadeAxes,origin:this.origin,halfArea:this.halfArea}
    })
    garden.forceSinglePass=true
    this.forecourt=new T.Mesh(forecourtGeometry(),garden)
    this.forecourt.frustumCulled=false
    this.scene.add(this.mesh,this.forecourt)
    this.field.lowShade.value=this.mask.texture
  }
  release(){
    if(!this.mesh)return
    this.field.lowShade.value=null
    const court=this.forecourt!
    this.scene.remove(this.mesh,court)
    court.geometry.dispose()
    court.material.dispose()
    this.forecourt=undefined
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.mask?.dispose()
    this.mesh=this.mask=undefined
  }
  draw(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,sun:T.Vector3){
    if(!this.source)return
    const axes=this.field.shadeAxes.value,centre=this.field.nearCrown.value
    const next=lightAxes(sun),full=!this.mask||!axes.equals(next)
    const here=shadowCentre(camera.position,next)
    if(!full&&here.distanceToSquared(centre)<71*71)return
    if(!this.mask)this.allocate(this.source)
    axes.copy(next)
    centre.copy(here)
    const court=this.forecourt!,bounds=this.gardenBounds
    if(full){
      // The verge is long and asymmetric. Use its actual footprint in
      // light space, recalculated only on allocation or a change of sun.
      bounds.makeEmpty()
      const {position,shape}=court.geometry.attributes
      for(let i=0;i<position.count;i++){
        const p=floorPoint(axes,position.getX(i),position.getY(i),position.getZ(i))
        const side=shape.getY(i)
        p.y+=side+Math.sign(side)*.12
        bounds.expandByPoint(p)
      }
      bounds.expandByScalar(.5)
    }
    const buffer=this.mask!,previous=renderer.getRenderTarget()
    const render=(local:boolean)=>{
      buffer.viewport.set(local?size/2:0,0,size/2,size)
      buffer.scissor.copy(buffer.viewport)
      if(local){
        this.origin.value.copy(centre)
        this.halfArea.value.setScalar(localSpan/2)
      }else{
        this.origin.value.set(0,0)
        this.halfArea.value.set(width/2,depth/2)
      }
      // The coarse half is for tree masses, not sub-metre masonry.
      const r=localSpan/2
      court.visible=local&&bounds.max.x>=centre.x-r&&bounds.min.x<=centre.x+r&&
        bounds.max.y>=centre.y-r&&bounds.min.y<=centre.y+r
      renderer.setRenderTarget(buffer)
      renderer.render(this.scene,camera)
    }
    try{
      if(full)render(false)
      render(true)
      this.revisions++
    }finally{
      renderer.setRenderTarget(previous)
    }
  }
}
