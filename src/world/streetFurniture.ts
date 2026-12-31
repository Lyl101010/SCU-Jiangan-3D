import * as T from 'three'
import {toneOnEveryTarget} from './targetTone'
import type {Quality} from '../core/types'
import {type Fixture,seats,lamps,avenueLamps,woodLamps,woodHead,roadBulb,benchRise,benchHalf,benchFront,lightBase} from '../model/streetFurniture'
import type {Conditions,Materials} from './materials'
import {isEastSeat,isEastPole} from '../model/eastFixtures'
import {courtBench,courtLamp} from './eastFixtures'
import {JingxingCycles} from './jingxingCycles'
import type {Streetlights} from './lights'

// Height inferred from the tops and feet. Flanges, diffuser and rain cap
// are approximations. The emitter and night halo share the same centre.
function parkLight(add:(g:T.BufferGeometry,colour:number,kind?:number)=>void){
  const ring=(bottom:number,top:number,lo:number,hi:number,col:number,finish=0)=>{
    const mesh=new T.CylinderGeometry(top,bottom,hi-lo,12)
    add(mesh.translate(0,(lo+hi)/2,0),col,finish)
  }
  ring(lightBase,.163,-.042,.145,0x737a78)
  ring(.16,.093,.145,.227,0xb2b6b2)
  ring(.09,.071,.227,.58,0xbfc5c1)
  ring(.079,.079,.54,.60,0x899795)
  ring(.072,.044,.6,woodHead-.224,0xe2e7e4)
  ring(.047,.078,woodHead-.224,woodHead-.155,0x9aa5a8)
  ring(.078,.157,woodHead-.155,woodHead-.089,0x586865)
  ring(.147,.175,woodHead-.089,woodHead+.089,0xfff8e8,2)
  ring(.213,.214,woodHead+.089,woodHead+.121,0x71817e)
  ring(.215,.061,woodHead+.121,woodHead+.19,0x9ca6a2)
}

// The same small indexed templates are used at all walking speeds. Their
// coordinate frame is the one used for the collision hulls in Ground.
type Style='regular'|'east'|'wood'
function template(lamp:boolean,style:Style){
  const xyz:number[]=[],normals:number[]=[],finish:number[]=[],idx:number[]=[]
  function add(g:T.BufferGeometry,hex:number,kind=0){
    const offset=xyz.length/3,c=new T.Color(hex)
    for(const k of g.index!.array)idx.push(offset+k)
    xyz.push(...g.attributes.position.array)
    normals.push(...g.attributes.normal.array)
    for(let i=0;i<g.attributes.position.count;i++)finish.push(c.r,c.g,c.b,kind)
    g.dispose()
  }
  const steel=0x414847
  const box=(w:number,h:number,d:number)=>new T.BoxGeometry(w,h,d)
  const post=(r:number,top:number,lo:number,hi:number,color:number)=>
    add(new T.CylinderGeometry(top,r,hi-lo,12).translate(0,(lo+hi)/2,0),color)
  if(style==='wood')parkLight(add)
  else if(style==='east')(lamp?courtLamp:courtBench)(add)
  else if(lamp){
    post(.086,.06,.38,5.92,steel)
    post(lightBase,.151,-.04,.46,0x545d5c)
    post(.154,.116,.46,.504,0x68726f)
    post(.112,.112,.504,.575,steel)
    post(.079,.079,5.76,5.9,0x888e89)
    add(box(.724,.081,.08).rotateZ(.349).translate(.34,5.97,0),0xb9b8ad)
    add(box(.732,.125,.32).translate(.84,6.129,0),0x747c77)
    add(box(.68,.066,.294).translate(.84,6.037,0),0xffefca,2)
  }else{
    for(const x of [-.74,.74]){
      add(box(.108,.373,.098).rotateX(-.18).translate(x,.296,.152),steel)
      add(box(.108,.373,.098).rotateX(.18).translate(x,.296,-.152),steel)
      add(box(.139,.164,.501).translate(x,.046,0),0x505655)
      add(box(.129,.067,.502).translate(x,.475,0),steel)
      add(box(.084,.567,.064).rotateX(-.115).translate(x,.714,-.228),steel)
    }
    add(box(1.47,.076,.081).translate(0,.456,0),0x444d4c)
    for(let i=0;i<4;i++){
      const z=benchFront-.057-(3-i)*.129
      add(box(2*benchHalf,.063,.114).translate(0,.536,z),[0x995e37,0xa46d43,0xb3774b,0xa5683c][i],1)
      for(const x of [-.74,.74])add(new T.CylinderGeometry(.012,.014,.005,6).translate(x,.569,z),0x999588)
    }
    for(let i=0;i<2;i++){
      const y=.759+i*.158,z=-.17-i*.0182
      add(box(2*benchHalf,.134,.061).rotateX(-.115).translate(0,y,z),i?0xbd814e:0xb47849,1)
      for(const x of [-.74,.74])add(new T.CylinderGeometry(.011,.014,.007,6).rotateX(1.456).translate(x,y,z+.033),0x96958a)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('finish',new T.Float32BufferAttribute(finish,4))
  geo.setIndex(idx)
  geo.computeBoundingSphere()
  return geo
}

const vs=/* glsl */`
#include <fog_pars_vertex>
attribute vec4 finish;
varying vec4 surface;
varying vec3 localP,worldP,worldN;
void main(){
  surface=finish;
  #ifdef USE_INSTANCING_COLOR
    if(finish.a<-.5)surface.rgb=instanceColor;
  #endif
  localP=position;
  worldP=(instanceMatrix*vec4(position,1.)).xyz;
  worldN=mat3(instanceMatrix)*normal;
  vec4 mvPosition=viewMatrix*vec4(worldP,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`
const fs=/* glsl */`
#include <fog_pars_fragment>
#ifndef TONE_MAPPING
  #include <tonemapping_pars_fragment>
#endif
varying vec4 surface;
varying vec3 localP,worldP,worldN;
uniform sampler2D groundMap;
uniform vec3 sun;
uniform float night,clouds,twilight,rain,dawn,afternoon,golden;
void main(){
  vec3 shade=texture2D(groundMap,worldP.xz/vec2(3072.,-2048.)+.5).rgb;
  vec3 n=normalize(worldN),viewDir=normalize(cameraPosition-worldP);
  float up=n.y*.5+.5;
  float lit=max(0.,dot(n,sun))*mix(shade.g,1.,max(max(afternoon,max(dawn,golden)),smoothstep(1.,4.8,worldP.y)));
  vec3 base=surface.rgb;
  bool wood=surface.a>.5&&surface.a<1.5;
  if(wood){
    // Sawn grain follows the boards, fading when a pixel spans several rings.
    bool wrap=surface.a>1.1;
    float lane=wrap?localP.x:localP.y+localP.z*.97;
    float lengthwise=wrap?localP.z+localP.y:localP.x;
    float stripe=lane*285.+1.35*sin(lengthwise*7.+lane*68.)+.51*sin(26.*lengthwise+lane*143.);
    float grain=.141*sin(stripe)+.087*sin(2.3*stripe);
    base*=.974+grain*(1.-smoothstep(.63,3.6,fwidth(stripe)));
  }
  if(surface.a>.3&&surface.a<.4){
    vec2 q=vec2(localP.x+localP.z*.817,localP.y+localP.z*.415)*352.;
    vec2 grid=floor(q);
    float grit=fract(52.982*fract(dot(grid,vec2(.06711,.00583))));
    base*=1.+(grit-.5)*.18*(1.-smoothstep(.67,2.6,length(fwidth(q))));
  }
  vec3 sky=mix(vec3(.235,.254,.295),vec3(.604,.72,.887),up);
  vec3 day=sky+lit*vec3(1.49,1.33,1.126);
  day=mix(day,sky*1.08,clouds);
  if(golden>.5)day=sky*vec3(.692,.72,.783)+vec3(1.82,1.107,.419)*lit;
  if(dawn>.5)day=sky*vec3(.55,.64,.75)+vec3(1.63,.709,.168)*lit;
  day=mix(day,sky*vec3(.29,.211,.274)+vec3(1.92,.624,.22)*lit,twilight);
  float pool=max(shade.b,smoothstep(4.76,6.1,worldP.y)*.67);
  vec3 dusk=vec3(.081,.123,.206)+vec3(2.26,1.45,.68)*pool*(.39+.72*up);
  float contact=mix(.59,1.,smoothstep(.025,.49,localP.y))*(.72+.28*shade.r);
  vec3 result=contact*base*mix(day,dusk,night)*(1.-rain*.17);
  float gloss=pow(max(0.,dot(n,normalize(sun+viewDir))),wood?32.:58.);
  result+=gloss*lit*(1.-night)*(1.-clouds)*(.36+.35*rain);
  result+=sky*rain*.22*pow(1.-clamp(dot(n,viewDir),0.,1.),3.);
  if(surface.a>1.5)result+=vec3(3.56,2.19,.87)*night;
  gl_FragColor=vec4(result,1.);
  ${toneOnEveryTarget}
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

function group(table:Fixture[],material:T.ShaderMaterial,lamp:boolean,style:Style='regular'){
  const mesh=new T.InstancedMesh(template(lamp,style),material,table.length)
  mesh.name=style==='wood'?'林缘白灯':style==='east'?(lamp?'东园弧臂灯':'东园嵌木矮凳'):lamp?'沿路灯杆':'靠背长椅'
  mesh.layers.set(1)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=0
  const entries=table.map(([x,z,yaw])=>{
    const matrix=new T.Matrix4().makeRotationY(yaw).setPosition(x,lamp?0:benchRise(x,z),z)
    const bounds=mesh.geometry.boundingSphere!.clone().applyMatrix4(matrix)
    const bulb=lamp?roadBulb([x,z,yaw]):undefined
    const mount=new T.Vector4(x,z,lamp?0:Math.cos(yaw),lamp?0:-Math.sin(yaw))
    return {matrix,bounds,bulb,mount,d2:0}
  })
  function select(eye:T.Vector3,frustum:T.Frustum,range:number,points?:T.Points,offset=0){
    let n=0
    const bulbs=points?.geometry.attributes.position
    for(const {matrix,bounds,bulb} of entries){
      if(bounds.center.distanceToSquared(eye)>range*range||!frustum.intersectsSphere(bounds))continue
      mesh.setMatrixAt(n,matrix)
      if(bulbs&&bulb)bulbs.setXYZ(n+offset,...bulb)
      n++
    }
    mesh.count=n
    mesh.visible=n!==0
    if(n){
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0,n*16)
      mesh.instanceMatrix.needsUpdate=true
    }
    if(points&&bulbs){
      points.geometry.setDrawRange(0,n+offset)
      points.visible=n+offset!==0
      if(n)bulbs.needsUpdate=true
    }
  }
  return {mesh,select,entries}
}

export class StreetFurniture{
  readonly root=new T.Group()
  private readonly chairs
  private readonly poles
  private readonly eastSeats
  private readonly parkLamps
  private readonly eastLamps
  private readonly glow
  private readonly cycles:JingxingCycles
  private readonly fixtures
  private readonly near:{d2:number,mount:T.Vector4}[]=[]
  private env:Conditions
  constructor(m:Materials,lights:Streetlights){
    const mat=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,fog:true,
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...m.env,groundMap:{value:m.groundMap}}})
    this.env=m.env
    this.chairs=group(seats.filter(s=>!isEastSeat(s)),mat,false)
    this.poles=group(avenueLamps.filter(s=>!isEastPole(s)),mat,true)
    this.eastSeats=group(seats.filter(isEastSeat),mat,false,'east')
    this.eastLamps=group(avenueLamps.filter(isEastPole),mat,true,'east')
    this.parkLamps=group(woodLamps,mat,true,'wood')
    this.fixtures=[...this.chairs.entries,...this.poles.entries,...this.eastSeats.entries,...this.eastLamps.entries,...this.parkLamps.entries]
    this.glow=lights.cluster(lamps.map(()=>[0,0,0]))
    this.glow.layers.set(1)
    this.glow.frustumCulled=false
    this.root.add(this.chairs.mesh,this.poles.mesh,this.glow,this.eastSeats.mesh,this.eastLamps.mesh,this.parkLamps.mesh)
    this.cycles=new JingxingCycles(this.root,mat)
  }
  tick(camera:T.PerspectiveCamera,frustum:T.Frustum,q:Quality,fast:boolean){
    const r=fast?48:q==='low'?91:q==='medium'?156:212
    this.cycles.tick(camera,frustum,q,fast)
    this.chairs.select(camera.position,frustum,r)
    this.eastSeats.select(camera.position,frustum,r)
    const lampRange=fast?104:r*1.64
    this.poles.select(camera.position,frustum,lampRange,this.glow)
    this.eastLamps.select(camera.position,frustum,lampRange,this.glow,this.poles.mesh.count)
    this.parkLamps.select(camera.position,frustum,lampRange,this.glow,this.poles.mesh.count+this.eastLamps.mesh.count)
    const {mounts,mountCount}=this.env
    this.near.length=0
    if(camera.position.y<19)for(const item of this.fixtures){
      const {x,y}=item.mount
      item.d2=(camera.position.x-x)**2+(camera.position.z-y)**2
      if(item.d2<20**2)this.near.push(item)
    }
    this.near.sort((a,b)=>a.d2-b.d2)
    mountCount.value=Math.min(this.near.length,mounts.value.length)
    for(let i=0;i<mountCount.value;i++)mounts.value[i].copy(this.near[i].mount)
  }
  // Chairs and poles use the same shader and instancing layout.
  get motionMesh(){return this.poles.mesh}
  get count(){
    return {seats:this.chairs.mesh.count+this.eastSeats.mesh.count,lamps:this.poles.mesh.count+this.eastLamps.mesh.count+this.parkLamps.mesh.count}
  }
}
