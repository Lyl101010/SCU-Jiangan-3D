import * as T from 'three'
import { seeded } from '../core/geometry'
import type { Campus, Quality, Vec } from '../core/types'
import { frame } from '../model/api'
import type { Conditions } from './materials'
import { poolLevel } from '../core/elevation'

// The optional layer is enabled by the ornamental-pool mirror only. Layer
// 2 is also visible in the wet pavement pass and the moving main view.
const reflectedSpray=4
export function selectSpray(camera:T.Camera,level:number,preview=false){
  if(!preview&&level===poolLevel)camera.layers.enable(reflectedSpray)
  else camera.layers.disable(reflectedSpray)
}

/** The four corners of the mapped basin set the frame. The nozzles and
 * discharge rates are an artistic interpretation, not a surveyed fixture. */
function sprinklers(data:Campus) {
  const ring=data.areas.find(a=>a.id==='w604463312')!.plan[0]
  const [[a,b],[x,z]]=ring
  const centre=ring.reduce(([u,v],[x,z])=>[u+x/ring.length,v+z/ring.length],[0,0])
  const {p}=frame(centre,Math.atan2(b-z,x-a))
  const sources:{base:Vec,end:Vec,rise:number,radius:number}[]=[]
  function ringOfJets(count:number,offset:number,radius:number,reach:number,rise:number,width:number,phase=0) {
    for(let i=0;i<count;i++){
      const q=i*2*Math.PI/count+phase,dx=Math.cos(q),dz=Math.sin(q)
      sources.push({base:p(dx*radius,poolLevel+.025,offset+dz*radius),
        end:p(dx*reach,poolLevel+.025,offset+dz*reach),rise,radius:width})
    }
  }
  ringOfJets(5,0,.08,.86,5.32,.148)
  ringOfJets(12,0,1.65,5.7,2.97,.064)
  ringOfJets(12,0,6.32,4.65,1.57,.048,Math.PI/12)
  for(const z of [-12.4,12.4]){
    ringOfJets(1,z,0,.07,3.11,.164)
    ringOfJets(8,z,.84,3.44,1.62,.068,Math.PI/8)
  }
  return sources
}

const dropletVertex=`
attribute vec4 jet;
attribute vec4 jitter;
uniform float clock, heightPx, jetScale, mirrorPx;
varying float opacity, light;
varying vec3 streak;
void main(){
  float h=jet.z;
  // The mirror is a cached exposure. Keep an even phase distribution
  // instead of freezing a particular time whenever the user stops moving.
  float t=mirrorPx>0.?0.:clock;
  float timeOfFlight=sqrt(8.*h/9.81);
  float phase=fract(jitter.w+t/timeOfFlight);
  vec3 world=position;
  // Ballistic path. Separate the droplets as they break up on descent.
  world.xz+=jet.xy*phase+jitter.xy*(.062+phase*phase*2.53);
  world.y+=4.*h*phase*(1.-phase);
  float wind=1.7*t+world.z;
  world.x+=.058*sin(wind)*phase*phase;
  vec4 mv=viewMatrix*vec4(world,1.);
  gl_Position=projectionMatrix*mv;
  // Differentiate the trajectory in seconds, then project its tangent
  // through the camera. Across the screen a drop traces a longer streak
  // than a drop flying straight at the lens, or one at its apex.
  vec2 drift=jet.xy+5.06*phase*jitter.xy;
  vec3 rate=vec3(drift.x,4.*h*(1.-2.*phase),drift.y)/timeOfFlight;
  rate.x+=.058*phase*(cos(wind)*(1.7+rate.z)*phase+2.*sin(wind)/timeOfFlight);
  vec3 velocity=mat3(viewMatrix)*rate;
  float z=max(1.,-mv.z);
  vec2 tangent=velocity.xy+velocity.z*mv.xy/z;
  float speed=length(tangent);
  float scale=(mirrorPx>0.?mirrorPx:heightPx)*projectionMatrix[1][1]/z;
  float px=scale*jet.w;
  float width=max(1.08,px*jetScale*(.222+.297*jitter.z));
  float travel=scale*speed*.0107;
  float lengthPx=min(width*4.2,width+travel);
  float limit=jetScale>1.?7.2:mirrorPx>0.?11.:19.;
  gl_PointSize=min(limit,lengthPx);
  vec2 along=speed<.001?vec2(0.,1.):tangent/speed;
  // Point coordinates are top-down, camera space is bottom-up.
  streak=vec3(along.x,-along.y,min(limit,lengthPx)/min(width,limit));
  opacity=min(1.,px*.94)*mix(.89,.53,phase);
  if(jetScale>1.)opacity=min(1.,1.37*opacity);
  if(mirrorPx>0.){
    // Lower coverage where a droplet occupies less than a pixel.
    opacity*=.69*smoothstep(.08,.83,px);
  }
  light=.7+jitter.z*.48;
}`
const dropFragment=`
uniform float night,clouds;
#ifndef TONE_MAPPING
  #include <tonemapping_pars_fragment>
#endif
varying float opacity,light;
varying vec3 streak;
void main(){
  vec2 xy=2.*gl_PointCoord-1.;
  vec2 q=vec2(dot(xy,streak.xy),dot(xy,vec2(-streak.y,streak.x))*streak.z);
  float alpha=1.-smoothstep(.025,1.,dot(q,q));
  vec3 tint=mix(vec3(.76,1.12,1.41)*(1.-clouds*.33),vec3(.22,.66,.92),night);
  gl_FragColor=vec4(light*tint,alpha*opacity);
  #ifdef TONE_MAPPING
    #include <tonemapping_fragment>
  #else
    gl_FragColor.rgb=ACESFilmicToneMapping(gl_FragColor.rgb);
  #endif
  #include <colorspace_fragment>
}`
const foamVertex=`
varying vec2 loc;
varying float shift;
void main(){
  loc=position.xy;
  vec4 world=instanceMatrix*vec4(position.x,0.,position.y,1.);
  shift=instanceMatrix[3].x*.13;
  gl_Position=projectionMatrix*viewMatrix*world;
}`
const foamFragment=`
uniform float clock, night;
varying vec2 loc;
varying float shift;
void main(){
  float r=length(loc);
  if(r>=1.)discard;
  float ring=.5+.5*cos((r+shift-clock*.238)*34.);
  float alpha=(.83*pow(1.-r,3.)+.29*pow(ring,5.))*(1.-smoothstep(.54,1.,r));
  gl_FragColor=vec4(mix(vec3(.72,.99,1.12),vec3(.09,.44,.64),night),alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export class Fountain {
  readonly root=new T.Group()
  private screen={value:1}
  private jetScale={value:1}
  private drops!:T.BufferGeometry
  private foam!:T.InstancedMesh
  private centre=new T.Vector3(23.26,0,397.61)
  constructor(private data:Campus,private env:Conditions) {
    this.root.name='明远广场 · 示意喷泉'
    this.root.visible=false
  }
  private build(){
    const sources=sprinklers(this.data)
    const random=seeded(604463312)
    const mirrorPx={value:0}
    const uniforms={...this.env,heightPx:this.screen,jetScale:this.jetScale,mirrorPx}
    const foam=new T.InstancedMesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      vertexShader:foamVertex,fragmentShader:foamFragment,uniforms,transparent:true,
      depthWrite:false,side:T.DoubleSide,forceSinglePass:true
    }),sources.length)
    const positions:number[]=[],jets:number[]=[],offsets:number[]=[]
    const matrix=new T.Matrix4()
    sources.forEach(({base,end,rise,radius},i)=>{
      const extent=.71+radius*4.21
      matrix.makeScale(extent,1,extent).setPosition(...end)
      foam.setMatrixAt(i,matrix)
      const count=rise>4?250:rise>2?160:116
      for(let j=0;j<count;j++){
        const size=.71+random()*.56
        const spread=radius*(.64+random()*2.9),angle=random()*2*Math.PI
        positions.push(...base)
        jets.push(end[0]-base[0],end[2]-base[2],rise*(.91+random()*.14),size*(radius*.88+.036))
        offsets.push(spread*Math.cos(angle),spread*Math.sin(angle),random(),(j+random())/count)
      }
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('jet',new T.Float32BufferAttribute(jets,4))
    g.setAttribute('jitter',new T.Float32BufferAttribute(offsets,4))
    // The particles of each jet are stored in phase order. An indexed
    // prefix samples the full flight of every jet, sharing its attributes
    // and clock with the full draw. Do not reorder the phase attributes.
    const order:number[]=[]
    for(let s=0;s<3;s++)for(let i=s;i<positions.length/3;i+=3)order.push(i)
    g.setIndex(order)
    this.drops=g
    g.boundingSphere=new T.Sphere(this.centre,22)
    const drops=new T.Points(g,new T.ShaderMaterial({uniforms,vertexShader:dropletVertex,
      fragmentShader:dropFragment,transparent:true,depthWrite:false}))
    this.foam=foam
    foam.renderOrder=2;drops.renderOrder=3
    for(const o of [foam,drops]){o.layers.set(1);this.root.add(o)}
    // Share geometry and material. Reset on each pass, including the
    // full-resolution target drawn after an off-screen reflection.
    drops.layers.enable(reflectedSpray)
    drops.onBeforeRender=(renderer,_scene,camera)=>{
      mirrorPx.value=camera.layers.isEnabled(reflectedSpray)?renderer.getRenderTarget()?.height??0:0
    }
  }
  tick(camera:T.Camera,height:number,level:Quality,fast:boolean,frustum:T.Frustum){
    const distance=this.centre.distanceTo(camera.position)
    const limit=level==='low'?140:level==='medium'?290:440
    this.root.visible=distance<(fast?Math.min(162,limit):limit)
      &&frustum.intersectsSphere(this.bounds)
    if(!this.root.visible)return
    if(!this.root.children.length)this.build()
    this.screen.value=height
    this.jetScale.value=fast?1.27:1
    const count=this.drops.attributes.position.count
    this.drops.setDrawRange(0,fast?Math.ceil(count/3):count)
    this.foam.visible=!fast
  }
  private bounds=new T.Sphere(this.centre,22)
}
