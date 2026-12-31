import * as T from 'three'
import {shoulderBeds} from '../model/terraceBeds'
import {shoreHeight,shoreSlopes} from '../model/shore'
import {canalSprays,wellSprays} from '../model/canalBeds'
import {avenue,causewayBlocks} from '../model/canalGardenPlan'
import {canalAxis} from '../model/canalPlan'
import {hillBeds} from '../model/hillBeds'
import {riverSprays} from '../model/riverBeds'
import {riverSite} from '../model/riverPlan'
import {vergeSprays} from '../model/terraceTree'
import {bankPlants,type BankPlant} from '../model/bankPlants'
import type {Campus} from '../core/types'
import type {Materials} from './materials'

const vertexShader=/* glsl */`
#include <fog_pars_vertex>
attribute vec4 rootSize;
attribute vec3 inclination;
attribute vec3 shade;
uniform float autumn;
uniform float clock,rain,clouds,night,twilight,dawn,afternoon,golden;
uniform sampler2D shadow;
uniform vec3 sun;
varying vec2 imageUv;
varying vec3 tint;
varying float coverage;

void main(){
  vec3 base=rootSize.xyz;
  float h=rootSize.w;
  float yaw=inclination.z+position.z*1.418;
  vec2 axis=vec2(cos(yaw),sin(yaw));
  float bank=dot(inclination.xy,axis);
  float bend=position.y;
  float leaf=1.-step(2.5,shade.x);
  float plume=step(2.5,shade.x)*(1.-step(4.,shade.x));
  // The horizontal baseline follows the actual inclined triangle.
  vec3 tangent=normalize(vec3(axis.x,bank,axis.y));
  float reed=step(1.5,shade.z)*(1.-step(2.5,shade.z));
  float twig=step(3.5,shade.z);
  float tuft=step(.5,shade.z)*(1.-step(1.5,shade.z));
  float side=position.x*h*(1.08+leaf*.21-.41*reed);
  vec3 p=base+side*tangent;
  p.y+=h*(bend-.086)-bend*.37*side*tangent.y;
  // Some stems lean away from the dark centre of each clump. The
  // two crossed planes share the same bend to avoid a detached tip.
  vec2 lean=vec2(cos(inclination.z*2.),sin(inclination.z*2.));
  p.xz+=lean*h*bend*(tuft*.325+reed*.094+twig*.17);
  float phase=dot(base.xz,vec2(.89,.323));
  float wave=sin(phase+clock*1.61)+.4*cos(phase*1.8+clock*2.41);
  p.xz+=vec2(1.,.37)*h*bend*wave*(.073+.076*rain)*(1.-leaf*.67);
  vec2 cell=vec2(mod(shade.x,4.),1.-floor(shade.x/4.));
  vec2 page=uv;
  // The two planes of a grass tuft can expose either face of its fan.
  // Keep the same orientation through wind, seasonal and camera changes.
  if(shade.x>5.5&&fract(dot(base.xz,vec2(.692,.451))+position.z*.33)>.5)page.x=1.-page.x;
  imageUv=(cell+page*.968+.016)/vec2(4.,2.);
  float metres=distance(base,cameraPosition);
  float distanceToEye=metres*min(1.,1.86/projectionMatrix[1][1]);
  // At the height of the bridge photo, a 60 cm clump is still several
  // pixels tall at 145 m. Preserve its silhouette as the atlas mips shrink.
  float reach=clamp(78.+h*222.,93.,189.);
  coverage=(1.-smoothstep(reach*.705,reach,distanceToEye))*smoothstep(.24,.84,metres);
  coverage*=1.+.235*smoothstep(20.,98.,distanceToEye);
  vec3 occlusion=texture2D(shadow,base.xz/vec2(3072.,-2048.)+.5).rgb;
  vec3 N=normalize(vec3(-inclination.x,1.,-inclination.y));
  float direct=max(0.,dot(N,sun))*.69+.31;
  float glow=direct*mix(occlusion.g,1.,max(afternoon,max(dawn,golden)))*(1.-clouds*.78);
  vec3 grass=mix(vec3(.17,.263,.049),vec3(.383,.429,.078),shade.y);
  grass=mix(grass,vec3(.128,.271,.048),leaf);
  grass=mix(grass,vec3(.538,.498,.175),plume);
  // Reeds and the strip at the waterline turn straw-coloured. Darker
  // clumps on both sides of the steps stay green in the autumn photo.
  if(shade.z>4.5){
    grass=mix(vec3(.029,.07,.013),vec3(.216,.308,.048),shade.y);
    if(shade.z>5.5)grass*=vec3(.62,.66,.79);
    grass=mix(grass,grass*vec3(1.36,.813,.91),autumn*.69);
    if(shade.z>6.5){
      // Short grass on the sunny knoll. Vary the tips and keep the roots
      // close to the colour of the grass field underneath.
      grass=mix(vec3(.124,.214,.065),vec3(.296,.429,.107),shade.y);
      grass*=mix(vec3(1.),vec3(1.42,.88,.65),autumn*.671);
    }
  }else if(shade.z>3.5){
    vec3 green=mix(vec3(.116,.226,.062),vec3(.33,.46,.107),shade.y);
    grass=mix(green,vec3(.636,.473,.119),autumn*shade.y*.67);
  }else if(shade.z>.5){
    vec3 straw=mix(vec3(.48,.286,.119),vec3(.823,.525,.229),shade.y);
    vec3 deep=mix(vec3(.054,.132,.061),vec3(.188,.291,.089),shade.y);
    grass=shade.z<1.5?deep*(.861+leaf*.49):mix(grass,straw*(.735+.265*reed),autumn);
  }else if(shade.x>2.5){
    grass=mix(grass,vec3(.547,.395,.18),autumn*.61);
  }
  tint=grass*(.317+.683*occlusion.r)*(.23+.79*bend)*(.56+.81*glow);
  if(golden>.5)tint*=vec3(.646,.653,.683)+vec3(.957,.537,.116)*glow;
  if(dawn>.5)tint*=vec3(.54,.612,.731)+vec3(.846,.217,.035)*glow;
  tint*=mix(vec3(1.),vec3(.076,.129,.214),night);
  tint*=mix(vec3(1.),vec3(.398,.239,.237),twilight);
  if(shade.z>4.5)tint+=night*occlusion.b*vec3(.63,.382,.106)*grass*(.19+.47*bend);
  vec4 mvPosition=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`
const fragmentShader=/* glsl */`
#include <fog_pars_fragment>
uniform sampler2D atlas;
varying vec2 imageUv;
varying vec3 tint;
varying float coverage;
void main(){
  vec4 texel=texture2D(atlas,imageUv);
  if(texel.a*coverage<.334)discard;
  gl_FragColor=vec4(tint*(.32+texel.rgb*1.638),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

function patch(name:string,spots:BankPlant[],material:T.ShaderMaterial){
  const g=new T.InstancedBufferGeometry()
  const pos:number[]=[],uv:number[]=[],indices:number[]=[]
  for(const k of [0,1]){
    const start=k*4
    for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]){
      pos.push(x-.5,y,k)
      uv.push(x,y)
    }
    indices.push(start,start+1,start+2,start,start+2,start+3)
  }
  g.setIndex(indices)
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  const n=g.instanceCount=spots.length
  const sizes=new Float32Array(4*n),axes=new Float32Array(3*n),color=new Float32Array(3*n)
  const box=new T.Box3(),p=new T.Vector3()
  for(let i=0;i<n;i++){
    const [x,y,z,h,spin,dx,dz,k,hue,palette=0]=spots[i]
    sizes.set([x,y,z,h],i*4)
    axes.set([dx,dz,spin],i*3)
    color.set([k,hue,palette],i*3)
    box.expandByPoint(p.set(x,y,z))
  }
  g.setAttribute('rootSize',new T.InstancedBufferAttribute(sizes,4))
  g.setAttribute('inclination',new T.InstancedBufferAttribute(axes,3))
  g.setAttribute('shade',new T.InstancedBufferAttribute(color,3))
  g.boundingBox=box.expandByScalar(3)
  g.boundingSphere=box.getBoundingSphere(new T.Sphere())
  const mesh=new T.Mesh(g,material)
  mesh.name=name
  return mesh
}

const defaultRadius=191
type Reach={name:string,samples:()=>BankPlant[],bounds:T.Box3,radius?:number,mesh?:ReturnType<typeof patch>}

/** The first tier contains only terrain colours. Request no additional
 * images, retain only nearby beds and release them beyond the outer range. */
export class BankLeaves {
  private reaches:Reach[]
  private material:T.ShaderMaterial
  readonly root=new T.Group()
  constructor(data:Campus,atlas:T.Texture,m:Materials){
    this.reaches=shoreSlopes(data).filter(strip=>!strip.profile.slot).map(strip=>{
      const bounds=new T.Box3(),p=new T.Vector3()
      for(const row of strip.sections)for(const pt of [row[0],row[6],row[10]])
        bounds.expandByPoint(p.fromArray(pt))
      return {bounds,name:'明远湖 · 岸草 '+strip.profile.seed,samples:()=>{
        const spots=bankPlants(strip)
        if(strip.profile.seed===1)spots.push(...vergeSprays,...shoulderBeds(shoreHeight))
        return spots
      }}
    })
    for(const bank of riverSite(data).banks){
      const bounds=new T.Box3(),p=new T.Vector3()
      for(const row of bank.walk.lane)for(const v of [row.points[0],row.points[8]])
        bounds.expandByPoint(p.fromArray(v))
      const name='江安河 · '+(bank.north?'北':'南')+'岸绿篱和护岸植物'
      this.reaches.push({bounds,name,samples:()=>riverSprays(data,bank)})
    }
    // The low sprays use the same fade formula as other banks. No blade
    // exceeds .302 m (.263 m in the tree wells), so every pixel has faded
    // before 146 m (137 m). Leave 4 m of guard in front of those distances.
    const bridge=new T.Box3()
    for(const x of [-17,17])for(const z of [-25,22])
      bridge.expandByPoint(new T.Vector3(...avenue.p(x,1,z)))
    this.reaches.push({
      name:'历史文化长廊 · 桥上绿篱',samples:canalSprays,bounds:bridge,radius:150
    })
    for(const block of causewayBlocks){
      const bounds=new T.Box3()
      // Include the west approach in the first group. Its tree wells
      // sit on a crosswalk wider than the long path at the water's edge.
      const west=block.from===0
      for(const x of [west?-42:block.from,block.to])for(const z of west?[-33,29]:[-23,23])
        bounds.expandByPoint(new T.Vector3(...canalAxis.p(x,0,z)))
      this.reaches.push({bounds,radius:141,name:'长廊 · 树池草 '+block.id,samples:()=>wellSprays(data,block)})
    }
    this.reaches.push({
      name:'不高山 · 草坪和林下植物',samples:hillBeds,
      bounds:new T.Box3(new T.Vector3(-634,-.1,-112),new T.Vector3(-602,2,-75))
    })
    this.material=new T.ShaderMaterial({fog:true,vertexShader,fragmentShader,side:T.DoubleSide,
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...m.env,shadow:{value:m.groundMap},atlas:{value:atlas}}})
    this.root.name='河湖自然岸 · 地被植物'
  }
  update(eye:T.Vector3,enabled:boolean,projectionY=1.86){
    const scale=Math.min(1,1.86/projectionY)
    this.root.visible=enabled
    for(const r of this.reaches){
      const d=scale*r.bounds.distanceToPoint(eye),showRadius=r.radius??defaultRadius
      if(enabled&&d<showRadius&&!r.mesh){
        r.mesh=patch(r.name,r.samples(),this.material)
        this.root.add(r.mesh)
      }else if(r.mesh&&d>showRadius+50){
        r.mesh.geometry.dispose()
        r.mesh.removeFromParent()
        r.mesh=undefined
      }
      if(r.mesh)r.mesh.visible=d<showRadius
    }
  }
}
