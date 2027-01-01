import * as T from 'three'
import type { Materials } from './materials'
import type { Campus, Point } from '../core/types'
import {bridgeTree,walkRange} from '../model/bridgeBeds'
import { officeProfile } from '../model/officeCourt'
import { wayfinding } from '../model/wayfinding'
import { seeded } from '../core/geometry'
import { Batch } from '../model/batch'
import {eastTree,eastDistance} from '../model/eastCourtPlan'
import {laneTree,lawnGrade,westLane,westTreeTest} from '../model/westLanePlan'
import {archTree,archLime,archDistance} from '../model/archGardenPlan'
import { loadMap } from '../core/assets'
import { canopyLamps,type TreeLights } from './treeLight'
import {canalLime,alleyTree} from '../model/canalGardenPlan'
import {avenueTree,ginkgos,walkRow,walkProfile,limeTone} from '../model/qimingWalkPlan'
import {swimTree,swimLime} from './swimRow'
import {pavingLevel} from '../core/elevation'
import {hillLime} from './hillLight'
import { foliageColour,woodLight } from './foliage'
import { broadHeight,broadView,broadWidth, clearFraction, lakeWidth, lakeView, limeHeight } from './libraryGrove'
import { gradeAt } from '../core/grades'
import { hillGround } from '../model/hillPlan'
import { riverSite } from '../model/riverPlan'
import { shoreHeight } from '../model/shore'

export type Plant=[number,number,number,number]
export type Props={plants:Plant[]}
export function hill(x:number,z:number) {
  if(x>= -637)return hillGround(x,z)
  const r=Math.hypot((x+733)/96,(z+180)/56)
  return r<1 ? 7.3*(Math.cos(r*Math.PI)+1)*.5 : 0
}
// The thin inner avenue in SCU photo 1701 leaves all three arches visible.
// Only narrow the row in its local planting pits. Keep the trunk height.
export function canopyProfile(x:number,z:number){
  if(x<0)return eastTree(x,z)?.width??laneTree(x,z)?.sheet??avenueTree(x,z)?.width??lakeWidth(x,z)??broadWidth(x,z)??1
  if(alleyTree(x,z))return .72
  return eastTree(x,z)?.width??archTree(x,z)?.width??swimTree(x,z)?.width??officeProfile(x,z)??1
}
export function crownScale(x:number,z:number){
  // The clipped West canopy has its own full-width three-dimensional
  // branches. Only the shared silhouette needs to be expanded.
  return laneTree(x,z)?.width??Math.abs(canopyProfile(x,z))
}
// HQ 8757. This isolated crown stays framed by the two leaves of
// the gate. Share its ordinary type-4 branches during a close walk.
export const westEntryRoot=[-738.3,524.3] as const
export const westEntryStem=(x:number,z:number)=>x===westEntryRoot[0]&&z===westEntryRoot[1]
// A change elsewhere on campus must not rotate or recolour this tree.
export function specimenSeed(x:number,z:number){
  return Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663)
}
export function plantBase(x:number,z:number){
  if(swimTree(x,z))return pavingLevel.plaza
  const bed=eastTree(x,z)
  if(bed?.soil)return bed.soil
  const t=laneTree(x,z)
  return t?(t.raised?westLane.soil:lawnGrade(t.root)):shoreHeight(x,z)??hill(x,z)
}
/** Both near meshes and distant quads start on the rendered slope. */
export function plantRoots(data:Campus){
  const cells=riverSite(data).walkable
  return (x:number,z:number)=>gradeAt(cells,x,z)??plantBase(x,z)
}
const plantVs=westTreeTest+walkRow+archLime+canalLime+hillLime+canopyLamps+`
${foliageColour}
${swimLime}
attribute vec4 stem;
attribute vec2 profile;
attribute vec3 pigment;
varying vec2 imageUv;
varying vec3 shade;
varying float top,footPool;
varying vec4 raised;
varying vec4 treeTint;
uniform float clock, night, rain, clouds, twilight, dawn, golden;
uniform vec3 sun;
uniform vec4 region;
#include <fog_pars_vertex>
void main(){
  bool square=stem.w==-1.,corner=stem.w==-2.,entry=stem.w==-3.;
  bool portal=stem.w>=20.;
  bool east=stem.w>=16.&&!portal;
  float weight=portal?${archDistance}:!east?1.:stem.w==16.?${eastDistance[0]}:stem.w==17.?${eastDistance[1]}:${eastDistance[2]};
  bool broad=stem.w>=12.&&stem.w<16.;
  bool tower=stem.w>=8.&&stem.w<12.;
  float k=portal?stem.w-20.:east||entry?4.:broad?1.:tower?2.:corner?5.:max(0.,stem.w);
  float h=stem.z;
  vec3 base=vec3(stem.x,profile.x,stem.y);
  // Keep the whole tree in the reflected view below the lake.
  vec3 test=base+vec3(0.,h*.47,0.)-region.xyz;
  bool avenue=k==4.&&ginkgoRow(stem.xy);
  bool bed=k==4.&&westBed(stem.xy);
  float limit=(avenue||bed||east||portal||corner||entry)?abs(region.w):region.w;
  if(square&&region.w<0.)
    limit=region.w==-${walkRange.avenue[0]**2}.0 ? ${walkRange.square[0]**2}.0 : ${walkRange.square[1]**2}.0;
  if(k<6.&&cameraPosition.y>-.5&&dot(test,test)*weight<limit){
    gl_Position=vec4(-2.,-2.,-2.,1.);
    return;
  }
  // Determine the viewing angle about the centre of the crown. A nearby
  // pedestrian should never see the upper face hanging at eye level.
  vec3 offset=cameraPosition-base-vec3(0.,h*.53,0.);
  vec3 fwd=offset/max(.001,length(offset));
  vec3 right=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]));
  vec3 roof=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  float high=smoothstep(.38,.97,fwd.y);
  float turn=.64+.08*fract(stem.x*.32+stem.y*.04);
  top=smoothstep(turn-.19,turn+.19,fwd.y);
  vec3 upper=normalize(mix(vec3(0.,1.,0.),roof,high));
  float w=h*abs(profile.y)*(k==2.0?.433:k==3.0?1.15:k==4.0?.78:k>=6.?1.48:.965);
  // Use the original local height. Species 4 and 5 use the lower
  // half of the texture atlas, where a global UV would paint the crown.
  float lime=k<6.&&(hillAvenue(stem.xy)||canalAvenue(stem.xy)||archRow(stem.xy)||swimRow(stem.xy))?
    max(.0001,uv.y*h/whiteLine):0.;
  raised.zw=vec2(0.);
  if(avenue){
    lime=-max(.0001,uv.y*h/whiteLine);
    raised.zw=ginkgoShape(ginkgoSeed(stem.xy));
  }
  raised.xy=tower?vec2(h,stem.w-8.):broad?vec2(-h,stem.w-12.):vec2(0.,lime);
  treeTint=treePalette(stem.xy,tower?6.:(k<6.?k:7.),h,sun.x>.5&&sun.y>.55&&clouds<.1&&night<.01);
  if(k<6.)treeTint=poolTint(stem.xy,treeTint);
  float y=bed?position.y*(1.+.067*(1.-top)):position.y;
  float swing=(.013+rain*.017)*h*y*y*sin(clock*1.58+stem.x*.82+stem.y);
  if(bed){raised.z=-1.;treeTint=vec4(.447,.576,.366,1.);}
  if(east){
    raised.w=-1.;
    treeTint=autumn>.5?vec4(1.14,.865,.425,.95):vec4(.501,.707,.327,.94);
  }
  if(entry&&autumn<.5)treeTint=vec4(.417,.697,.126,-.94);
  float span=mix(h,w,high);
  vec3 loc=base+vec3(0.,h*(.5+.12*high),0.)+right*(position.x*w+swing)+upper*((y-.5)*span);
  vec4 mvPosition=viewMatrix*vec4(loc,1.);
  gl_Position=projectionMatrix*mvPosition;
  imageUv=(vec2(mod(k,4.),1.-floor(k/4.))+vec2(profile.y<0.?1.-uv.x:uv.x,uv.y))*.25;
  imageUv.y*=2.;
  float flank=dot(right.xz,normalize(sun.xz));
  float fill=mix(.68,1.11,y)+position.x*flank*.29;
  shade=(bed?mix(pigment,vec3(.953),.79):pigment)*mix(fill,.99,high)*(1.-.39*clouds);
  if(entry&&autumn<.5)shade=vec3(mix(.89,1.05,y)+position.x*flank*.13);
  vec3 canopy=mix(vec3(1.),vec3(.049,.077,.155),night);
  if(dawn>.5)canopy=vec3(.272,.281,.352)+vec3(.88,.271,.022)*y*y*(.42+position.x*flank);
  if(golden>.5)canopy=vec3(.496,.524,.506)+vec3(1.08,.639,.152)*y*(.54+position.x*flank);
  if(twilight>.5)canopy=vec3(.126,.118,.167)+vec3(.149,.034,.007)*y*(.54+position.x*flank);
  footPool=0.;
  if(night>.01&&abs(nightBulbs.x)>.5){
    // Billboard corners are outside the crown. Sample at a representative
    // point in the leaves or lower stem rather than at the transparent edge.
    vec2 offsetXZ=(loc.xz-base.xz)*mix(.18,.48,y);
    vec3 samplePoint=vec3(offsetXZ.x,base.y+h*mix(.25,.694,y),offsetXZ.y);
    vec3 n=normalize(vec3(offsetXZ.x,y-.51,offsetXZ.y)+.52*fwd);
    canopy+=night*treeSpill(samplePoint,n,avenue)*.87;
    if(avenue){
      // A bollard cannot reach the middle of a 16 m crown. Sample
      // its light separately on the trunk facing the viewer.
      vec3 face=normalize(vec3(fwd.x,.015,fwd.z));
      vec3 stemPoint=vec3(0.,base.y+.62,0.)+.167*face;
      footPool=night*treeSpill(stemPoint,face,true).x;
    }
  }
  shade*=canopy;
  #include <fog_vertex>
}`
const plantFs=walkProfile+limeTone+woodLight+`
varying vec2 imageUv;
varying vec3 shade;
varying float top,footPool;
varying vec4 raised;
varying vec4 treeTint;
uniform sampler2D leafMap, crownMap, lakeMap, rowMap;
uniform float lakeReady,autumn,rowReady,clouds,night;
uniform sampler2D treeGrain;
#if defined(MOVING) && !defined(TONE_MAPPING)
  #include <tonemapping_pars_fragment>
#endif
#ifdef MOVING
uniform float dawn,golden;
#endif
#include <fog_pars_fragment>
vec3 broadTop(vec3 c){
  return c*(autumn<.5?vec3(.58,.55,.42):vec3(.30,.43,.56));
}
void main(){
 vec2 local=imageUv;
 bool trunk=false;
 float light=1.;
 bool roof=top>.9999;
 bool lakeside=raised.x>.0&&!roof;
 bool broad=raised.x<0.&&!roof;
 bool special=(lakeside||broad)&&lakeReady>.5;
 bool joining=top>.0001&&!roof;
 if(lakeside){
   float h=local.y*2.-1.;
   float u=local.x*4.-2.;
   float t=(h-${clearFraction})/(1.-${clearFraction});
   if(t<0.){
     float d=(u-.5)/(.031-.007*h/${clearFraction});
     // A ray beside the trunk can still meet the upper canopy.
     light=abs(d)>1.?0.:1.-.57*abs(d+.23);
     trunk=true;
   }
   float v=clamp(t,.003,.997);
   if(special)local=vec2((raised.y+clamp(u,.006,.994))*.25,mix(${broadHeight},1.,v));
   else local.y=.5+v*.5;
 }
 if(special&&broad){
   vec2 uv=clamp(vec2(imageUv.x*4.-1.,imageUv.y*2.-1.),.005,.995);
   local=vec2((raised.y+uv.x)/3.,uv.y*${broadHeight});
 }
 if(raised.x==0.&&raised.y<0.&&!roof){
   local=ginkgoView(imageUv*vec2(4.,2.),raised.zw)*vec2(.25,.5);
 }
 if(raised.z<0.&&!roof){
   // A wide, low tier and a tapered tip in the shared broadleaf cell.
   float h=local.y*2.;
   local.y+=(.377-.235*h)*h*(1.-h);
   float narrow=mix(.917,1.26,smoothstep(.49,.995,h));
   local.x=.125+clamp((local.x-.125)*narrow,-.124,.124);
 }
 vec4 c=roof ? texture2D(crownMap,imageUv) : special ? texture2D(lakeMap,local) :
   raised.z>0.&&rowReady>.5 ? texture2D(rowMap,local*vec2(4.,2.)) : texture2D(leafMap,local);
 if(trunk){
   float base=raised.x*(imageUv.y*2.-1.);
   vec3 bark=mix(vec3(.541,.553,.539),vec3(.121,.094,.068),smoothstep(${limeHeight}-.048,${limeHeight}+.01,base));
   c=vec4(bark*light*(.59+.41*smoothstep(0.,.61,base)),light>0.?1.:0.);
 }
 if(!joining&&c.a<.32)discard;
 if(raised.x<0.){
   float base=(imageUv.y*2.-1.)*(-raised.x);
   float white=roof?0.:1.-smoothstep(${limeHeight}-.06,${limeHeight},base);
   if(!special)c.rgb=broadTop(c.rgb);
   else if(autumn<.5){
     // The atlas also contains the warm-tipped autumn crown.
     // Restore green in the leaves but retain the low forks and trunk.
     float leaf=smoothstep(.182,.302,imageUv.y*2.-1.);
     float tips=smoothstep(.05,.268,c.g);
     vec3 tint=mix(vec3(.433,.95,.172),vec3(.712,.968,.099),tips);
     c.rgb=mix(c.rgb,c.g*tint+vec3(.003,.004,.003),leaf);
   }else{
     float tips=smoothstep(.068,.36,c.g);
     c.rgb=c.rgb*mix(vec3(.88,.94,1.24),vec3(.52,.63,.86),tips)+vec3(.001,.003,.006);
   }
   float foot=.61+.39*smoothstep(0.,.57,base);
   c.rgb=mix(c.rgb,vec3(.54,.55,.53)*foot,white);
 }
 if(raised.x==0.&&raised.y!=0.&&!roof){
   float foot=abs(raised.y);
   float lime=1.-smoothstep(.96,1.01,foot);
   if(raised.y<0.&&foot<1.3){
     float u=imageUv.x*4.;
     c.rgb=ginkgoBark(c.rgb,u,foot);
     vec2 marks=texture2D(treeGrain,vec2(u*5.71,foot*.211)+raised.zw).ra;
     float flank=clamp(.5+21.*(u-.5),.0,1.);
     c.rgb*=mix(vec3(1.),washLayer(flank,foot,marks,1.-max(night,clouds)),lime);
   }
   else c.rgb=mix(c.rgb,vec3(.531,.541,.527)*(.53+.47*smoothstep(.0,.62,foot)),lime);
 }
 if(joining){
   // Both views come from the same 3-D tree. Integrate leaf coverage in
   // linear light. Only the transition band needs the second sample.
   vec4 other=texture2D(crownMap,imageUv);
   if(broad)other.rgb=broadTop(other.rgb);
   float side=(1.-top)*c.a,up=top*other.a;
   float mass=side+up;
   // A single constant alpha cutoff replaces every opaque leaf at once.
   // Thin the rim before the centre and keep this choice in tree space.
   vec2 p=fract(imageUv*vec2(4.,2.))-.5;
   float rim=dot(p,p);
   float cut=.32+4.*top*(1.-top)*(.02+.89*rim-.12*p.y);
   if(mass<cut)discard;
   c.rgb=(side*c.rgb+up*other.rgb)/mass;
   if(up>0.&&side==0.)trunk=false;
 }
 // Negative for the dense canal wood, positive for open stands.
 float strength=abs(treeTint.a);
 // Restrict to ordinary summer trees with the grove or west-bank tint.
 // Other palettes use raised crowns, plant boxes or the autumn switch.
 float bank=autumn<.5&&raised.x==0.&&raised.z==0.&&raised.w>=0.?
   smoothstep(.0,.55,strength):0.;
 if(strength>0.&&!trunk){
   float leaf=raised.z>0.?smoothstep(-.001,.005,c.g-c.r):smoothstep(.0,.017,c.g-c.r);
   vec3 colour=treeTint.rgb*c.g;
   if(bank>0.){
     // Break up broad highlights with fixed, mip-filtered leaf grain.
     float fleck=texture2D(treeGrain,imageUv*vec2(.54,.27)+treeTint.rb).r;
     if(treeTint.a<0.){
       colour=treeTint.rgb*woodFill(c.g);
       colour*=1.+(fleck-.5)*.78;
     }else colour*=1.+(fleck-.5)*1.55;
   }
   if(raised.z<0.){
     float luminance=.023+sqrt(max(0.,c.g))*.378;
     colour=treeTint.rgb*luminance;
     leaf=max(leaf,smoothstep(.104,.144,imageUv.y));
     if(!roof)c.rgb*=mix(2.4,1.,smoothstep(.031,.056,imageUv.y));
   }
   if(raised.z>0.){
     // Transmitted yellow-green in shadow, deeper gold on exposed edges.
     float dim=1.-smoothstep(.035,.207,c.g);
     colour*=mix(vec3(.88,.88,.91),vec3(1.34,1.68,1.),dim);
     colour.b+=.009*dim;
     leaf*=smoothstep(1.06,1.23,-raised.y);
   }
   c.rgb=mix(c.rgb,colour,strength*leaf);
 }
 vec3 received=shade;
 if(footPool>.0&&!roof)received+=vec3(2.26,1.59,.94)*footPool*
   (1.-smoothstep(.74,1.76,-raised.y));
 gl_FragColor=vec4(c.rgb*received,1.);
 #ifdef MOVING
   vec3 a=gl_FragColor.rgb*.61;
   // Match sunlit leaf contrast to the close branches while moving.
   if(autumn<.5&&night<.01&&clouds<.1&&max(dawn,golden)<.5&&special&&!trunk){
     float base=imageUv.y*2.-1.;
     float leaf=smoothstep(.151,.286,base);
     float gain=mix(1.34,.84,smoothstep(.008,.123,a.g));
     a*=mix(1.,gain,leaf*(1.-top));
   }
   if(raised.z!=0.||raised.w<0.){
     // The fast frame is usually drawn to a linear render target.
     gl_FragColor.rgb=ACESFilmicToneMapping(gl_FragColor.rgb);
   }else{
     vec3 fast=clamp((a*(2.51*a+.03))/(a*(2.43*a+.59)+.14),0.,1.);
     if(bank>0.)fast=mix(fast,ACESFilmicToneMapping(gl_FragColor.rgb),bank);
     gl_FragColor.rgb=fast;
   }
 #else
   #include <tonemapping_fragment>
 #endif
 #include <colorspace_fragment>
 #if defined(MOVING) && !defined(TONE_MAPPING) && defined(USE_FOG)
   // MotionTarget mixes fog before hardware sRGB encoding. Match the
   // display-space optical blend of the resting material over the lake.
   vec3 beforeFog=gl_FragColor.rgb;
 #endif
 #include <fog_fragment>
 #if defined(MOVING) && !defined(TONE_MAPPING) && defined(USE_FOG)
   if(bank>0.&&fogFactor>0.){
     // Approximate gamma 2. Squaring a mix of square roots subtracts
     // this variance term from the original linear interpolation.
     vec3 d=sqrt(max(beforeFog,vec3(0.)))-sqrt(fogColor);
     gl_FragColor.rgb-=d*d*(bank*fogFactor*(1.-fogFactor));
   }
 #endif
}`
type CrownBatch={mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>,stream:T.BufferAttribute,stems:Float32Array}
type CrownSource=T.Mesh<T.InstancedBufferGeometry>
export class Planting {
  private material:T.ShaderMaterial
  private readonly stand=new T.Sphere(new T.Vector3(-200,11,12),46)
  private readonly lakeReady={value:0}
  private readonly lakeMap:{value:T.Texture}
  private state:'initial'|'loading'|'ready'|'fallback'='initial'
  private readonly rowReady={value:0}
  private readonly rowMap:{value:T.Texture}
  private rowState:'initial'|'loading'|'ready'|'fallback'='initial'
  private readonly rowBounds=ginkgos.map(({root:[x,z],height})=>
    new T.Sphere(new T.Vector3(x,height*.52,z),height*.62))
  get pending(){return this.state==='loading'||this.rowState==='loading'}
  private rowDetail(camera:T.PerspectiveCamera,frustum:T.Frustum,height:number,changed:()=>void){
    // Leave a wide gap between loading and eviction so that going past
    // either end or turning away cannot make this image churn.
    if(this.rowState==='ready'){
      if(this.rowBounds.every(s=>s.center.distanceToSquared(camera.position)>260**2)){
        this.rowMap.value.dispose()
        this.rowMap.value=this.material.uniforms.leafMap.value
        this.rowReady.value=0
        this.rowState='initial'
      }
      return
    }
    if(this.rowState!=='initial'||camera.position.y>34)return
    const pixels=height*camera.projectionMatrix.elements[5]*.5
    // Request just once, below rooftop height and when an individual tree
    // on the teaching walk actually spans a substantial part of the view.
    if(!this.rowBounds.some(s=>frustum.intersectsSphere(s)&&
      s.center.distanceToSquared(camera.position)<Math.min(152,pixels*s.radius/107)**2))return
    this.rowState='loading'
    void loadMap('ginkgo.webp',true).then(map=>{
      map.anisotropy=1
      this.rowMap.value=map
      this.rowReady.value=1
      this.rowState='ready'
      changed()
    },()=>{
      this.rowState='fallback'
      window.dispatchEvent(new Event('tileerror'))
      changed()
    })
  }
  get lakeState(){return this.state}
  detail(camera:T.PerspectiveCamera,frustum:T.Frustum,height:number,changed:()=>void){
    this.rowDetail(camera,frustum,height,changed)
    if(this.state!=='initial'||!frustum.intersectsSphere(this.stand))return
    const dist=Math.max(1,this.stand.distanceToPoint(camera.position))
    const size=height*camera.projectionMatrix.elements[5]*10/dist
    if(size<42)return
    this.state='loading'
    void loadMap('lake-trees.webp',true).then(map=>{
      map.anisotropy=2
      this.lakeMap.value=map
      this.lakeReady.value=1
      this.mat.setLakeAtlas(map)
      this.state='ready'
      changed()
    },()=>{
      // Existing conifer and broadleaf silhouettes remain on failure.
      this.state='fallback'
      window.dispatchEvent(new Event('tileerror'))
      changed()
    })
  }
  constructor(readonly mat:Materials,atlas:T.Texture,overhead:T.Texture,region:{value:T.Vector4},private lamps?:TreeLights,private rootHeight=plantBase){
    this.rowMap={value:atlas}
    this.lakeMap={value:atlas}
    atlas.anisotropy=overhead.anisotropy=1
    this.material=new T.ShaderMaterial({vertexShader:plantVs,fragmentShader:plantFs,
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...mat.env,region,treeGrain:{value:mat.noise},leafMap:{value:atlas},crownMap:{value:overhead},
        lakeReady:this.lakeReady,lakeMap:this.lakeMap,rowReady:this.rowReady,rowMap:this.rowMap},
      fog:true,side:T.DoubleSide})
  }
  /** A spatial bucket fits the ground elevations. Frustum culling happens by bucket. */
  make(plants:Plant[],salt=0) {
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3))
    g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
    g.setIndex([0,1,2,0,2,3])
    const stems:number[]=[],pigments:number[]=[],heights:number[]=[]
    const bulbs=new T.InstancedBufferAttribute(new Float32Array(plants.length*2),2)
    g.setAttribute('nightBulbs',bulbs)
    const bounds=new T.Box3()
    for(const [x,z,h,k] of plants){
      if(this.lamps)bulbs.setXY(stems.length/4,...this.lamps.at(x,z))
      const side=k===1?broadView(x,z):undefined
      const bed=k===4?eastTree(x,z):undefined
      // Negative slots for plaza broadleaves (0), pool corner (5) and West 8 (4).
      const slot=k===0&&bridgeTree(x,z)?-1:k===5&&swimTree(x,z)?.open?-2:
        k===4&&westEntryStem(x,z)?-3:archTree(x,z)?.tall?20+k:bed?16+bed.band:side!==undefined?12+side:k===2&&lakeWidth(x,z)?8+lakeView(x,z):k
      stems.push(x,z,h,slot);heights.push(this.rootHeight(x,z),canopyProfile(x,z))
      const random=seeded(specimenSeed(x,z)+salt)
      const scale=.70+random()*.48
      pigments.push(scale*(.813+random()*.25),scale*.94,scale*(1.01+random()*.27))
      bounds.expandByPoint(new T.Vector3(x,0,z))
    }
    g.setAttribute('stem',new T.InstancedBufferAttribute(new Float32Array(stems),4))
    g.setAttribute('pigment',new T.InstancedBufferAttribute(new Float32Array(pigments),3))
    g.setAttribute('profile',new T.InstancedBufferAttribute(new Float32Array(heights),2))
    g.instanceCount=plants.length
    g.boundingSphere=bounds.expandByScalar(26).getBoundingSphere(new T.Sphere())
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
    this.trees=group
    for(const bucket of buckets.values())group.add(this.make(bucket))
    return group
  }
  // CPU WebGL can spend more time dispatching thousands of small instances
  // than drawing them. Expand each tree once, then stream only six indices.
  // The desktop GPU and the reflected view retain the original instances.
  private trees?:T.Group
  private moving?:CrownBatch
  private movingMaterial?:T.ShaderMaterial
  // Keep one compact index stream per resident shrub tile. Origin meshes
  // live on layer one with the signs, which are hidden during gestures.
  private shrubs=new Map<CrownSource,CrownBatch|undefined>()
  readonly groundCover=new T.Group()
  private movingCrowns(source:CrownSource[]):CrownBatch{
    const count=source.reduce((n,h)=>n+h.geometry.instanceCount,0)
    const data=new Float32Array(count*5)
    const vertices=new Float32Array(count*4*16)
    let index=0,v=0
    for(const mesh of source){
      const {attributes:a,instanceCount:n}=mesh.geometry
      const {stem,profile,pigment,position,uv,nightBulbs}=a
      for(let k=0;k<n;k++){
        const x=stem.getX(k),z=stem.getY(k),h=stem.getZ(k),y=profile.getX(k)
        data[index++]=x;data[index++]=z;data[index++]=h;data[index++]=y
        data[index++]=(specimenSeed(x,z)>>>0)/4294967296
        for(let j=0;j<4;j++){
          vertices[v++]=x;vertices[v++]=z;vertices[v++]=h;vertices[v++]=stem.getW(k)
          vertices[v++]=y;vertices[v++]=profile.getY(k)
          vertices[v++]=pigment.getX(k);vertices[v++]=pigment.getY(k);vertices[v++]=pigment.getZ(k)
          vertices[v++]=position.getX(j);vertices[v++]=position.getY(j);vertices[v++]=position.getZ(j)
          vertices[v++]=uv.getX(j);vertices[v++]=uv.getY(j)
          vertices[v++]=nightBulbs.getX(k);vertices[v++]=nightBulbs.getY(k)
        }
      }
    }
    const g=new T.BufferGeometry()
    const packed=new T.InterleavedBuffer(vertices,16)
    const Index=count*4>=65535?Uint32Array:Uint16Array
    const stream=new T.BufferAttribute(new Index(count*6),1).setUsage(T.DynamicDrawUsage)
    g.setIndex(stream)
    for(const [key,width,offset] of [['stem',4,0],['profile',2,4],['pigment',3,6],['position',3,9],['uv',2,12],['nightBulbs',2,14]] as const)
      g.setAttribute(key,new T.InterleavedBufferAttribute(packed,width,offset))
    const mat=this.movingMaterial??=new T.ShaderMaterial({uniforms:this.material.uniforms,vertexShader:plantVs,
      fragmentShader:plantFs,defines:{MOVING:1},fog:true,side:T.DoubleSide})
    const mesh=new T.Mesh(g,mat)
    mesh.frustumCulled=false
    mesh.name='移动树冠'
    return {mesh,stream,stems:data}
  }
  cull(camera:T.PerspectiveCamera,frustum:T.Frustum,height:number,fast:boolean){
    if(!this.trees||!this.trees.children.length)return
    if(!fast&&!this.moving)return
    if(!this.moving){
      this.moving=this.movingCrowns(this.trees.children as CrownSource[])
      this.trees.add(this.moving.mesh)
    }
    for(const el of this.trees.children)el.visible=el===this.moving.mesh?fast:!fast
    this.groundCover.visible=fast
    if(!fast)return
    this.filter(this.moving,camera,frustum,height,false)
    for(const [parent,existing] of this.shrubs){
      const bounds=parent.geometry.boundingSphere!
      if(camera.position.y>115||!frustum.intersectsSphere(bounds)){
        if(existing)existing.mesh.visible=false
        continue
      }
      const group=existing??this.movingCrowns([parent])
      if(!existing){
        group.mesh.layers.set(1)
        group.mesh.name='移动灌木'
        this.shrubs.set(parent,group)
        this.groundCover.add(group.mesh)
      }
      this.filter(group,camera,frustum,height,true)
    }
  }
  private filter(batch:CrownBatch,camera:T.PerspectiveCamera,frustum:T.Frustum,height:number,bush:boolean){
    const {stems:p,stream,mesh:moving}=batch,out=stream.array
    const c=camera.position,pixels=height*camera.projectionMatrix.elements[5]*.5
    const eye=Math.max(0,c.y)
    const near=bush?48:245+eye*.88,far=bush?118:1260+eye*2.4
    let n=0
    next:for(let i=0,k=0;i<p.length;i+=5,k+=4){
      const x=p[i],z=p[i+1],h=p[i+2],y=p[i+3]+.53*h
      const dx=x-c.x,dy=y-c.y,dz=z-c.z,d2=dx*dx+dy*dy+dz*dz
      if(d2>far*far)continue
      for(let j=0;j<6;j++){
        const {normal:a,constant:b}=frustum.planes[j]
        if(x*a.x+y*a.y+z*a.z+b<-.87*h)continue next
      }
      // A fixed spatial key keeps one tree's probability independent of
      // neighbouring trees. Only thin out distant, small screen silhouettes.
      if(d2>near*near){
        const d=Math.sqrt(d2)
        const cover=Math.min(1,(h*pixels/d)*.156+.20)
        const fade=(d-near)/(far-near)
        const keep=(1-fade*fade)*cover
        if(p[i+4]>keep)continue
      }
      out[n++]=k;out[n++]=k+1;out[n++]=k+2
      out[n++]=k;out[n++]=k+2;out[n++]=k+3
    }
    moving.visible=n>0
    moving.geometry.setDrawRange(0,n)
    stream.clearUpdateRanges()
    if(n){stream.addUpdateRange(0,n);stream.needsUpdate=true}
  }
  nearby(p:Props,data:Campus,key:string) {
    const b=new Batch(this.mat)
    wayfinding(b,data,key)
    const group=b.build('路标与灌木')
    if(p.plants.length){
      const bush=this.make(p.plants.map(([x,z,h,k])=>[x,z,h,6+(k%2)]))
      group.add(bush)
      this.shrubs.set(bush,undefined)
      bush.geometry.addEventListener('dispose',()=>{
        const moving=this.shrubs.get(bush)
        if(moving){
          moving.mesh.removeFromParent()
          moving.mesh.geometry.dispose()
        }
        this.shrubs.delete(bush)
      })
    }
    return group
  }
}
export const plantCell=([x,z]:Point|Plant)=>Math.floor(x/320)+'_'+Math.floor(z/320)
