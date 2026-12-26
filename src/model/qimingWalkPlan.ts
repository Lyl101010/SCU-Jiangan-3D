import type { Point, Polygon, Vec } from '../core/types'
import { hallFrame,hallYaw,northEnd } from './auditoriumPlan'
import spec from '../../data/qiming-avenue.json'

const [offset,slope]=spec.centre
export const walkAxis=(u:number)=>offset+slope*u
export const walkYaw=hallYaw-Math.atan(slope)
export const walkPoint=(u:number,d:number)=>hallFrame.q(u,walkAxis(u)+d)
export const turfLevel=.092
const site=(u:number,d:number):Point=>{
  const [x,z]=walkPoint(u,d)
  return [Math.round(x*10)/10,Math.round(z*10)/10]
}
export const ginkgos=spec.trees.map(([u,d,height,width])=>({root:site(u,d),height,width}))
const key=(x:number,z:number)=>Math.round(x*10)*32768+Math.round(z*10)
const byRoot=new Map(ginkgos.map(tree=>[key(...tree.root),tree]))
export const avenueTree=(x:number,z:number)=>x< -50&&x> -190&&z>217&&z<326?byRoot.get(key(x,z)):undefined

const [south,north]=spec.width
export const avenueBeds=spec.spans.map(([lo,hi])=>{
  const plan:Polygon=[[walkPoint(lo,south),walkPoint(hi,south),walkPoint(hi,north),walkPoint(lo,north)]]
  return {lo,hi,south,north,plan}
})
function foot([x,z]:Point,r:number):Polygon{
  return [Array.from({length:8},(_,k):Point=>[x+r*Math.cos(Math.PI*k/4),z+r*Math.sin(Math.PI*k/4)])]
}
export const walkLights=spec.lamps.flatMap(u=>spec.sides.map(d=>{
  const root=walkPoint(u,d),bulb:Vec=[root[0],.945,root[1]]
  return {root,bulb,plan:foot(root,.173),top:1.056}
}))
const hydrant=hallFrame.q(spec.hydrant[0],spec.hydrant[1])
export const walkTap={root:hydrant,plan:foot(hydrant,.207),top:.974}
export const walkPosts=[...walkLights,walkTap]

// A seed from each registered root controls fork height, lean and hue.
// Use the same profile in close meshes, distant views and both facades.
export const walkSeed=/* glsl */`
vec2 ginkgoSeed(vec2 p){
  vec2 k=floor(p*10.+.5);
  return vec2(mod(dot(k,vec2(-19.,23.)),103.)/103.,mod(dot(k,vec2(29.,31.)),137.)/137.);
}
vec2 ginkgoShape(vec2 seed){
  return vec2(.148+.068*seed.y,(1.78+.478*seed.x)*(seed.y<.45?-1.:1.));
}
vec3 ginkgoGold(vec2 seed){
  float amber=smoothstep(.24,.96,seed.y);
  return vec3(1.03+.63*amber,1.078-.192*amber,.009+.016*seed.x)*(.82+.182*seed.x);
}
`
// Worn whitewash on the low bark, both geometries. The warm entrance
// and the red reveals bounce some light onto one side of the tree.
// Strength follows the direct light, never the season palette.
export const limeTone=/* glsl */`
vec3 washLayer(float flank,float foot,vec2 marks,float clear){
  vec3 side=mix(vec3(.313,.244,.173),vec3(.92,.47,.34),flank);
  float abrasion=smoothstep(.12,.89,marks.x*.66+marks.y*.34);
  float tooth=1.-.355*(1.-smoothstep(.12,.44,marks.x));
  float chips=.34+.68*abrasion+.6*marks.y;
  float light=mix(.76,1.,smoothstep(.0,.33,foot));
  return mix(vec3(1.),side,clear)*light*mix(1.,chips*tooth,.47+.53*clear);
}
`
export const walkProfile=/* glsl */`
vec2 ginkgoView(vec2 st,vec2 shape){
  float y=st.y<=shape.x?st.y*(.32/shape.x):.32+(st.y-shape.x)*(.68/(1.-shape.x));
  float wide=mix(abs(shape.y),1.,smoothstep(.206,.32,y));
  return vec2(.5+(st.x-.5)*sign(shape.y)/wide,y);
}
vec3 ginkgoBark(vec3 bark,float x,float foot){
  // Dappled whitewash with darker rain stains at the base and flanks.
  float flank=clamp(.5+14.*(x-.5),0.,1.);
  vec2 tile=floor(vec2(x*834.,foot*43.));
  float grain=fract(dot(tile,vec2(.43471,.23753))*(1.+fract(dot(tile,vec2(.643,.117)))));
  float white=1.-smoothstep(.944,.985,foot+.071*(grain-.5));
  vec3 wood=mix(bark,vec3(.463,.394,.313),white);
  return wood*(.315+.5*flank+.765*grain)*(.48+.52*smoothstep(0.,.64,foot));
}
`
export const walkRow=walkSeed+/* glsl */`
bool ginkgoRow(vec2 p){
  vec2 v=p-vec2(${northEnd.join(',')});
  vec2 u=vec2(${Math.cos(hallYaw).toFixed(8)},${(-Math.sin(hallYaw)).toFixed(8)});
  float x=dot(v,u);
  float d=dot(v,vec2(-u.y,u.x));
  return x>14.&&x<181.&&abs(d-(${offset}+${slope}*x))<.25;
}
`
