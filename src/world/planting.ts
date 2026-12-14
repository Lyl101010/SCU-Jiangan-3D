import * as T from 'three'
import type { Materials } from './materials'
import type { Point } from '../core/types'
import { seeded } from '../core/geometry'
import { Batch } from '../model/batch'
import { frame } from '../model/api'

export type Plant=[number,number,number,number]
export type Props={plants:Plant[],lamps:[number,number,number][],seats:[number,number,number][]}
export function hill(x:number,z:number) {
  const r=Math.hypot((x+733)/96,(z+180)/56)
  return r<1 ? 7.3*(Math.cos(r*Math.PI)+1)*.5 : 0
}
const plantVs=`
attribute vec4 stem;
attribute float elevation;
attribute vec3 pigment;
varying vec2 imageUv;
varying vec3 shade;
uniform float clock, night, rain, clouds;
#include <fog_pars_vertex>
void main(){
  float k=stem.w;
  float h=stem.z;
  vec3 base=vec3(stem.x,elevation,stem.y);
  vec3 fwd=normalize(cameraPosition-base);
  vec3 right=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]));
  vec3 roof=normalize(cross(fwd,right));
  float high=smoothstep(.21,1.,fwd.y);
  vec3 upper=normalize(mix(vec3(0.,1.,0.),roof,high));
  float w=h*(k==2.0?.419:k==3.0?1.15:k==4.0?.73:k>=6.?1.48:.93);
  float y=position.y;
  float swing=(.013+rain*.017)*h*y*y*sin(clock*1.58+stem.x*.82+stem.y);
  vec3 loc=base+vec3(0.,h*.5,0.)+right*(position.x*w+swing)+upper*((y-.5)*h);
  vec4 mvPosition=viewMatrix*vec4(loc,1.);
  gl_Position=projectionMatrix*mvPosition;
  imageUv=(vec2(mod(k,4.),1.-floor(k/4.))+vec2(uv.x,uv.y))*.25;
  imageUv.y*=2.;
  shade=pigment*mix(.53,1.04,y)*(1.-.44*clouds);
  shade=mix(shade,shade*vec3(.075,.126,.22),night);
  #include <fog_vertex>
}`
const plantFs=`
varying vec2 imageUv;
varying vec3 shade;
uniform sampler2D leafMap;
#include <fog_pars_fragment>
void main(){
 vec4 c=texture2D(leafMap,imageUv);
 if(c.a<.365) discard;
 gl_FragColor=vec4(c.rgb*shade,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
}`
export class Planting {
  private material:T.ShaderMaterial
  constructor(readonly mat:Materials,atlas:T.Texture){
    this.material=new T.ShaderMaterial({vertexShader:plantVs,fragmentShader:plantFs,
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...mat.env,leafMap:{value:atlas}},
      fog:true,side:T.DoubleSide})
  }
  /** A spatial bucket fits the ground elevations. Frustum culling happens by bucket. */
  make(plants:Plant[],salt=0) {
    const random=seeded(plants.length+salt)
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3))
    g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
    g.setIndex([0,1,2,0,2,3])
    const stems:number[]=[],pigments:number[]=[],heights:number[]=[]
    const bounds=new T.Box3()
    for(const [x,z,h,k] of plants){
      stems.push(x,z,h,k);heights.push(hill(x,z))
      const scale=.69+random()*.49
      pigments.push(scale*(.765+random()*.23),scale*.923,scale*(1.02+random()*.34))
      bounds.expandByPoint(new T.Vector3(x,0,z))
    }
    g.setAttribute('stem',new T.InstancedBufferAttribute(new Float32Array(stems),4))
    g.setAttribute('pigment',new T.InstancedBufferAttribute(new Float32Array(pigments),3))
    g.setAttribute('elevation',new T.InstancedBufferAttribute(new Float32Array(heights),1))
    g.instanceCount=plants.length
    g.boundingSphere=bounds.expandByScalar(23).getBoundingSphere(new T.Sphere())
    const mesh=new T.Mesh(g,this.material)
    mesh.name='林冠'
    return mesh
  }
  forest(plants:Plant[]){
    const group=new T.Group(),buckets=new Map<string,Plant[]>()
    for(const p of plants) {
      const key=Math.floor(p[0]/476)+'/'+Math.floor(p[1]/476)
      if(!buckets.has(key))buckets.set(key,[])
      buckets.get(key)!.push(p)
    }
    for(const bucket of buckets.values())group.add(this.make(bucket))
    return group
  }
  furniture(p:Props,plants:Plant[]) {
    const b=new Batch(this.mat)
    const rnd=seeded(plants.length+425)
    for(const [x,z,h,sp] of plants) {
      const base=hill(x,z)
      b.cylinder([x,base+h*.193,z],h*.015,h*.386,0x725543,'wood',h*.0085,6)
      // A branched skeleton stays in place as the foliage turns toward the eye.
      if(sp!==2)for(let i=0;i<3;i++) {
        const a=i*2.09+rnd()*.7
        b.beam([x,base+h*.28,z],[x+Math.cos(a)*h*.173,base+h*(.53+rnd()*.14),z+Math.sin(a)*h*.173],h*.014,h*.014,0x574632,'metal')
      }
    }
    for(const [x,z,yaw] of p.lamps) {
      const {p}=frame([x,z],yaw)
      b.cylinder([x,2.95,z],.086,5.9,0x41494d,'metal',.06,7)
      b.cylinder([x,.24,z],.188,.48,0x515b60,'metal',.15,7)
      b.beam(p(0,5.85,0),p(.68,6.1,0),.09,.082,0xd6d3bf)
      b.box(p(.84,6.12,0),[.72,.135,.32],0x747c77,yaw,'metal')
      b.box(p(.84,6.04,0),[.68,.06,.29],0xffefc3,yaw,'lit')
    }
    for (const [x,z,yaw] of p.seats){
      const {p}=frame([x,z],yaw)
      for(const u of [-.74,.74]) {
        b.box(p(u,.295,0),[.13,.47,.49],0x484945,yaw,'metal')
        b.box(p(u,.68,-.247),[.09,.63,.08],0x484945,yaw,'metal')
      }
      for(let i=0;i<4;i++)b.box(p(0,.54,-.19+i*.13),[1.84,.065,.113],0xa96d42,yaw,'wood')
      for(let i=0;i<2;i++)b.box(p(0,.778+i*.15,-.205),[1.84,.126,.061],0xb57d4e,yaw,'wood')
    }
    const group=b.build('路灯和长椅')
    if(p.plants.length)group.add(this.make(p.plants.map(([x,z,h,k])=>[x,z,h,6+(k%2)])))
    return group
  }
}
export const plantCell=([x,z]:Point|Plant)=>Math.floor(x/320)+'_'+Math.floor(z/320)
