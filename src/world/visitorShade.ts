import * as T from 'three'
import {bridgeFrame,bridgeYaw} from '../model/axialPlan'
import {daylight,sunrise,afternoonSun,westSun} from './twilight'

// One small monochrome image per nearby person. A person, their umbrella,
// bicycle and both wheels share a tile, so overlapping parts cast one shadow.
// Reserve three texels (1.5 at half size). Morning shadows are long and
// narrow. Align the long side of the *same* tile with their projection
// instead of enlarging the texture or cutting off the top of a head.
// The nearest four rows keep 128 x 96 samples per person. A second
// strip has 32 half-resolution cells for the smaller, distant walkers.
// Both share one R8 target, one batch of bodies and one of wheels.
const grid=4
export const closeSlots=grid*grid
const capacity=closeSlots*3
type Surface='bridge'|'court'|'plaza'
const c=Math.cos(bridgeYaw),s=Math.sin(bridgeYaw),edge=.46875
function layout(sun:T.Vector3,span:number,depth:number,angle:number,anchor:number){
  const light=new T.Vector2(sun.x/sun.y,sun.z/sun.y)
  const u=Math.cos(angle),v=Math.sin(angle)
  const axes=new T.Vector4(u/span,v/span,-v/depth,u/depth)
  // A receiving strip on the ground still has to follow the bridge axes
  // to split at the ramps and clamp against the two railings.
  const along=Math.abs(c*u-s*v),cross=Math.abs(s*u+c*v)
  const coverU=span*along+depth*cross,coverV=span*cross+depth*along
  return {span,depth,edge,anchor,light,axes,coverU,coverV}
}
export const shadowLayout=layout(daylight,4,3,-bridgeYaw,1)
export const morningLayout=layout(sunrise,14.4,2.6,Math.atan2(sunrise.z,sunrise.x),1.08)
export const afternoonLayout=layout(afternoonSun,6.8,2.95,Math.atan2(afternoonSun.z,afternoonSun.x),1.02)
export const goldenLayout=layout(westSun,14.4,2.6,Math.atan2(westSun.z,westSun.x),1.08)
export type SunLayout=typeof shadowLayout
export const shadeCapacity=capacity
const width=128*grid,high=96*grid,height=high+48*grid

// Calculate the same sun-space coordinates for the caster and the pavement.
// The projection along the light ray is independent of the surface height.
const project=/* glsl */`
  uniform vec2 sunlight;
  uniform vec4 axes;
  vec2 projectPoint(vec3 p){
    vec2 d=p.xz-sunlight*p.y;
    return vec2(dot(d,axes.xy),dot(d,axes.zw));
  }
  vec4 tileBox(float k){
    float small=step(${closeSlots}.0,k);
    k-=small*${closeSlots}.0;
    float columns=${grid}.0*(1.+small);
    vec2 size=vec2(128.,96.)*(1.-.5*small)/vec2(${width}.0,${height}.0);
    vec2 uv=(vec2(mod(k,columns),floor(k/columns))+.5)*size;
    uv.y+=small*(${high}.0/${height}.0);
    return vec4(uv,size);
  }
`
const silhouette=/* glsl */`
  ${project}
  uniform vec3 anchor[${capacity}];
  attribute float cell;
  void main(){
    if(cell<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
    float k=cell-1.;
    vec3 p=position;
    #ifdef USE_INSTANCING
      p=(instanceMatrix*vec4(p,1.)).xyz;
    #endif
    vec2 local=clamp(projectPoint(p-anchor[int(k)]),vec2(-${edge}),vec2(${edge}));
    vec4 area=tileBox(k);
    gl_Position=vec4(2.*(area.xy+local*area.zw)-1.,0.,1.);
  }
`
const receive=/* glsl */`
  ${project}
  attribute vec3 centre;
  attribute vec2 place;
  varying vec2 offset;
  varying vec3 patchData;
  void main(){
    offset=projectPoint(position-centre);
    vec4 area=tileBox(place.x);
    patchData=vec3(area.xy+offset*area.zw,place.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
const shade=/* glsl */`
  uniform sampler2D mask;
  varying vec2 offset;
  varying vec3 patchData;
  void main(){
    if(max(abs(offset.x),abs(offset.y))>.49)discard;
    vec2 uv=patchData.xy;
    vec2 du=vec2(.68/${width}.0,0.);
    vec2 dv=vec2(0.,.68/${height}.0);
    float opacity=.4*texture2D(mask,uv).r+.15*(
      texture2D(mask,uv-du).r+texture2D(mask,uv+du).r+
      texture2D(mask,uv-dv).r+texture2D(mask,uv+dv).r);
    gl_FragColor=vec4(.085,.122,.175,.39*opacity*patchData.z);
  }
`

function changed(a:T.BufferAttribute,end:number){
  a.clearUpdateRanges()
  a.addUpdateRange(0,end)
  a.needsUpdate=true
}

export class VisitorShade {
  private readonly stage=new T.Scene()
  private readonly anchors=Array.from({length:capacity},()=>new T.Vector3())
  private readonly mask=new T.WebGLRenderTarget(width,height,{
    format:T.RedFormat,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter
  })
  private active=false
  private readonly bodyGeometry=new T.BufferGeometry()
  private readonly rims:T.InstancedMesh
  private readonly ids:T.BufferAttribute
  private readonly wheelIds:T.InstancedBufferAttribute
  private readonly faces=new T.BufferGeometry()
  private readonly positions=new T.BufferAttribute(new Float32Array(12*capacity*3),3)
  private readonly centres=new T.BufferAttribute(new Float32Array(12*capacity*3),3)
  private readonly places=new T.BufferAttribute(new Float32Array(12*capacity*2),2)
  readonly receiver:T.Mesh
  count=0
  private vertices=0
  private end=0
  private slot=shadowLayout
  private readonly projection={
    sunlight:{value:shadowLayout.light},axes:{value:shadowLayout.axes}
  }
  constructor(figures:T.Mesh,tyres:T.InstancedMesh,slot:SunLayout=shadowLayout){
    const material=new T.ShaderMaterial({
      vertexShader:silhouette,fragmentShader:'void main(){gl_FragColor=vec4(1.);}',
      uniforms:{anchor:{value:this.anchors},...this.projection},
      side:T.DoubleSide,depthWrite:false,depthTest:false,blending:T.NoBlending
    })
    this.stage.background=new T.Color(0)
    // The pose data belongs to the visible actors. Only the tile numbers
    // are new; never rebuild another body, wheel or set of joint matrices.
    const g=figures.geometry,position=g.getAttribute('position')
    this.ids=new T.BufferAttribute(new Uint8Array(position.count),1).setUsage(T.DynamicDrawUsage)
    this.bodyGeometry.setAttribute('position',position).setAttribute('cell',this.ids).setIndex(g.index)
    const body=new T.Mesh(this.bodyGeometry,material)
    const wheels=new T.BufferGeometry()
    this.wheelIds=new T.InstancedBufferAttribute(new Uint8Array(tyres.instanceMatrix.count),1).setUsage(T.DynamicDrawUsage)
    wheels.setAttribute('position',tyres.geometry.getAttribute('position')).setAttribute('cell',this.wheelIds)
    wheels.setIndex(tyres.geometry.index)
    this.rims=new T.InstancedMesh(wheels,material,tyres.instanceMatrix.count)
    this.rims.instanceMatrix=tyres.instanceMatrix
    this.rims.frustumCulled=body.frustumCulled=false
    this.stage.add(body,this.rims)
    const indices:number[]=[]
    for(let i=0;i<this.positions.count;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3)
    this.faces.setAttribute('position',this.positions.setUsage(T.DynamicDrawUsage))
    this.faces.setAttribute('centre',this.centres.setUsage(T.DynamicDrawUsage))
    this.faces.setAttribute('place',this.places.setUsage(T.DynamicDrawUsage)).setIndex(indices)
    this.receiver=new T.Mesh(this.faces,new T.ShaderMaterial({
      vertexShader:receive,fragmentShader:shade,
      uniforms:{mask:{value:this.mask.texture},...this.projection},
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
    }))
    this.receiver.frustumCulled=false
    this.receiver.name='日光下的车轮与行人投影'
    this.receiver.layers.set(1)
    this.reset(slot)
  }

  reset(slot:SunLayout=shadowLayout){
    this.slot=slot
    this.projection.sunlight.value=this.slot.light
    this.projection.axes.value=this.slot.axes
    this.ids.array.fill(0,0,this.end)
    this.wheelIds.array.fill(0,0,this.rims.count)
    this.vertices=this.count=this.rims.count=this.end=0
    this.receiver.visible=false
  }
  release(){
    this.reset()
    if(this.active)this.mask.dispose()
    this.active=false
  }
  add(x:number,y:number,z:number,surface:Surface,fade:number,
    first:number,end:number,from:number,to:number,w0:number,w1:number){
    if(this.count===capacity)return false
    const k=this.count++,a=this.anchors[k]
    const {light,anchor}=this.slot
    a.set(x-light.x*anchor,y,z-light.y*anchor)
    this.ids.array.fill(k+1,first,end)
    this.end=end
    const start=k?this.bodyGeometry.drawRange.start:from
    this.bodyGeometry.setDrawRange(start,to-start)
    if(w1>w0){
      this.wheelIds.array.fill(k+1,w0,w1)
      this.rims.count=w1
    }
    this.pavement(k,surface,x,y,fade)
    return true
  }

  private pavement(k:number,surface:Surface,x:number,y:number,fade:number){
    const a=this.anchors[k],[u,v]=bridgeFrame.local([a.x,a.z])
    const {coverU:span,coverV:depth}=this.slot
    const p=u-span*.5,q=u+span*.5
    const line=(across:number,level:number,side:number)=>{
      const i=this.vertices++
      this.positions.setXYZ(i,a.x+c*(across-u)+s*(side-v),level+.002,a.z-s*(across-u)+c*(side-v))
      this.centres.setXYZ(i,a.x,a.y,a.z)
      this.places.setXY(i,k,fade)
    }
    // A tile can cross both ends of the ramp, but never more than three
    // planes. The deck rectangles stop on the inside edges of the rails.
    const quad=(l:number,r:number,yl:number,yr:number,lo=v-depth*.5,hi=v+depth*.5)=>{
      if(r<=l||hi<=lo)return
      line(l,yl,lo);line(l,yl,hi);line(r,yr,hi);line(r,yr,lo)
    }
    if(surface!=='bridge'){
      // Both dorm courts are flush. Only the plazas need clearance for
      // raised strips between paving panels.
      const h=surface==='court'?y:Math.max(y,x< -530?.131:.092)
      quad(p,q,h,h)
      return
    }
    const grade=(t:number)=>.096+(t+381.4)*.035
    const l=Math.max(-381.4,p),r=Math.min(q,-379)
    quad(p,Math.min(q,-381.4),.107,.107)
    quad(l,r,grade(l),grade(r))
    quad(Math.max(p,-379),Math.min(0,q),.197,.197,
      Math.max(v-depth*.5,v<0?-13.8:3.2),Math.min(v+depth*.5,v<0?-3.2:13.8))
    quad(Math.max(0,p),q,.074,.074)
  }

  draw(renderer:T.WebGLRenderer,camera:T.Camera){
    if(!this.count)return
    changed(this.ids,this.end)
    this.rims.visible=this.rims.count>0
    if(this.rims.count)changed(this.wheelIds,this.rims.count)
    const saved=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(this.mask)
      renderer.render(this.stage,camera)
      this.active=true
    }finally{
      renderer.setRenderTarget(saved)
    }
    changed(this.positions,this.vertices*3)
    changed(this.centres,this.vertices*3)
    changed(this.places,this.vertices*2)
    this.faces.setDrawRange(0,this.vertices/4*6)
    this.receiver.visible=true
  }
}
