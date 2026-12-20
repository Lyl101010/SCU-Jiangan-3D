import * as T from 'three'
import {bridgeFrame,bridgeYaw} from '../model/axialPlan'
import {daylight} from './twilight'

// One small monochrome image per nearby person. A person, their umbrella,
// bicycle and both wheels share a tile, so overlapping parts cast one shadow.
// Coordinates in bridge-local metres. The mask leaves at least a three
// texel border for filtering without touching the neighbouring tile.
export const shadowLayout={span:4,depth:3,edge:.46875} as const
const {span,depth,edge}=shadowLayout
const grid=4,capacity=grid*grid
const c=Math.cos(bridgeYaw),s=Math.sin(bridgeYaw)
const light=new T.Vector2(daylight.x/daylight.y,daylight.z/daylight.y)
const width=128*grid,height=96*grid

// Calculate the same sun-space coordinates for the caster and the pavement.
// The projection along the light ray is independent of the surface height.
const project=/* glsl */`
  uniform vec2 sunlight;
  vec2 projectPoint(vec3 p){
    vec2 d=p.xz-sunlight*p.y;
    return vec2(dot(d,vec2(${c},${-s}))/${span.toFixed(1)},dot(d,vec2(${s},${c}))/${depth.toFixed(1)});
  }
  vec2 tileCentre(float k){
    return (vec2(mod(k,${grid}.0),floor(k/${grid}.0))+.5)/${grid}.0;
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
    gl_Position=vec4(2.*(tileCentre(k)+local/${grid}.0)-1.,0.,1.);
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
    patchData=vec3(tileCentre(place.x),place.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
const shade=/* glsl */`
  uniform sampler2D mask;
  varying vec2 offset;
  varying vec3 patchData;
  void main(){
    if(max(abs(offset.x),abs(offset.y))>.49)discard;
    vec2 uv=patchData.xy+offset/${grid}.0;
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
  constructor(figures:T.Mesh,tyres:T.InstancedMesh){
    const material=new T.ShaderMaterial({
      vertexShader:silhouette,fragmentShader:'void main(){gl_FragColor=vec4(1.);}',
      uniforms:{anchor:{value:this.anchors},sunlight:{value:light}},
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
      uniforms:{mask:{value:this.mask.texture},sunlight:{value:light}},
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
    }))
    this.receiver.frustumCulled=false
    this.receiver.name='日光下的车轮与行人投影'
    this.receiver.layers.set(1)
    this.reset()
  }

  reset(){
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
  add(x:number,y:number,z:number,bridge:boolean,fade:number,
    first:number,end:number,from:number,to:number,w0:number,w1:number){
    if(this.count===capacity)return false
    const k=this.count++,a=this.anchors[k]
    a.set(x-light.x,y,z-light.y)
    this.ids.array.fill(k+1,first,end)
    this.end=end
    const start=k?this.bodyGeometry.drawRange.start:from
    this.bodyGeometry.setDrawRange(start,to-start)
    if(w1>w0){
      this.wheelIds.array.fill(k+1,w0,w1)
      this.rims.count=w1
    }
    this.pavement(k,bridge,x,y,fade)
    return true
  }

  private pavement(k:number,bridge:boolean,x:number,y:number,fade:number){
    const a=this.anchors[k],[u,v]=bridgeFrame.local([a.x,a.z])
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
    if(!bridge){
      // Allow for the raised strips between paving panels.
      const h=Math.max(y,x< -530?.131:.092)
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
