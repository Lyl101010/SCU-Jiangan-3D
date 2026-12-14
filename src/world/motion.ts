import * as T from 'three'
import type { Materials } from './materials'

/** An in-motion path for software rasterizers. It uses the same camera,
 * geometry, vertex colours, foliage and map coordinates as the regular path.
 * Compute the light direction once per vertex. Keep the precomputed shade
 * and light pools even when a full shadow pass would be too expensive. */
const vertex=/* glsl */`
#include <fog_pars_vertex>
varying vec3 tint;
varying vec2 coord;
varying float facing;
uniform vec3 sunDirection;
void main(){
  vec4 p=vec4(position,1.);
  vec3 n=normal;
  tint=color.rgb;
  #ifdef USE_INSTANCING
    p=instanceMatrix*p;
    n=normalize(mat3(instanceMatrix)*n);
  #endif
  #ifdef USE_INSTANCING_COLOR
    tint*=instanceColor;
  #endif
  vec4 world=modelMatrix*p;
  facing=dot(normalize(mat3(modelMatrix)*n),sunDirection);
  coord=world.xz/vec2(3072.,-2048.)+.5;
  vec4 mvPosition=viewMatrix*world;
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`
const fragment=/* glsl */`
#include <fog_pars_fragment>
varying vec3 tint;
varying vec2 coord;
varying float facing;
uniform float night,clouds,rain,surface;
uniform sampler2D ground;
void main(){
  float sun=max(gl_FrontFacing?facing:-facing,0.);
  vec3 rgb=tint*(vec3(.329,.366,.404)+sun*vec3(.856,.747,.569)*(1.-clouds*.70));
  rgb*=mix(vec3(1.),vec3(.10,.149,.25),night)*(1.-rain*.25);
  if(surface<.5){
    vec3 sh=texture2D(ground,coord).rgb;
    float direct=(1.-sh.g)*(1.-night)*(1.-clouds*.69);
    rgb*=(.26+.74*sh.r*sh.r)*(.99-.72*direct);
    rgb+=night*sh.b*vec3(1.,.55,.2);
  }
  if(surface>1.5){
    rgb+=mix(vec3(.039,.075,.113),vec3(.53,.32,.105)*step(2.5,surface),night);
  }
  // A light-weight fit of the same filmic response used while at rest.
  rgb*=.62;
  rgb=clamp((rgb*(2.51*rgb+.03))/(rgb*(2.43*rgb+.59)+.14),0.,1.);
  gl_FragColor=vec4(rgb,1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

export class Motion {
  private readonly regular=new WeakMap<T.Mesh,T.Material>()
  private readonly materials=new Map<T.MeshStandardMaterial,T.ShaderMaterial>()
  constructor(private m:Materials,private sun:T.Vector3){}
  private material(original:T.MeshStandardMaterial){
    let item=this.materials.get(original)
    if(!item){
      const name=original.name
      const surface=name.startsWith('floor-')?0:name==='lit'?3:name.toLowerCase().endsWith('glass')?2:1
      item=new T.ShaderMaterial({
        vertexShader:vertex,fragmentShader:fragment,vertexColors:true,side:original.side,
        fog:true,polygonOffset:original.polygonOffset,polygonOffsetUnits:original.polygonOffsetUnits,
        polygonOffsetFactor:original.polygonOffsetFactor,
        uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...this.m.env,ground:{value:this.m.groundMap},
          surface:{value:surface},sunDirection:{value:this.sun}}
      })
      this.materials.set(original,item)
    }
    return item
  }
  set(root:T.Object3D,active:boolean){
    root.traverse(el=>{
      if(el.userData.stationary)el.visible=!active
      if(!(el instanceof T.Mesh))return
      if(active&&el.material instanceof T.MeshStandardMaterial){
        this.regular.set(el,el.material)
        el.material=this.material(el.material)
      }else if(!active&&this.regular.has(el)){
        el.material=this.regular.get(el)!
        this.regular.delete(el)
      }
    })
  }
}
