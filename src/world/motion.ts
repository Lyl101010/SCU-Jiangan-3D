import { deckIllumination,entranceLight,libraryFrame } from './twilight'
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
varying vec3 surfacePos;
uniform vec3 sunDirection;
#ifdef DISTANT_BUILDINGS
  attribute float kind;
  varying float surface;
#endif
void main(){
  vec4 p=vec4(position,1.);
  vec3 n=normal;
  tint=color.rgb;
  #ifdef DISTANT_BUILDINGS
    tint*=tint;
    surface=kind>3.5?-1.:kind;
  #endif
  #ifdef USE_INSTANCING
    p=instanceMatrix*p;
    n=normalize(mat3(instanceMatrix)*n);
  #endif
  #ifdef USE_INSTANCING_COLOR
    tint*=instanceColor;
  #endif
  vec4 world=modelMatrix*p;
  surfacePos=world.xyz;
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
varying vec3 surfacePos;
uniform float night,clouds,rain,twilight;
#ifdef DISTANT_BUILDINGS
  varying float surface;
#else
  uniform float surface;
#endif
uniform sampler2D ground;
void main(){
  float sun=max(gl_FrontFacing?facing:-facing,0.);
  vec3 rgb=tint*(vec3(.329,.366,.404)+sun*vec3(.856,.747,.569)*(1.-clouds*.70));
  rgb*=mix(vec3(1.),vec3(.10,.149,.25),night)*(1.-rain*.25);
  if(twilight>.5)rgb=tint*(vec3(.145,.159,.222)+sun*vec3(.437,.168,.058));
  if(surface<.5){
    vec3 sh=texture2D(ground,coord).rgb;
    float direct=(1.-sh.g)*(1.-night)*(1.-clouds*.69)*(1.-twilight);
    rgb*=(.26+.74*sh.r*sh.r)*(.99-.72*direct);
    rgb+=night*sh.b*(.143+tint)*vec3(1.49,.745,.274)*(surface<-.5?.114:1.);
  }
  if(surface>1.5){
    // Closely match the darker ground and blue sky bands on angled glazing.
    vec3 view=cameraPosition-surfacePos;
    float sky=smoothstep(-.055,.14,-view.y/max(1.,length(view)));
    vec2 windowUV=vec2((surfacePos.x-surfacePos.z*.83)*.53,(surfacePos.y-.4)*.236);
    float edge=smoothstep(.80,.98,fract(windowUV.y));
    vec3 reflectance=mix(vec3(.012,.026,.022),vec3(.084,.197,.361),sky);
    float vertical=smoothstep(.83,.99,fract(windowUV.x));
    float fading=1.-smoothstep(45.,230.,length(view));
    rgb=rgb*(.34-.11*edge-.09*vertical*fading)+mix(reflectance,vec3(.53,.32,.105)*step(2.5,surface),night);
  }
  // LANDMARK_SPILL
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
  distant(){
    return new T.ShaderMaterial({
      vertexShader:vertex,fragmentShader:fragment,vertexColors:true,side:T.DoubleSide,fog:true,
      defines:{DISTANT_BUILDINGS:1},
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...this.m.env,
        ground:{value:this.m.groundMap},sunDirection:{value:this.sun}}
    })
  }
  private material(original:T.MeshStandardMaterial){
    let item=this.materials.get(original)
    if(!item){
      const name=original.name
      const local=original.userData.physicalArea
      const spill=local==='deck'?deckIllumination:local==='entrance'?libraryFrame+entranceLight:''
      const shader=spill?spill+fragment.replace('// LANDMARK_SPILL',
        'if(night>.001)rgb+=night*(.063+tint)*'+(local==='deck'?'bridgeLights':'doorSpill')+'(surfacePos);'):fragment
      const surface=name.startsWith('floor-grass')?-1:name.startsWith('floor-')?0:name==='lit'?3:name.toLowerCase().endsWith('glass')?2:1
      item=new T.ShaderMaterial({
        vertexShader:vertex,fragmentShader:shader,vertexColors:true,side:original.side,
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

/** During a camera gesture CPU rasterizers need just one sample per pixel.
 * Keep the browser's multisampled canvas and the complete resting pass intact. */
export class MotionTarget {
  private buffer=new T.WebGLRenderTarget(1,1,{samples:0,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  private screen=new T.Scene()
  private eye=new T.OrthographicCamera(-1,1,1,-1,0,1)
  constructor(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    const quad=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:{source:{value:this.buffer.texture}},
      vertexShader:`
        varying vec2 tex;
        void main(){tex=position.xy*.5+.5;gl_Position=vec4(position,1.);}
      `,
      fragmentShader:`
        uniform sampler2D source;
        varying vec2 tex;
        void main(){
          vec2 dx=vec2(1.,0.)/vec2(textureSize(source,0));
          vec2 dy=vec2(0.,1.)/vec2(textureSize(source,0));
          vec3 p=texture2D(source,tex).rgb;
          vec3 a=texture2D(source,tex-dx).rgb;
          vec3 b=texture2D(source,tex+dx).rgb;
          vec3 c=texture2D(source,tex-dy).rgb;
          vec3 d=texture2D(source,tex+dy).rgb;
          vec3 avg=(a+b+c+d)*.25;
          // Subtle post-filter only at hard edges, not on lettering/UI.
          float delta=abs(dot(avg-p,vec3(.23,.69,.08)));
          gl_FragColor=vec4(mix(p,avg,.52*smoothstep(.015,.125,delta)),1.);
          #include <colorspace_fragment>
        }
      `,depthTest:false,depthWrite:false,toneMapped:false
    }))
    quad.frustumCulled=false
    this.screen.add(quad)
  }
  draw(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera){
    const {width,height}=renderer.domElement
    this.buffer.setSize(width,height)
    renderer.setRenderTarget(this.buffer)
    try{renderer.render(scene,camera)}finally{renderer.setRenderTarget(null)}
    renderer.render(this.screen,this.eye)
  }
}
