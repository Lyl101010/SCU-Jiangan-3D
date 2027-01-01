import type { Polygon, QuadUV, Vec, Point, LetterPlane } from '../core/types'
export type Surface = 'stone'|'folio'|'cutStone'|'gateAshlar'|'ashlar'|'artStone'|'artTile'|'artGlass'|'labGlass'|'skylight'|'foyerGlass'|'atriumGlass'|'linkGlass'|'linkFinish'|'linkSleeve'|'cafeGlass'|'hall'|'marketPaving'|'youthPaving'|'glass'|'metal'|'metalLouvre'|'lit'|'plaster'|'labRoof'|'roof'|'paving'|'opal'|'courtVent'|'courtGlass'|'westGlass'|'eastGlass'|'thirdGlass'|'fanPanel'|'eastPanel'|'towerScreen'|'residenceTile'|'facingPanel'|'mosaic'|'brick'|'wood'|'darkGlass'|'grass'|'artPrint'|'canalPrint'|'artLeaf'|'foliage'|'tile'|'asphalt'
/**
 * All inputs use absolute metres X east, Y up, Z south.
 * Colors are sRGB hex numbers. yaw is Three.js rotation about Y in radians.
 * A box's width follows (cos(yaw),0,-sin(yaw)), depth follows (sin(yaw),0,cos(yaw)).
 * prism() extrudes a horizontal footprint with holes. Winding is normalized internally.
 * A zero height emits only the horizontal top face.
 * A quad is drawn double-sided. Its normal follows (b-a) cross (c-a). Prefer outward order.
 * Optional UVs use [left, bottom, right, top] bounds or [uA,vA,...,uD,vD] pairs.
 * Optional shade multiplies the linear colour at each corner in order.
 * sign() uses a transparent-background text panel whose normal is (sin(yaw),0,cos(yaw)).
 * Width, height and depth are full sizes. Cylinder axis is Y. 'lit' gains a warm glow at night.
 */
export interface Model {
  box(pos:Vec, size:Vec, color:number, yaw?:number, surface?:Surface):void
  /** Profile in XY with front at Z. Pass true for ZY facing west or supply a local frame. */
  upright?(profile:Polygon,front:number,depth:number,color:number,edge:number,faceLight?:Vec,plane?:LetterPlane):void
  prism(plan:Polygon, base:number, height:number, color:number, surface?:Surface):void
  /** With smooth=true, neighbours share the same point objects, UVs and tint. */
  quad(a:Vec,b:Vec,c:Vec,d:Vec,color:number,surface?:Surface,uv?:QuadUV,shade?:[number,number,number,number],smooth?:boolean):void
  cylinder(pos:Vec, radius:number, height:number, color:number, surface?:Surface, topRadius?:number, segments?:number):void
  beam(a:Vec,b:Vec,width:number,height:number,color:number,surface?:Surface,part?:'guard'):void
  /** lamp adds fixture light. A shared sign occupies the same plane in both levels of detail. */
  sign(text:string, pos:Vec, width:number, height:number, yaw:number, color:number, family?:string, tilt?:number, lamp?:number, relief?:boolean, shared?:boolean):void
}
/** Right-handed local frame with +X across, +Z facing the viewer. */
export function frame([x,z]:Point, yaw:number) {
  const c=Math.cos(yaw), s=Math.sin(yaw)
  const p=(u:number,y:number,v:number):Vec=>[x+u*c+v*s,y,z+v*c-u*s]
  const q=(u:number,v:number):Point=>[x+u*c+v*s,z+v*c-u*s]
  const local=([e,n]:Point):Point=>[(e-x)*c-(n-z)*s,(n-z)*c+(e-x)*s]
  return {p,q,local}
}
