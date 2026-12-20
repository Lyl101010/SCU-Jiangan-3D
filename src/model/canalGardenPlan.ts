import spec from '../../data/canal-garden.json'
import {canalAxis,canalYaw} from './canalPlan'
import {frame} from './api'
import type {Point} from '../core/types'

export const history=spec
export const causewayBlocks=[
  {id:'canal-west',centre:102,radius:107,from:0,to:216},
  {id:'canal-law',centre:343,radius:82,from:216,to:408},
  {id:'canal-gym',centre:466,radius:68,from:408,to:520},
  {id:'canal-arch',centre:549,radius:40,from:520,to:600}
]
export type CausewayBlock=typeof causewayBlocks[number]
export const canalLamps=spec.lampU.flatMap(u=>spec.lampV.map(v=>({u,v,top:canalAxis.p(u,4.14,v)})))
export const roadYaw=canalYaw+(90-spec.roadAngle)*Math.PI/180
export const avenue=frame(canalAxis.q(spec.roadCentre,0),roadYaw)

export function alleyTree(x:number,z:number){
  if(x<28||z>64||x>530||z< -334)return false
  const [u,v]=canalAxis.local([x,z])
  return u>0&&u<574&&spec.treeV.some(offset=>Math.abs(Math.abs(v)-offset)<.132)
}

// Same two corridor widths in the crown shader at all distances.
const pos=(p:Point)=>'vec2('+p.map(n=>n.toFixed(7)).join(',')+')'
export const canalLime=/* glsl */`
bool canalAvenue(vec2 p){
  vec2 d=p-${pos(canalAxis.q(0,0))};
  vec2 u=${pos([Math.cos(canalYaw),-Math.sin(canalYaw)])};
  float along=dot(d,u);
  float across=abs(dot(d,vec2(-u.y,u.x)));
  return along>0.&&along<574.&&min(abs(across-${spec.treeV[0]}),abs(across-${spec.treeV[1]}))<.132;
}
`
