import * as T from 'three'
import type { Vec } from '../core/types'
import type { Conditions } from './materials'
import {libraryLights} from '../model/library'
import {whiteBulbs} from '../model/whitePlan'
import { bridgeLamps } from '../model/axial'

/** Only the soft light around the luminaire needs a transparent pass.
 * Its pool of light on the ground comes from the baked site texture. */
const vertex=`
uniform float heightPx;
varying float energy;
void main(){
  vec4 eye=modelViewMatrix*vec4(position,1.);
  float d=max(.5,length(eye.xyz));
  float radius=heightPx*projectionMatrix[1][1]/d;
  float large=min(94.,radius*1.29+3.);
  gl_PointSize=large;
  energy=smoothstep(.54,2.,radius)*(.82+.18*smoothstep(6.,52.,d));
  // Move just clear of the casing. Occlusion still uses the scene depth.
  eye.xyz*=1.-min(.4,.36/d);
  gl_Position=projectionMatrix*eye;
}`
const fragment=`
varying float energy;
void main(){
  vec2 delta=2.*gl_PointCoord-1.;
  float d2=dot(delta,delta);
  float halo=exp(-5.4*d2)*.223+exp(-29.*d2)*.284;
  float core=exp(-168.*d2)*.85;
  gl_FragColor=vec4(mix(vec3(1.,.54,.167),vec3(1.,.91,.56),core),energy*(halo+core));
  #include <colorspace_fragment>
}`

export class Streetlights {
  private mat:T.ShaderMaterial
  private height={value:1}
  readonly crossing:T.Points
  constructor(private env:Conditions,quay:Vec[]=[]){
    this.mat=new T.ShaderMaterial({uniforms:{heightPx:this.height},vertexShader:vertex,fragmentShader:fragment,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})
    this.crossing=this.cluster([...bridgeLamps(),...whiteBulbs(),...quay,...libraryLights()])
    this.crossing.layers.set(1)
  }
  cluster(lamps:Vec[]){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(lamps.flat(),3))
    const points=new T.Points(geometry,this.mat)
    points.name='灯罩周围的光'
    points.renderOrder=4
    return points
  }
  tick(height:number,fast:boolean){
    this.height.value=height
    this.mat.visible=this.env.night.value>.1&&!fast
  }
}
