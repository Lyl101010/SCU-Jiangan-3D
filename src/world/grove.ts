import * as T from 'three'
import {cornerAngle} from '../model/shuimingPlan'
import {toneOnEveryTarget} from './targetTone'
import { seeded } from '../core/geometry'
import { loadData, loadMap } from '../core/assets'
import type { Campus,Quality } from '../core/types'
import { hedgeDistance,terraceLeaves } from './terraceLeaves'
import {entryLeaves} from './entryLeaves'
import {gateFrame} from '../model/axialPlan'
import { youthLeaves } from './youthLeaves'
import { swimLeaves } from './swimLeaves'
import { QuaySprays } from './quayLeaves'
import {bridgeTree,walkRange} from '../model/bridgeBeds'
import {BridgeShrubs} from './bridgeLeaves'
import {BankLeaves} from './bankLeaves'
import { marsh } from './marsh'
import type { Materials } from './materials'
import { canopyLamps,type TreeLights } from './treeLight'
import { hedgeSpill } from './terraceLight'
import {laneTree,westTreeTest} from '../model/westLanePlan'
import {westCrown} from './westCrown'
import {eastCrown} from './eastCrown'
import {eastTree} from '../model/eastCourtPlan'
import {archCrown} from './archCrown'
import {thinCrown} from './thinCrown'
import {canalYaw} from '../model/canalPlan'
import {swimLime,swimTree} from './swimRow'
import {swimYaw} from '../model/swimPlan'
import {swimCrown} from './swimCrown'
import {archDistance,archLime,archTree} from '../model/archGardenPlan'
import {canalLime} from '../model/canalGardenPlan'
import {avenueTree,limeTone,walkRow} from '../model/qimingWalkPlan'
import {hillLime} from './hillLight'
import { foliageColour,woodLight } from './foliage'
import { broadWidth,broadYaw,lakeLimbs, lakeSprayHeight, lakeWidth, lakeYaw, limeHeight } from './libraryGrove'
import { crownScale, specimenSeed, westEntryRoot, westEntryStem, type Plant } from './planting'

type TreeShape=[number[],number[]]
const up=new T.Vector3(0,1,0),right=new T.Vector3(1,0,0)
const foliage=[0x63843a,0x52763c,0x406a45,0x88a44b,0x839c41,0x517745]
const limit=96
const nearRadius=(level:Quality)=>level==='low'?19:level==='medium'?35:56
// Enclose the whole area in which a high-detail tree could replace a
// distant card. The arch, residences and avenue masks do not intersect.
const nearArch=(x:number,z:number)=>x>378&&x<686&&z> -476&&z< -138
// The westernmost stem on the East Eight approach is at -16 m. Keep
// it inside the loading window for the full 104 m high-tier radius.
const nearEast=(x:number,z:number)=>x> -126&&x<375&&z> -688&&z< -366

/** Decode a compact branch graph in units of 1/10000 tree heights. The
 * taper and the lateral branches come from the very same tree as the
 * distant card. Thin leaders have only three sides inside the canopy. */
function barkGeometry(limbs:number[]){
  const xyz:number[]=[],uv:number[]=[],idx:number[]=[],norm:number[]=[]
  const a=new T.Vector3(),b=new T.Vector3(),axis=new T.Vector3()
  const normal=new T.Vector3(),n=new T.Vector3()
  for(let k=0;k<limbs.length;k+=8){
    a.fromArray(limbs,k).multiplyScalar(.0001)
    b.fromArray(limbs,k+3).multiplyScalar(.0001)
    const r=limbs[k+6]*.0001,t=limbs[k+7]*.0001
    axis.subVectors(b,a).normalize()
    const sides=r>.009?9:r>.006?6:r>.004?4:3
    const start=xyz.length/3
    normal.crossVectors(axis,Math.abs(axis.y)<.88?up:right).normalize()
    // The short overlap avoids cracks at branch joints.
    a.addScaledVector(axis,-r*.55);b.addScaledVector(axis,t*.45)
    for(let i=0;i<sides;i++){
      n.copy(normal).applyAxisAngle(axis,i*Math.PI*2/sides)
      xyz.push(a.x+n.x*r,a.y+n.y*r,a.z+n.z*r,b.x+n.x*t,b.y+n.y*t,b.z+n.z*t)
      uv.push(i/sides,0,i/sides,1)
      norm.push(n.x,n.y,n.z,n.x,n.y,n.z)
      const l=start+i*2,j=start+((i+1)%sides)*2
      idx.push(l,j,j+1,l,j+1,l+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  return g
}

function sprays(clusters:number[],species:number,raised=false,kind=raised?6:species){
  const xyz:number[]=[],uv:number[]=[],idx:number[]=[],rgb:number[]=[],faces:number[]=[]
  const direction=new T.Vector3()
  const centre=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),pos=new T.Vector3()
  const rnd=seeded(2578+species),color=new T.Color(kind===9?0x69804c:kind===8?0x4c5540:raised?0x6f9048:foliage[species])
  function fan(cell:number,spin:number,pitch:number,w:number,h:number,hang=0){
    const origin=xyz.length/3
    u.set(Math.cos(spin),0,Math.sin(spin))
    v.set(Math.sin(spin)*Math.sin(pitch),Math.cos(pitch),-Math.cos(spin)*Math.sin(pitch))
    direction.crossVectors(u,v)
    const nx=Math.round(direction.x*127),ny=Math.round(direction.y*127),nz=Math.round(direction.z*127)
    // Occlusion by higher shoots on this branch. The light direction on
    // the rotating instance is evaluated separately in the vertex shader.
    const radial=Math.sqrt(centre.x**2+centre.z**2)
    const exposed=Math.min(1,radial*2.9+.52*centre.y)
    const tint=(.61+.65*rnd())*(.36+.63*exposed)
    for(let j=0;j<4;j++){
      const a=Number(j===1||j===2),b=Number(j>=2)
      pos.copy(centre).addScaledVector(u,(a-.5)*w).addScaledVector(v,(b-.5-hang)*h)
      xyz.push(pos.x,raised?lakeSprayHeight(pos.y):pos.y,pos.z)
      uv.push((cell%4+.012+.976*a)/4,(1-Math.floor(cell/4)+.012+.976*b)/2)
      const lum=(.77+b*.42)*tint
      rgb.push(color.r*lum,color.g*lum,color.b*lum)
      faces.push(nx,ny,nz)
    }
    idx.push(origin,origin+1,origin+2,origin,origin+2,origin+3)
  }
  for(let k=0;k<clusters.length;k+=4){
    centre.fromArray(clusters,k).multiplyScalar(.0001)
    const size=clusters[k+3]*.0001,spin=rnd()*Math.PI*2
    const cell=species===2?3:Math.floor(rnd()*3)
    fan(cell,spin,rnd()*1.19-1.04,size*3.6,size*3.05)
    fan(cell,spin+1.4+rnd()*.5,rnd()*.81+.52,size*3.8,size*3.3)
    if(species===3){
      for(let j=0;j<4;j++){
        const span=Math.min(centre.y-.054,.247+.33*rnd())
        fan(4+j%2,spin+j*2.4,rnd()*.13-.06,.087+.093*rnd(),span,.45)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('normal',new T.Int8BufferAttribute(faces,3,true))
  g.setAttribute('treeKind',new T.BufferAttribute(new Uint8Array(xyz.length/3).fill(kind),1))
  g.setIndex(idx)
  return g
}

export function specimenParts([limbs,tips]:TreeShape,species:number,kind=species){
  return [barkGeometry(limbs),sprays(tips,species,false,kind)]
}
export function broadTreeParts([limbs,tips]:TreeShape){
  return [barkGeometry(limbs),sprays(tips,1,false,7)]
}
export function lakeTreeParts([limbs,tips]:TreeShape){
  return [barkGeometry(lakeLimbs(limbs)),sprays(tips,2,true)]
}

const vs=westTreeTest+walkRow+archLime+canalLime+hillLime+hedgeSpill+canopyLamps+`
${foliageColour}
${swimLime}
${woodLight}
#include <fog_pars_vertex>
varying vec2 vImage;
varying vec3 vLight;
varying vec3 coord;
#ifdef LEAF
 attribute float treeKind;
 varying float incidence;
#else
 varying float whiteFoot;
 varying vec2 trunkLight;
#endif
uniform float clock,night,rain,clouds,twilight,dawn,golden;
uniform vec3 sun;
void main(){
  vec3 origin=instanceMatrix[3].xyz;
  vec3 relative=mat3(instanceMatrix)*position;
  bool ginkgo=ginkgoRow(origin.xz);
  if(ginkgo){
    float y=position.y;
    vec2 shape=ginkgoShape(ginkgoSeed(origin.xz));
    float height=y<=.32?y*(shape.x/.32):shape.x+(y-.32)*((1.-shape.x)/.68);
    relative.y=length(instanceMatrix[1].xyz)*height;
    relative.xz*=mix(abs(shape.y),1.,smoothstep(.206,.32,y));
    relative.xz*=1.+.127*(1.-smoothstep(-.003,.051,y));
  }
  vec3 local=origin+relative;
  vec3 toSun=sun;
  #ifdef LEAF
    // A broad spray viewed edge-on at eye level looks like a long
    // needle. Leave its complementary fan visible. Correct the normal
    // for the different vertical and horizontal scales of a pruned tree.
    mat3 axes=mat3(instanceMatrix);
    vec3 facing=normalize(axes*(normal/vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]))));
    vec3 viewRay=cameraPosition-local;
    float d=length(viewRay);
    float panel=abs(dot(facing,viewRay))/max(d,.001);
    // Two rows in the atlas. Vary the cutoff from base to tip so
    // the card does not switch off along its whole length in one step.
    incidence=mix(panel+.56*(fract(2.*uv.y)-.33),1.,smoothstep(4.,8.,d));
    float swing=sin(clock*1.39+origin.x*1.71+origin.z+relative.y*.73);
    local.x+=(.052+.08*rain)*swing*position.y*position.y;
    local.z+=.025*sin(relative.x+relative.z+clock*2.3)*position.y;
    vec3 norm=normalize(relative-vec3(0.,length(instanceMatrix[1].xyz)*.59,0.));
    float direct=smoothstep(-.59,.87,dot(norm,toSun));
    float cap=clamp(position.y,0.,1.);
    vec3 fill=mix(vec3(.33,.44,.55),vec3(1.41,1.27,.97),direct);
    vec4 treeTint=treePalette(origin.xz,treeKind,length(instanceMatrix[1].xyz),
      sun.x>.5&&sun.y>.55&&clouds<.1&&night<.01);
    // Keep the autumn colour of species four on the right-hand row.
    if(treeKind==10.&&archAcross(origin.xz)>0.)treeTint=treePalette(origin.xz,4.,0.,false);
    if(treeKind==9.)treeTint=autumn>.5?vec4(1.14,.865,.425,.95):vec4(.501,.707,.327,.86);
    treeTint=poolTint(origin.xz,treeTint);
    float green=treeTint.a<0.?woodFill(color.g):color.g;
    vec3 leaf=mix(color,treeTint.rgb*green,abs(treeTint.a));
    // Skylight catches the tips. Keep deep overlapping branches in
    // shade, without recolouring the wood below the canopy.
    if(autumn<.5&&treeKind<2.){
      float strip=labRow(origin.xz);
      if(strip>0.){
        float exposed=smoothstep(.091,.249,color.g);
        // Thicker canopy at the road end of the western row.
        float sky=strip<1.5?mix(.54,1.04,smoothstep(-61.,-53.,origin.x)):1.0;
        leaf*=mix(.21,2.1,exposed)*(.51+.85*cap)*sky;
      }
    }
    if(treeKind==10.)leaf*=vec3(.816,.716,.64);
    if(treeKind==9.)leaf*=1.22;
    if(treeKind==8.)leaf*=mix(.72,1.28,direct)*(.72+cap*.37);
    if(treeKind==7.&&autumn<.5)
      leaf*=vec3(.58,.55,.42);
    else if((treeKind==1.||treeKind==7.)&&length(instanceMatrix[0].xyz)>1.1*length(instanceMatrix[1].xyz))
      leaf*=vec3(.30,.43,.56);
    if(treeKind==6.){
      // Skylight also reaches the open lower tiers.
      fill=mix(vec3(.62,.72,.82),vec3(1.61,1.34,1.11),direct);
      vLight=leaf*mix(fill,vec3(.807),clouds)*(.61+cap*cap*.84);
    }else if(ginkgo&&autumn>.5){
      fill=mix(vec3(.71,.97,.52),vec3(1.21,1.13,.92),direct);
      leaf.b+=.017*(1.-direct);
      vLight=leaf*mix(fill,vec3(.76),clouds)*(.44+cap*cap*.71);
    }else vLight=leaf*mix(fill,vec3(.744),clouds)*(.36+cap*cap*.92);
  #else
    vec3 norm=normalize(mat3(instanceMatrix)*normal);
    float direct=max(0.,dot(norm,toSun));
    vLight=vec3(.055,.044,.035)+direct*vec3(.123,.108,.085)*(1.-clouds*.67);
    float aspect=length(instanceMatrix[0].xyz)/length(instanceMatrix[1].xyz);
    bool bed=origin.y>.44&&westBed(origin.xz);
    trunkLight=vec2(ginkgo?.5+.5*dot(norm.xz,normalize(sun.xz)):bed?-2.:-1.,1.-max(night,clouds));
    whiteFoot=bed?.49:ginkgo||hillAvenue(origin.xz)||canalAvenue(origin.xz)||archRow(origin.xz)||swimRow(origin.xz)?whiteLine:origin.x<0.&&(aspect<.8||aspect>1.1)?${limeHeight}:-1.;
  #endif
  vec3 canopy=mix(vec3(1.),vec3(.048,.074,.153),night);
  if(dawn>.5)canopy=vec3(.489,.526,.665)+vec3(.953,.341,.035)*direct;
  if(golden>.5)canopy=vec3(.58,.587,.641)+vec3(.929,.529,.143)*direct;
  if(twilight>.5)canopy=vec3(.103,.102,.155)+vec3(.235,.059,.013)*direct*direct;
  if(night>.01){
    vec3 offsets=vec3(local.x-origin.x,local.y,local.z-origin.z);
    vec3 spill=treeSpill(offsets,norm,ginkgo);
    #ifdef LEAF
      // Reuse the leaf colour without tinting the lamp by the sun angle.
      vLight=vLight*(canopy+night*edgeLight(local)*.83)+night*leaf*spill*.96;
    #else
      vLight=vLight*(canopy+night*edgeLight(local)*.83)+night*vec3(.157,.124,.093)*spill;
    #endif
  }else vLight*=canopy;
  vLight*=instanceColor;
  coord=relative;
  vImage=uv;
  vec4 mvPosition=viewMatrix*vec4(local,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`
const fs=`
#ifndef TONE_MAPPING
  #include <tonemapping_pars_fragment>
#endif
#include <fog_pars_fragment>
uniform sampler2D atlas;
varying vec2 vImage;
varying vec3 vLight;
varying vec3 coord;
#ifdef LEAF
 varying float incidence;
#else
 varying float whiteFoot;
 varying vec2 trunkLight;
 ${limeTone}
#endif
void main(){
  #ifdef LEAF
    vec4 texel=texture2D(atlas,vImage);
    // Fade the nearest leaf fragments before they cover the whole lens.
    if(texel.a*smoothstep(.32,1.36,vFogDepth)*smoothstep(.067,.226,incidence)<.49) discard;
    vec3 base=vLight*(.22+1.56*texel.rgb);
  #else
    vec2 cell=vec2(coord.x+coord.z*.66,coord.y);
    vec2 rough=texture2D(atlas,cell*vec2(.21,.026)).rg;
    float lichen=texture2D(atlas,cell*.041).r;
    vec3 base=vLight*(.53+rough.r*.41+rough.g*.32+lichen*.35);
    float white=1.-smoothstep(whiteFoot-.042,whiteFoot+.014,coord.y+.036*rough.g);
    vec3 lime=vec3(4.3,5.4,6.6);
    if(trunkLight.x>=0.&&coord.y<2.7){
      // Long grooves turning across the trunk and a shorter chipped layer.
      float u=coord.z-.77*coord.x;
      vec2 st=vec2(u,coord.y);
      vec2 wear=texture2D(atlas,st*vec2(.127,.047)+.013*rough).gb;
      vec2 chip=texture2D(atlas,cell*vec2(.575,.226)).ra;
      float line=smoothstep(.21,.29,abs(rough.g-.5)+.29*wear.g);
      base*=.62+.54*wear.x+.24*chip.g-.16*line;
      float clear=trunkLight.y;
      lime*=washLayer(trunkLight.x,coord.y/whiteFoot,vec2(chip.x,wear.y),clear);
      white=1.-smoothstep(whiteFoot-.077,whiteFoot+.024,coord.y+.112*(wear.g-.5)+.037*rough.g);
    }
    if(trunkLight.x< -1.5)lime=vec3(1.68,1.92,1.97)*(.61+.52*rough.g);
    base*=mix(vec3(1.),lime,white);
    base*=.68+.32*smoothstep(0.,.63,coord.y);
  #endif
  gl_FragColor=vec4(base,1.);
  ${toneOnEveryTarget}
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

type Specimen={p:Plant;height:number;angle:number;shade:T.Color;distance:number;weight:number;arch:boolean}
// Rotation and shade depend on the root. Use the same local transform
// when checking branch clearance without a WebGL context.
export function specimenAt(p:Plant,height:number):Specimen{
  const [x,z]=p,rand=seeded(specimenSeed(x,z)+1701),s=.81+rand()*.43
  // Give the two framing trees an opening onto Mingyuan Lake.
  // Turn the hanging side of two river willows off the walkway
  // without moving the roots or shrinking either canopy.
  const river=(x===-590.4&&z===-9.2)||(x===-505.4&&z===10.3)
  const well=archTree(x,z)
  const angle=swimTree(x,z)?.open?swimYaw:well?.sparse?canalYaw:x===-363.7&&z===56.3?2.6716:x===-362.3&&z===61.2?1.4149:rand()*6.2832+(river?.45:0)
  return {p,height,angle:lakeWidth(x,z)?lakeYaw(x,z):broadWidth(x,z)?broadYaw(x,z):cornerAngle(x,z)??angle,
    shade:new T.Color(s*(.84+.29*rand()),.937*s,s*(.89+.28*rand())),distance:0,
    weight:well?.tall?archDistance:eastTree(x,z)?.distance??0,arch:!!well?.tall}
}

export class Grove {
  readonly root=new T.Group()
  readonly region={value:new T.Vector4(0,0,0,0)}
  readonly walking=new T.Group()
  private readonly transform=new T.Matrix4()
  private readonly scale=new T.Vector3()
  private readonly row:Specimen[]=[]
  private readonly square:Specimen[]=[]
  private readonly squareFront:T.InstancedMesh[]=[]
  private walkingCount=0
  private squareMask=-1
  private readonly squareBounds=new T.Sphere()
  private readonly courtyard:Specimen[]=[]
  private readonly courtyardFront:T.InstancedMesh[]=[]
  private makeCourtyard?:()=>void
  private readonly saplings:Specimen[]=[]
  private readonly eastFront:T.InstancedMesh[]=[]
  private makeEast?:()=>void
  private readonly archRow:Specimen[]=[]
  private readonly archFront:T.InstancedMesh[]=[]
  private makeArch?:()=>void
  private readonly verge:Specimen[]=[]
  private readonly vergeFront:T.InstancedMesh[]=[]
  private makeVerge?:()=>void
  private activeFront=this.courtyardFront
  private readonly front:T.InstancedMesh[]=[]
  private readonly items:Specimen[]=[]
  private meshes:T.InstancedMesh[][]=[]
  private state:'waiting'|'loading'|'ready'|'failed'='waiting'
  private lastLevel:Quality|undefined
  private beds?:BridgeShrubs
  private banks?:BankLeaves
  private bankLens=0
  private shrubs?:QuaySprays
  private leafAtlas?:T.Texture
  private hedge?:ReturnType<typeof terraceLeaves>
  private topiary?:ReturnType<typeof swimLeaves>
  private entrance?:ReturnType<typeof entryLeaves>
  private youth?:ReturnType<typeof youthLeaves>
  get plazaLeaves(){return !!this.youth}
  get pending(){return this.state==='loading'}
  get count(){return this.root.visible?this.meshes.reduce((n,m)=>n+m[0].count,0):this.walking.visible?this.walkingCount:0}
  constructor(private mat:Materials,private plants:Plant[],private hill:(x:number,z:number)=>number,private data?:Campus,private lamps?:TreeLights){
    this.walking.name='知识广场、银杏步道、东西园与仿古校门近树'
    this.walking.visible=false
    this.root.name='近处枝叶'
    this.root.visible=false
  }
  private async prepare(changed:()=>void){
    try{
      this.state='loading'
      const [forms,texture]=await Promise.all([loadData<TreeShape[]>('boughs.json'),loadMap('sprays.webp',true)])
      texture.anisotropy=2
      if(this.data){
        this.leafAtlas=texture
        this.shrubs=new QuaySprays(this.root,this.data,texture,this.mat)
        this.beds=new BridgeShrubs(this.root,texture,this.mat)
        this.banks=new BankLeaves(this.data,texture,this.mat)
        this.root.add(this.banks.root,marsh(this.data,texture,this.mat.env))
      }
      const material=(leaf:boolean)=>new T.ShaderMaterial({
        fog:true,vertexColors:leaf,side:leaf?T.DoubleSide:T.FrontSide,defines:leaf?{LEAF:1}:{},
        vertexShader:vs,fragmentShader:fs,uniforms:{
          ...T.UniformsUtils.clone(T.UniformsLib.fog),...this.mat.env,atlas:{value:leaf?texture:this.mat.noise}
        }
      })
      const bark=material(false),leaf=material(true)
      // 6–7 are the lake, 8 the sparse gate tree, 9–10 the residences, 11 the tall gate trees, 12 the pool.
      const pair=(index:number,[limbs,tips]:TreeShape)=>{
        const capacity=index===12?1:index===11?this.archRow.length:index===10?this.saplings.length:index===9?2:index===8?1:limit
        const species=index===12?5:index===11?1:index>=8?4:index
        const kind=index===12?species:index>=9?index-1:species
        const [wood,sprigs]=index===6?lakeTreeParts([limbs,tips]):index===7?
          broadTreeParts([limbs,tips]):specimenParts([limbs,tips],species,kind)
        const meshes=[
          new T.InstancedMesh(wood,bark,capacity),
          new T.InstancedMesh(sprigs,leaf,capacity)
        ]
        for(const m of meshes){
          const bulbs=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2)
          m.geometry.setAttribute('nightBulbs',bulbs.setUsage(T.DynamicDrawUsage))
          m.count=0;m.layers.set(1)
          m.instanceMatrix.setUsage(T.DynamicDrawUsage)
          this.root.add(m)
        }
        // Either campus garden can be visited first. Use fixed slots
        // and skip empty slots when iterating over the active buffers.
        this.meshes[index]=meshes
      }
      forms.forEach((shape,i)=>pair(i,shape))
      pair(8,thinCrown())
      for(const p of this.plants)this.items.push(specimenAt(p,this.hill(p[0],p[1])))
      for(const item of this.items){
        const [x,z]=item.p
        if(avenueTree(x,z)||item.p[3]===4&&westEntryStem(x,z))this.row.push(item)
        if(item.p[3]===0&&bridgeTree(x,z))this.square.push(item)
        if(laneTree(x,z)?.raised)this.courtyard.push(item)
        if(swimTree(x,z)?.open)this.verge.push(item)
        if(item.arch)this.archRow.push(item)
        else if(item.weight)this.saplings.push(item)
      }
      // The two representations are mutually exclusive. Reuse geometry,
      // bulb attributes and materials and repack on each mode change.
      const share=(group:number,parts:T.InstancedMesh[],capacity:number)=>{
        for(const part of this.meshes[group]){
          const m=new T.InstancedMesh(part.geometry,part.material,capacity)
          m.count=0;m.layers.set(1)
          m.instanceMatrix.setUsage(T.DynamicDrawUsage)
          m.visible=false
          parts.push(m)
          this.walking.add(m)
        }
      }
      if(this.row.length)share(4,this.front,this.row.length)
      if(this.square.length)share(0,this.squareFront,this.square.length)
      // Defer this branch graph until the first visit to this part of West.
      if(this.courtyard.length)this.makeCourtyard=()=>{
        pair(9,westCrown())
        share(9,this.courtyardFront,this.courtyard.length)
        this.makeCourtyard=undefined
      }
      if(this.saplings.length)this.makeEast=()=>{
        pair(10,eastCrown())
        share(10,this.eastFront,this.saplings.length)
        this.makeEast=undefined
      }
      if(this.archRow.length)this.makeArch=()=>{
        pair(11,archCrown())
        share(11,this.archFront,this.archRow.length)
        this.makeArch=undefined
      }
      if(this.verge.length)this.makeVerge=()=>{
        pair(12,swimCrown())
        share(12,this.vergeFront,1)
        this.makeVerge=undefined
      }
      this.state='ready'
      changed()
    }catch{
      this.state='failed'
      window.dispatchEvent(new Event('tileerror'))
    }
  }
  // The last two square trees can be close to the ginkgos. Pack both
  // sets when crossing the plaza. The pool corner and arch can also
  // be visible together at high quality.
  private alongWalk(cam:T.PerspectiveCamera,level:Quality,frustum?:T.Frustum){
    const {x,y,z}=cam.position,c=this.region.value
    this.walking.visible=false
    const west=x< -781&&x> -866&&z>553&&z<651
    const east=nearEast(x,z)
    const arch=nearArch(x,z)
    const trees=arch?this.archRow:east?this.saplings:west?this.courtyard:this.row
    const parts=arch?this.archFront:east?this.eastFront:west?this.courtyardFront:this.front
    // The ginkgo avenue and this gate are more than 600 metres apart.
    // Reuse the type-4 buffer and repack it when the camera changes area.
    const entry=Math.abs(x-westEntryRoot[0])<38&&Math.abs(z-westEntryRoot[1])<38
    const central=parts===this.front
    const square=central&&this.square.length>0
    const pool=arch&&this.vergeFront.length>0
    if(!this.walking.parent||(!parts.length&&!square&&!pool)||y>27||
       (central&&!entry&&(x< -218||x> -18||z<(square?91:188)||z>356))){c.w=0;return}
    if(this.activeFront!==parts){
      for(const m of this.activeFront)m.visible=false
      for(const m of this.squareFront)m.visible=false
      for(const m of this.vergeFront)m.visible=false
      this.activeFront=parts
      c.w=0
    }
    const tier=level==='low'?0:1
    const radius=arch||east?nearRadius(level):west?(tier?32:19):entry?(tier?35:19):walkRange.avenue[tier]
    if(c.w!==-radius*radius||Math.abs(c.x-x)+Math.abs(c.y-y)+Math.abs(c.z-z)>=1.6){
      c.set(x,y,z,-radius*radius)
      this.packWalk(trees,parts,radius)
      if(pool)this.packWalk(this.verge,this.vergeFront,radius)
      this.squareMask=-1
    }
    if(square)this.showSquare(walkRange.square[tier],frustum)
    this.walkingCount=(parts[0]?.count??0)+(square?this.squareFront[0].count:0)+(pool?this.vergeFront[0].count:0)
    this.walking.visible=this.walkingCount>0
  }
  // The range centre stays still between small steps. The camera may
  // still turn. Update the eight bits every frame and reuse unchanged
  // instances. The sphere includes the maximum wind excursion.
  private showSquare(radius:number,frustum?:T.Frustum){
    const c=this.region.value,s=this.squareBounds
    let mask=0
    for(let i=0;i<this.square.length;i++){
      const tree=this.square[i],[x,z,h]=tree.p
      if((x-c.x)**2+(tree.height+h*.47-c.y)**2+(z-c.z)**2>=radius*radius)continue
      s.center.set(x,tree.height+h*.5,z)
      s.radius=h*.71+.2
      if(!frustum||frustum.intersectsSphere(s))mask|=1<<i
    }
    if(mask===this.squareMask)return
    this.squareMask=mask
    for(const m of this.squareFront)m.count=0
    for(let i=0;i<this.square.length;i++)if(mask&(1<<i))this.place(this.square[i],this.squareFront)
    this.changedParts(this.squareFront)
  }
  private packWalk(trees:Specimen[],parts:T.InstancedMesh[],radius:number){
    if(!parts.length)return
    const {x,y,z}=this.region.value
    for(const m of parts)m.count=0
    for(const tree of trees){
      const [a,b,h]=tree.p
      const sq=(a-x)**2+(tree.height+h*.47-y)**2+(b-z)**2
      if(sq*(tree.weight||1)<radius*radius)this.place(tree,parts)
    }
    this.changedParts(parts)
  }
  private place(tree:Specimen,parts:T.InstancedMesh[]){
    const [a,b,h]=tree.p,w=h*crownScale(a,b)
    this.transform.makeRotationY(tree.angle).scale(this.scale.set(w,h,w)).setPosition(a,tree.height,b)
    const bulbs=this.lamps?.at(a,b)
    for(const m of parts){
      if(bulbs)m.geometry.attributes.nightBulbs.setXY(m.count,...bulbs)
      m.setMatrixAt(m.count,this.transform)
      m.setColorAt(m.count++,tree.shade)
    }
  }
  private changedParts(parts:T.InstancedMesh[]){
    for(const m of parts){
      m.visible=!!m.count
      if(!m.count)continue
      m.geometry.attributes.nightBulbs.needsUpdate=true
      m.instanceMatrix.needsUpdate=true
      m.instanceColor!.needsUpdate=true
      m.computeBoundingSphere()
    }
  }
  private releaseHedge(slot:'hedge'|'youth'|'topiary'|'entrance'){
    const mesh=this[slot]
    if(!mesh)return
    mesh.removeFromParent()
    mesh.geometry.dispose()
    mesh.material.dispose()
    this[slot]=undefined
  }
  /** The card shader and CPU use a common clipping sphere. It is moved
   * only after walking 1.6 m, and never during a mirrored pass. */
  tick(cam:T.PerspectiveCamera,level:Quality,fast:boolean,changed:()=>void,frustum?:T.Frustum){
    const {x,y,z}=cam.position,c=this.region.value
    if(this.makeCourtyard&&y<74&&x> -902&&x< -748&&z>524&&z<680)this.makeCourtyard()
    if(this.makeEast&&y<74&&nearEast(x,z))this.makeEast()
    if(this.makeArch&&y<74&&nearArch(x,z))this.makeArch()
    if(this.makeVerge&&y<74&&x>391&&x<514&&z> -260&&z< -138)this.makeVerge()
    const radius=nearRadius(level)
    if(fast){
      this.root.visible=false
      this.alongWalk(cam,level,frustum)
      return
    }
    this.walking.visible=false
    if(y>radius+14){
      this.releaseHedge('hedge')
      this.releaseHedge('topiary')
      this.releaseHedge('youth')
      this.releaseHedge('entrance')
      this.banks?.update(cam.position,false)
      this.shrubs?.update(cam.position,false)
      this.beds?.update(cam.position,false)
      this.root.visible=false;c.w=0
      return
    }
    if(this.state==='waiting')void this.prepare(changed)
    if(this.state!=='ready')return
    const lens=cam.projectionMatrix.elements[5]
    if(c.w>0&&this.bankLens===lens&&this.lastLevel===level&&Math.abs(c.x-x)+Math.abs(c.y-y)+Math.abs(c.z-z)<1.6)return
    this.lastLevel=level
    this.root.visible=true
    this.bankLens=lens
    this.banks?.update(cam.position,true,lens)
    this.beds?.update(cam.position,true)
    this.shrubs?.update(cam.position,true)
    if(this.leafAtlas){
      const shore=hedgeDistance(x,z,lens)
      if(shore<72&&!this.hedge){
        this.hedge=terraceLeaves(this.leafAtlas,this.mat)
        this.root.add(this.hedge)
      }else if(shore>102)this.releaseHedge('hedge')
      const distance=Math.hypot(x-485,z+177)
      if(distance<103&&!this.topiary){
        this.topiary=swimLeaves(this.leafAtlas,this.mat)
        this.root.add(this.topiary)
      }else if(distance>154)this.releaseHedge('topiary')
      const [u,v]=gateFrame.local([x,z])
      const gateway=Math.hypot(Math.max(Math.abs(u)-51,0),v-60)
      if(gateway<100&&!this.entrance){
        this.entrance=entryLeaves(this.leafAtlas,this.mat)
        this.root.add(this.entrance)
      }else if(gateway>140)this.releaseHedge('entrance')
      const plaza=Math.hypot(x+621,z-307)
      if(plaza<114&&!this.youth){
        this.youth=youthLeaves(this.leafAtlas,this.mat)
        this.root.add(this.youth)
      }else if(plaza>149)this.releaseHedge('youth')
    }
    const near:Specimen[]=[]
    for(const item of this.items){
      const [a,b,h]=item.p
      const sq=(a-x)**2+(item.height+h*.47-y)**2+(b-z)**2
      const priority=sq*(item.weight||1)
      if(priority<radius*radius){item.distance=priority;near.push(item)}
    }
    near.sort((a,b)=>a.distance-b.distance)
    const max=level==='low'?24:level==='medium'?55:limit
    const clip=near.length>max?(near[max].distance+near[max-1].distance)*.5:radius*radius
    c.set(x,y,z,clip)
    this.meshes.forEach(parts=>{for(const m of parts)m.count=0})
    for(const tree of near){
      if(tree.distance>=clip)break
      const [a,b,,k]=tree.p
      const verge=tree===this.verge[0]
      if(verge)this.makeVerge?.()
      const group=verge?12:tree.arch?11:tree.weight?10:laneTree(a,b)?.raised?9:archTree(a,b)?.sparse?8:k===2&&lakeWidth(a,b)?6:k===1&&broadWidth(a,b)?7:k
      this.place(tree,this.meshes[group])
    }
    this.meshes.forEach(parts=>this.changedParts(parts))
  }
}
