/** Horizontal coordinates are [east, south] in metres. Y is up. Rings do not repeat the closing vertex. */
export type Point = [number,number]
// Rectangular bounds, or four independent UV pairs for a skewed plate.
export type QuadUV = [number,number,number,number] | [number,number,number,number,number,number,number,number]
export type Ring = Point[]
export type Polygon = Ring[]
export type Vec = [number,number,number]
/** Upright lettering in XY (false), facing west (true), or in a rigid local frame. */
export type LetterPlane = boolean | ((u:number,y:number,v:number)=>Vec)
export type Layer = 'campus'|'grass'|'water'|'wood'|'paving'|'sport'|'curb'|'road'|'path'|'bridge'|'plaza'|'pool'|'track'|'bank'
export type Category = '教学科研'|'图书文博'|'生活服务'|'体育运动'|'校园风光'|'行政办公'
export interface Building {
  id: string
  name: string
  aliases: string[]
  kind: string
  category: Category
  center: Point
  plan: Polygon
  /** Photo-derived West 6 return. Original ring vertices 4 and 5 remain in plan. */
  lowWing?:{ring:Ring;height:number}
  height: number
  floors: number
  evidence: string
  certainty: 'crosscheck'|'group'|'inferred'|'unnamed'
}
export interface Area {
  id:string
  plan:Polygon
  layer:Layer
  /** Exposed river inside the mapped outline. Corresponding vertices. */
  channel?:Ring
  /** Material cut on a continuous bridge deck. Navigation uses the whole plan. */
  deck?:{road:Polygon[];stone:Polygon[];way?:string}
}
export interface Way { id:string; name:string; path:Ring; width:number; bridge:boolean; side:boolean }
export interface BankProfile {
  slot?:boolean
  zone:'library'|'island'|'canal'
  seed:number
  rows:[x:number,z:number,inlandX:number,inlandZ:number,rise:number,along:number,width:number][]
}
export interface Campus {
  banks:BankProfile[]
  buildings:Building[]
  areas:Area[]
  ways:Way[]
  paint:[number,number,number,number,number][]
}
export type Quality = 'low'|'medium'|'high'
export type Season = 'summer'|'autumn'
export const skies=['sunny','overcast','rain','dawn','afternoon','golden','dusk','night'] as const
export type Weather = typeof skies[number]
