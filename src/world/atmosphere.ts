import * as T from 'three'
import type { Weather, Quality } from '../core/types'
import type { Materials } from './materials'
import { seeded } from '../core/geometry'

import { daylight,twilightSky } from './twilight'
import { lighting } from './skyPresets'
import { summerSky } from './summerSky'
import { loadMap } from '../core/assets'

// The projected land ends far beyond campus. A ray below the real
// horizon must resolve to the same haze as that land, not the zenith.
const skyline=/* glsl */`
uniform vec3 horizonColor;
uniform float autumn,dawn,golden;
// The nominal radius of the sun subtends 0.00465 rad at 1 au. Measure
// chord length to keep the limb stable when the two unit vectors almost
// coincide. The veil is separate from the angular size of the disc.
vec3 solarLight(vec3 d,float hazeGain){
  vec3 delta=d-sun;
  float r2=dot(delta,delta);
  float band=max(.00005,.37*length(fwidth(d)));
  const float radius=.00465048;
  float disc=1.-smoothstep(radius-band,radius+band,sqrt(r2));
  float haze=(.593/(1.+r2*11000.)+.129/(1.+r2*652.))*(1.-smoothstep(.007,.023,r2));
  return vec3(3.4,2.63,1.85)*disc+vec3(1.,.725,.451)*(haze*hazeGain);
}
// Optically thick cloud spreads the sun across a broad patch. Keep
// the same two wind fields in both the walking and stationary views.
vec3 cloudLight(vec3 ray,float bank,float detail){
  float sunward=max(0.,dot(sun,ray));
  float halo=smoothstep(.724,1.,sunward);
  float layers=clamp(.56*(bank-.5)+.63*(detail-.5),-.21,.20);
  vec2 upper=(ray.xz+clock*vec2(.002,.0006))/(max(0.,ray.y)+.17);
  vec2 coord=mat2(.051,.028,-.021,.065)*upper+vec2(.013,.021)*detail;
  float wisps=texture2D(noises,coord).a-.5;
  vec3 base=vec3(.662,.717,.819)-.079*max(0.,ray.y);
  return base+vec3(.118,.109,.091)*halo+(layers*.664+.172*wisps)*vec3(.76,.71,.59);
}
// A pale, sunward veil close to the horizon. It fades towards the zenith.
// Both the full and the reduced motion program use the same radiance.
vec3 distantSky(vec3 radiance,vec3 d){
  float altitude=d.y;
  if(autumn>.5&&night<.01&&clouds<.1&&max(dawn,golden)<.5){
    float az=max(0.,dot(normalize(d.xz+vec2(.00001)),normalize(sun.xz)));
    float path=1.-smoothstep(.035,.51,altitude);
    float veil=path*(.32+.47*az*az);
    vec3 haze=vec3(.865,.819,.784)+vec3(.122,.063,.027)*az;
    radiance=mix(radiance,haze,veil)+max(radiance-1.,0.)*veil;
  }
  float gap=max(.002,abs(cameraPosition.y)/5800.);
  return mix(horizonColor,radiance,smoothstep(-gap,.004,altitude));
}`

// Use the original sun position and main cloud fields. Only the high-frequency
// wisps and stars are omitted in the reduced CPU path.
const nearSkyVS=`
uniform vec3 sun;
uniform float night,clouds,rain;
varying vec3 ray,sky;
void main(){
  ray=normalize(position);
  float h=max(0.,ray.y);
  float light=clamp(dot(ray,sun),0.,1.);
  vec3 day=mix(vec3(.687,.805,.879),vec3(.062,.225,.554),1.-exp(-h*4.9));
  day=mix(day,vec3(.012,.061,.287),h*.87);
  day+=vec3(1.,.73,.46)*(.135*pow(light,4.)+.55*pow(light,38.));
  vec3 gray=mix(vec3(.74,.775,.84),vec3(.27,.35,.44),sqrt(h))*(1.-rain*.35);
  vec3 dusk=mix(vec3(.081,.128,.226),vec3(.0045,.013,.046),1.-exp(-h*4.));
  sky=mix(mix(day,gray,clouds),dusk,night);
  vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=p.xyww;
}`
const nearSkyFS=`
uniform sampler2D noises;
uniform vec3 sun;
uniform float night, clouds, rain, clock, twilight;
${twilightSky}
${skyline}
varying vec3 ray,sky;
void main(){
  vec3 d=normalize(ray);
  float h=max(0.,d.y);
  vec2 uv=(d.xz+clock*vec2(.003,.001))/(h+.075);
  vec2 field=uv*vec2(.93,1.61)+clock*vec2(.0021,-.0019);
  float detail=texture2D(noises,field*.009).r*.52+texture2D(noises,field*.021).b*.29+
               texture2D(noises,field*.048).g*.14+texture2D(noises,field*.107).b*.05;
  vec2 cells=uv*vec2(.44,.65)+detail*.27;
  float n=texture2D(noises,cells*.009).r*.54+texture2D(noises,cells*.021).b*.30+
          texture2D(noises,cells*.048).g*.16;
  float cloud=smoothstep(.554-.25*clouds,.76-.22*clouds,n*.73+detail*.27);
  vec3 bank=mix(vec3(.903,.974,1.),vec3(.46,.56,.66)*(1.28-.42*rain),clouds);
  vec3 rgb=mix(sky,mix(bank,vec3(.04,.061,.104),night),cloud*smoothstep(.04,.21,h)*.79);
  if(clouds>.5&&rain<.5)rgb=mix(rgb,cloudLight(d,n*.73+detail*.27,detail),smoothstep(.02,.27,h));
  if(twilight>.5)rgb=eveningSky(d,sun,n,detail);
  if(golden>.5)rgb=westSky(d,sun,n*.73+detail*.27,detail);
  if(dawn>.5)rgb=earlySky(d,sun,n*.73+detail*.27,detail);
  gl_FragColor=vec4(distantSky(rgb,d),1.);
  #include <colorspace_fragment>
}`

const skyVS=`
varying vec3 ray;
void main(){
  ray=position;
  vec4 screen=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=screen.xyww;
}`
const skyFS=`
uniform sampler2D noises;
uniform float night, clouds, rain, clock, twilight;
uniform vec3 sun;
varying vec3 ray;
${twilightSky}
${skyline}
float field(vec2 p) {
  vec3 texA=texture2D(noises,p*.009).rgb;
  vec3 texB=texture2D(noises,p*.021).gbr;
  return texA.r*.49+texB.g*.27+texture2D(noises,p*.048).g*.135+texture2D(noises,p*.107).b*.07+texture2D(noises,p*.211).a*.035;
}
void main(){
  vec3 d=normalize(ray);
  float h=clamp(d.y,0.,1.);
  float light=clamp(dot(d,sun),0.,1.);
  vec3 day=mix(vec3(.687,.805,.879),vec3(.062,.225,.554),1.-exp(-h*4.9));
  day=mix(day,vec3(.012,.061,.287),h*.87);
  day+=vec3(1.,.73,.46)*(.135*pow(light,4.)+.55*pow(light,38.));
  vec3 gray=mix(vec3(.74,.775,.84),vec3(.27,.35,.44),sqrt(h))*(1.-rain*.35);
  vec3 sky=mix(day,gray,clouds);
  vec2 p=(d.xz+vec2(.003*clock,.001*clock))/(h+.075);
  vec2 wind=vec2(.0021,-.0019)*clock;
  float detail=field(p*vec2(.93,1.61)+wind);
  float n=field(p*vec2(.44,.65)+detail*.27)*.73+detail*.27;
  float wisps=texture2D(noises,p*vec2(.012,.064)+detail*.004).g;
  float veil=smoothstep(.51,.78,detail*.77+wisps*.23)*smoothstep(.08,.41,h);
  sky=mix(sky,vec3(.69,.762,.87),.26*veil*(1.-clouds));
  float cover=smoothstep(.543-clouds*.25,.732-clouds*.22,n);
  float sh=smoothstep(.39,.78,n+h*.12+light*.1);
  vec3 bank=mix(vec3(.696,.77,.845),vec3(1.16,1.13,1.06),sh);
  bank=mix(bank,vec3(.45,.53,.62)*(1.25-.38*rain),clouds);
  sky=mix(sky,bank,cover*smoothstep(.045,.25,h)*.79);
  sky+=solarLight(d,0.327)*(1.-clouds)*(1.-cover*.79);
  vec3 dusk=mix(vec3(.081,.128,.226),vec3(.0045,.013,.046),1.-exp(-h*4.));
  dusk+=cover*.029*smoothstep(.0,.18,h);
  float alignment=dot(d,normalize(vec3(-.61,.5,-.71)));
  float moon=smoothstep(.999944,.999976,alignment)+.058*pow(max(0.,alignment),1834.);
  float rnd=fract(sin(dot(floor(d.xz/max(h,.085)*512.),vec2(39.78,88.81)))*4235.5);
  dusk+=vec3(.75,.89,.98)*(moon+step(.9996,rnd)*smoothstep(.08,.6,h)*.5);
  if(clouds>.5&&rain<.5)sky=mix(sky,cloudLight(d,n,detail),smoothstep(.02,.27,h));
  vec3 lightSky=twilight>.5?eveningSky(d,sun,n,detail):mix(sky,dusk,night);
  if(golden>.5)lightSky=westSky(d,sun,n,detail);
  if(dawn>.5)lightSky=earlySky(d,sun,n,detail);
  gl_FragColor=vec4(distantSky(lightSky,d),1.);
  #include <colorspace_fragment>
}`

// The same warm-season sky is used while moving, stationary and reflected.
// Other seasons and weather retain their original light and haze.
const summerFS=`
uniform sampler2D noises;
uniform float night,clouds,clock;
uniform vec3 sun;
varying vec3 ray;
${skyline}
${summerSky}
void main(){
  vec3 d=normalize(ray);
  gl_FragColor=vec4(distantSky(summerSky(d),d),1.);
  #include <colorspace_fragment>
}`

/** Weather changes illumination and surfaces together; rain follows the viewer. */
export class Atmosphere {
  readonly sun=new T.DirectionalLight(0xffefd3,2.65)
  readonly hemi=new T.HemisphereLight(0xe3f1ff,0x98948b,1.86)
  readonly fog=new T.Fog(0xd6e6ed,300,2050)
  private readonly rain:T.LineSegments
  private readonly sky:T.Mesh
  private skyMain:T.Material
  private skyMotion:T.Material
  private skyDay:T.ShaderMaterial
  private field:'idle'|'loading'|'ready'|'fallback'='idle'
  private weather:Weather='sunny'
  private dirty=true
  private last=new T.Vector3(1e5,1e5,1e5)
  private range=0
  constructor(private scene:T.Scene,private m:Materials,private renderer:T.WebGLRenderer) {
    this.sky=new T.Mesh(new T.SphereGeometry(4000,32,16),new T.ShaderMaterial({
      uniforms:{noises:{value:m.noise},horizonColor:{value:this.fog.color},...m.env},vertexShader:skyVS,fragmentShader:skyFS,
      side:T.BackSide,depthWrite:false,fog:false
    }))
    const sky=this.skyMain=this.sky.material as T.ShaderMaterial
    this.skyMotion=new T.ShaderMaterial({uniforms:sky.uniforms,vertexShader:nearSkyVS,
      fragmentShader:nearSkyFS,side:T.BackSide,depthWrite:false,fog:false})
    this.skyDay=new T.ShaderMaterial({
      uniforms:{...sky.uniforms,summerField:{value:m.noise},cumulus:{value:0}},
      vertexShader:skyVS,fragmentShader:summerFS,side:T.BackSide,depthWrite:false,fog:false})
    this.sky.frustumCulled=false
    this.sky.renderOrder=1001
    this.sun.position.copy(daylight).multiplyScalar(920)
    this.sun.shadow.bias=-.00028
    this.sun.shadow.normalBias=.11
    this.sun.shadow.radius=2
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFSoftShadowMap
    renderer.shadowMap.autoUpdate=false
    scene.fog=this.fog
    scene.add(this.sun,this.sun.target,this.hemi,this.sky)
    const rng=seeded(1856),points=[]
    for(let i=0;i<1700;i++){
      const x=(rng()-.5)*104,z=(rng()-.5)*104,y=rng()*49,l=.41+rng()*1.3
      points.push(x,y,z,x+l*.19,y-l,z+l*.067)
    }
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(points,3))
    this.rain=new T.LineSegments(geom,new T.ShaderMaterial({
      uniforms:{clock:m.env.clock},transparent:true,depthWrite:false,
      vertexShader:`
        uniform float clock;
        varying float alpha;
        void main(){
          float y=mod(position.y-clock*18.,49.);
          vec3 p=vec3(position.x+mod(clock*3.4,15.)-7.5,y-19.,position.z+mod(clock,8.)-4.);
          alpha=.41*smoothstep(0.,4.,y)*(1.-smoothstep(39.,49.,y))*(1.-smoothstep(14.,60.,length(p)));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying float alpha;
        void main(){
          gl_FragColor=vec4(.84,.91,1.,alpha);
          #include <colorspace_fragment>
        }`
    }))
    this.rain.frustumCulled=false
    // Streaks are local to the observer and do not appear a second time in reflections.
    this.rain.layers.set(1)
    scene.add(this.rain)
    this.set('sunny')
  }
  get clearSummer(){return (this.weather==='sunny'||this.weather==='afternoon')&&this.m.env.autumn.value<.5}
  get fieldState(){return this.field}
  /** The first view draws the blue gradient and high wisps. Add the lower
   * cloud deck after submission. A failure leaves a complete clear sky. */
  async addClouds(){
    if(!this.clearSummer||this.field!=='idle')return
    this.field='loading'
    try{
      const map=await loadMap('cumulus.webp')
      map.flipY=false
      map.anisotropy=1
      this.skyDay.uniforms.summerField.value=map
      this.skyDay.uniforms.cumulus.value=1
      this.field='ready'
    }catch{
      this.field='fallback'
    }
  }
  set(weather:Weather){
    const e=this.m.env,wet=weather==='rain'
    const preset=lighting(weather,e.autumn.value>.5)
    this.weather=weather
    e.dawn.value=+(weather==='dawn')
    e.afternoon.value=+(weather==='afternoon')
    e.golden.value=+(weather==='golden')
    e.twilight.value=+(weather==='dusk')
    e.sun.value.copy(preset.direction)
    this.sun.position.copy(this.sun.target.position).addScaledVector(e.sun.value,920)
    e.night.value=preset.night
    e.rain.value=+wet
    e.clouds.value=preset.clouds
    this.hemi.color.setHex(preset.sky)
    this.hemi.groundColor.setHex(preset.ground)
    this.hemi.intensity=preset.ambient
    this.sun.intensity=preset.direct
    this.sun.color.setHex(preset.sun)
    // Horizontal ground receives the entire upper hemisphere. Keep the
    // software motion pass on the same sky and directional light values.
    e.groundSky.value.copy(this.hemi.color).multiplyScalar(preset.ambient)
    e.groundBeam.value.copy(this.sun.color).multiplyScalar(preset.direct)
    // Vertical cladding sees one half of each hemisphere.
    e.wallSky.value.copy(this.hemi.color).lerp(this.hemi.groundColor,.5).multiplyScalar(preset.ambient)
    this.fog.color.setHex(preset.fog)
    this.scene.background=this.fog.color
    this.rain.visible=wet
    this.renderer.toneMappingExposure=preset.exposure
    this.dirty=true
  }
  changed(){this.dirty=true}
  // Keep the narrow sun and the clouds crossing it on the same rays
  // during motion. Vertex interpolation flattens the forward peak.
  private skyFor(fast:boolean){
    if(this.clearSummer)return this.skyDay
    if(this.weather==='sunny'||this.weather==='afternoon')return this.skyMain
    return fast?this.skyMotion:this.skyMain
  }
  motionSky(){
    return new T.Mesh(this.sky.geometry,this.skyFor(true))
  }
  shadowView(dist:number,level:Quality){
    return level!=='low'&&dist<960&&this.weather!=='rain'
  }
  tick(camera:T.PerspectiveCamera,focus:T.Vector3,dist:number,level:Quality,fast=false) {
    const rain=this.weather==='rain',y=camera.position.y
    // In the west-facing view, air over the lake softens the opposite
    // tree line well before the distant buildings. As the camera rises,
    // bring the normal aerial range back to keep the whole campus legible.
    const high=T.MathUtils.smoothstep(y,32,440)
    const veil=this.weather==='golden'?1-high:0
    const near=rain?51+Math.max(0,y*.81):Math.max(y*.85,132)+Math.max(0,y-140)*.43
    this.fog.near=T.MathUtils.lerp(near,18,veil)
    this.fog.far=(rain?910:this.weather==='night'?1550:1720)-veil*800+y*1.54
    this.rain.position.copy(camera.position)
    this.rain.scale.setScalar(Math.max(1,y/51))
    this.sky.material=this.skyFor(fast)
    if(fast)return
    const enable=this.shadowView(dist,level)
    const range=dist>435?610:dist>170?325:dist>63?150:80
    const res=level==='high'?2048:1024
    if(this.sun.shadow.mapSize.width!==res){
      this.sun.shadow.mapSize.setScalar(res)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map=null
      this.dirty=true
    }
    const wasEnabled=this.sun.castShadow
    this.sun.castShadow=enable
    if(enable&&(!wasEnabled||this.range!==range||this.dirty||this.last.distanceTo(focus)>range*.26)) {
      this.range=range
      this.last.copy(focus)
      const step=range*2/res
      const target=this.sun.target.position
      target.set(Math.round(focus.x/step)*step,0,Math.round(focus.z/step)*step)
      this.sun.position.copy(target).addScaledVector(this.m.env.sun.value,920)
      this.sun.target.updateMatrixWorld()
      const cam=this.sun.shadow.camera
      Object.assign(cam,{left:-range,right:range,top:range,bottom:-range,near:5,far:1900})
      this.sun.shadow.normalBias=Math.max(.043,range/res*1.42)
      cam.updateProjectionMatrix()
      this.renderer.shadowMap.needsUpdate=true
      this.dirty=false
    }
  }
}
