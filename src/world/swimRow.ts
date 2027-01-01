import spec from '../../data/aquatic-row.json'
import {serviceLane,swimFrame,swimYaw} from '../model/swimSite'

// Width is relative to the shared tree. Both tiers use decimetre roots.
export const swimTrees=spec.row.map(([u,v,h,kind,width],i)=>{
  const [x,z]=swimFrame.q(u,v)
  return {x,z,h,kind,width,open:i===spec.open}
})
export function swimTree(x:number,z:number){
  if(x<449||x>516||z< -246||z> -195)return
  return swimTrees.find(p=>Math.abs(p.x-x)<.056&&Math.abs(p.z-z)<.056)
}

// The grassy strip stops short of both ends of the forecourt.
const [a,b,c,d]=serviceLane.planting
const middle=swimFrame.q((a+b)/2,(c+d)/2)
const vector=(x:number,y:number)=>'vec2('+x.toFixed(6)+','+y.toFixed(6)+')'
export const swimLime=/* glsl */`
bool swimRow(vec2 p){
  vec2 r=p-${vector(...middle)};
  const vec2 axis=${vector(Math.cos(swimYaw),-Math.sin(swimYaw))};
  return abs(dot(r,axis))<${((b-a)/2).toFixed(5)}&&abs(dot(r,vec2(-axis.y,axis.x)))<${((d-c)/2).toFixed(5)};
}
// The overlapping row is darker than the lawn specimens.
vec4 poolTint(vec2 root,vec4 tone){
  return autumn<.5&&swimRow(root)?vec4(.33,.543,.216,.92):tone;
}
`
