import type {Point} from '../core/types'
import {bridgeFrame,bridgeYaw} from '../model/axialPlan'

// Two strips along Jingxing Road. Close the gap occupied by the road, then
// split each strip across a pedestrian aisle. No wheels or shadows in it.
const edge=88,aisle=25.25,across=9.7,along=8.25,shift=10.5,turn=16
const west=[79.55,82.89],east=[92.58,99.81]
export const vergeAtlas={edge,west,east,along,aisle}

export function vergeUV(xz:Point):Point{
  const [u,v]=bridgeFrame.local(xz)
  const a=u>=edge?u-across:u,b=u>=edge?v+along:v
  return b>=aisle?[a+shift,b-turn]:[a,b]
}

// Derivatives come from unwrapped positions. The four packed pieces share
// one set of mip levels, with a blank margin on each side of every cut.
const [x,z]=bridgeFrame.q(0,0),c=Math.cos(bridgeYaw),s=Math.sin(bridgeYaw)
export const vergeMapping=/* glsl */`
  vec2 path=mat2(${c},${s},${-s},${c})*(p.xz-vec2(${x},${z}));
  vec2 dx=dFdx(path)*cycleUV.zw,dy=dFdy(path)*cycleUV.zw;
  bool east=path.x>=${edge.toFixed(1)};
  vec2 limits=east?vec2(${east}):vec2(${west});
  if(path.x<limits.x||path.x>limits.y)return vec3(1.);
  vec2 packedPos=path+(east?vec2(${-across},${along}):vec2(0.));
  if(packedPos.y>=${aisle})packedPos+=vec2(${shift},${(-turn).toFixed(1)});
`
