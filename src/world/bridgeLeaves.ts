import * as T from 'three'
import {bridgeFrame} from '../model/axial'
import {plots} from '../model/bridgeBeds'
import {bedShoots,type Shoot} from '../model/bedShoots'
import {medians,medianShoots} from '../model/median'
import {deckIllumination} from './twilight'
import type {Materials} from './materials'

const vertexShader=deckIllumination+/* glsl */`
#include <fog_pars_vertex>
uniform sampler2D shadeMap;
uniform float clock,night,rain,clouds,twilight,dawn,afternoon,golden;
attribute vec4 centre;
attribute vec4 pose;
attribute vec3 pigment;
varying vec2 uvLeaf;
varying vec3 tint;
varying float remain;
void main(){
  vec3 base=centre.xyz;
  vec2 axis=pose.xy;
  vec2 local=(uv-.5)*centre.w;
  vec3 p=base;
  p.xz+=axis*local.x+vec2(-axis.y,axis.x)*local.y*pose.z;
  p.y+=sqrt(max(.0,1.-pose.z*pose.z))*local.y;
  float sway=sin(dot(base.xz,vec2(.827,.352))+clock*1.63);
  p.xz+=vec2(1.,.23)*sway*uv.y*(.006+.022*rain);
  uvLeaf=(vec2(pose.w,1.)+.017+.966*uv)/vec2(4.,2.);
  float d=distance(base,cameraPosition)*clamp(1.41-centre.w*1.38,.485,1.);
  if(centre.w>.575)d*=.85;
  remain=(1.-smoothstep(78.,104.,d))*smoothstep(.22,.51,d);
  float sun=texture2D(shadeMap,base.xz/vec2(3072.,-2048.)+.5).g;
  // Baked shade includes the hedge itself. Retain light on its top.
  float diffuse=.355+.261*mix(sun,.78,max(afternoon,max(dawn,golden)))-.126*rain;
  tint=pigment*diffuse*mix(vec3(1.),vec3(.069,.136,.201),night);
  if(golden>.5)tint*=vec3(1.12,.925,.559);
  if(dawn>.5)tint*=vec3(.94,.737,.53);
  if(twilight>.5)tint*=vec3(.713,.43,.283);
  if(night>.001)tint+=pigment*bridgeLights(p)*night*.968;
  tint*=.582+uv.y*.878;
  vec4 mvPosition=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`
const fragmentShader=/* glsl */`
#include <fog_pars_fragment>
varying vec3 tint;
varying vec2 uvLeaf;
varying float remain;
uniform sampler2D atlas;
void main(){
  vec4 albedo=texture2D(atlas,uvLeaf);
  if(albedo.a*remain<.33)discard;
  gl_FragColor=vec4(tint*(.239+albedo.rgb*1.67),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

/** One instanced leaf layer per zone. The solid cores cast the shadow. */
function bridgeLeaves(atlas:T.Texture,m:Materials,zone:Zone){
  const xyz:number[]=[],pose:number[]=[],tints:number[]=[]
  const color=new T.Color(),bounds=new T.Box3(),point=new T.Vector3()
  const collect:Shoot=(x,y,z,w,az,slope,hue,strength,cell)=>{
    const p=bridgeFrame.p(x,y,z)
    xyz.push(...p,w)
    const angle=az-Math.atan(.25)
    pose.push(Math.cos(angle),Math.sin(angle),Math.sin(slope),cell)
    color.setHex(hue).multiplyScalar(strength)
    tints.push(color.r,color.g,color.b)
    bounds.expandByPoint(point.fromArray(p))
  }
  if(zone.sections.length){
    for(const index of zone.sections)medianShoots(index,collect)
  }else for(const bed of plots)bedShoots(bed,collect)
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
  g.setIndex([0,1,2,0,2,3])
  g.setAttribute('centre',new T.InstancedBufferAttribute(new Float32Array(xyz),4))
  g.setAttribute('pose',new T.InstancedBufferAttribute(new Float32Array(pose),4))
  g.setAttribute('pigment',new T.InstancedBufferAttribute(new Float32Array(tints),3))
  g.instanceCount=pose.length/4
  g.boundingBox=bounds.expandByScalar(.58)
  g.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
  const mat=new T.ShaderMaterial({uniforms:{
    ...T.UniformsUtils.clone(T.UniformsLib.fog),...m.env,
    shadeMap:{value:m.groundMap},atlas:{value:atlas}
  },vertexShader,fragmentShader,side:T.DoubleSide,fog:true})
  const mesh=new T.Mesh(g,mat)
  mesh.layers.set(1)
  mesh.name=zone.name
  return mesh
}

type Zone={name:string,sections:number[],range:number,limits:T.Box3,mesh?:ReturnType<typeof bridgeLeaves>}

function area(name:string,range:number,sections:number[]):Zone{
  const bounds=new T.Box3()
  const pt=new T.Vector3()
  if(!sections.length){
    for(const bed of plots)bounds.expandByPoint(pt.set(bed.a,.8,bed.b))
  }
  for(const i of sections){
    const {mid,span}=medians[i]
    for(const dx of [-span*.5,span*.5])for(const z of [-3,3]){
      bounds.expandByPoint(pt.set(mid+dx,2.,z))
    }
  }
  return {name,range,sections,limits:bounds.expandByScalar(4)}
}

/** Hysteresis lets a visitor orbit a zone without repeatedly
 * constructing its buffers near the outer switch distance. */
export class BridgeShrubs{
  private local=new T.Vector3()
  private zones=[
    area('知识广场 · 桥头花池',105,[]),
    area('长桥 · 岛上高篱',252,[2]),
    area('长桥 · 西段低篱',206,[0,1])
  ]
  constructor(private root:T.Group,private atlas:T.Texture,private mat:Materials){}
  update(eye:T.Vector3,enabled:boolean){
    const [u,v]=bridgeFrame.local([eye.x,eye.z])
    this.local.set(u,eye.y,v)
    for(const zone of this.zones){
      const distance=zone.limits.distanceToPoint(this.local)
      if(enabled&&distance<zone.range&&!zone.mesh){
        zone.mesh=bridgeLeaves(this.atlas,this.mat,zone)
        this.root.add(zone.mesh)
      }else if(zone.mesh&&distance>zone.range+40){
        zone.mesh.removeFromParent()
        zone.mesh.geometry.dispose()
        zone.mesh.material.dispose()
        zone.mesh=undefined
      }
      if(zone.mesh)zone.mesh.visible=enabled&&distance<zone.range
    }
  }
}
