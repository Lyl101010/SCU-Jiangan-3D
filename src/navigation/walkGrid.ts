import type {Point} from '../core/types'
import type {Ground} from './ground'

/** Two metres between cell centres. The outermost row on every side is
 * empty. The low four bits connect to E, SE, S, SW, in that order. The
 * high four bits are the walking cost, zero for an inaccessible cell. */
export const pitch=2,cols=1206,rows=778,count=cols*rows
export const west=-1216,north=-804
export const offsets=[1,cols+1,cols,cols-1,-1,-cols-1,-cols,1-cols]
export type Link=[number,number]
export type WalkData={version:1,cols:number,rows:number,links:Link[],bytes:string}
export function nodeX(i:number){return west+(i%cols)*pitch}
export function nodeZ(i:number){return north+Math.floor(i/cols)*pitch}
export function node(i:number):Point{return [nodeX(i),nodeZ(i)]}
export function cell(x:number,z:number){
  return Math.round((x-west)/pitch)+Math.round((z-north)/pitch)*cols
}
export function neighbor(grid:Uint8Array,i:number,d:number){
  const j=i+offsets[d]
  return ((d<4?grid[i]:grid[j])&(1<<(d&3)))!==0?j:-1
}

/** Same maximum stride and rise as walking, with no wall sliding. At an
 * overpass both ends have to be on the requested floor. */
export function clearLine(ground:Ground,x:number,z:number,from:number,u:number,v:number,to:number){
  const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-z)/.19))
  const dx=(u-x)/n,dz=(v-z)/n
  let floor=from
  for(let k=1;k<=n;k++){
    const y=ground.at(k===n?u:x+k*dx,k===n?v:z+k*dz,floor)
    if(y===null||Math.abs(y-floor)>.46)return false
    floor=y
  }
  return Math.abs(floor-to)<.001
}
