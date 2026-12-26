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

// Restrict the lower branching habit to the matching row. The side view
// on the card, the mesh and the reflected view have the same pivot.
export const walkProfile=/* glsl */`
vec2 ginkgoView(vec2 st){
  float y=st.y<=.176?st.y/.55:.32+(st.y-.176)*(.68/.824);
  float wide=1.+.82*(1.-smoothstep(.206,.32,y));
  return vec2(.5+(st.x-.5)/wide,y);
}
`
export const walkRow=/* glsl */`
bool ginkgoRow(vec2 p){
  vec2 v=p-vec2(${northEnd.join(',')});
  vec2 u=vec2(${Math.cos(hallYaw).toFixed(8)},${(-Math.sin(hallYaw)).toFixed(8)});
  float x=dot(v,u);
  float d=dot(v,vec2(-u.y,u.x));
  return x>14.&&x<181.&&abs(d-(${offset}+${slope}*x))<.25;
}
`
