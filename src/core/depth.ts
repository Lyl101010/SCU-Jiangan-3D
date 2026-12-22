import {MathUtils} from 'three'

/** Tighten depth only across empty space. A ray passing a viewport
 * corner advances towards the scene by cos(half diagonal) per metre.
 * Keep a generous 128 m envelope over roofs (tallest footprint 56 m).
 * Working in view depth also protects very wide or rotated screens. */
export function nearClip(y:number,distance:number,fov:number,aspect:number){
  // A telephoto view across the lake can resolve glazing below 1 cm.
  // Walking (40 degrees and wider) keeps the normal close clearance.
  const zoom=MathUtils.smoothstep(31-fov,0,19)*MathUtils.smoothstep(distance,70,240)
  const close=MathUtils.clamp(Math.min(y*(.039+1.72*zoom),distance*.037),.13,34)
  if(y<=128)return close
  const tangent=Math.tan(fov*Math.PI/360)
  const safe=(y-128)/Math.sqrt(1+(1+aspect*aspect)*tangent*tangent)
  return Math.max(close,Math.min(safe*.72,distance*.45))
}
