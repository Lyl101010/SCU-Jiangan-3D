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

/** At most a walking stride, using the same rise limit and no wall sliding. At an
 * overpass both ends have to be on the requested floor. */
export function clearLine(ground:Ground,x:number,z:number,from:number,u:number,v:number,to:number,room=0){
  const length=Math.hypot(u-x,v-z)
  // Odd samples are centred between the even ones in both directions.
  // Probe both sides too, so a grazing line cannot clip the tip of a
  // fence or post between two consecutive visits to the centreline.
  const n=room?2*Math.max(1,Math.ceil(length/.38)):Math.max(1,Math.ceil(length/.075))
  const dx=(u-x)/n,dz=(v-z)/n
  const sx=room*(v-z)/(length||1),sz=room*(x-u)/(length||1)
  let floor=from
  for(let k=1;k<=n;k++){
    const y=ground.at(k===n?u:x+k*dx,k===n?v:z+k*dz,floor)
    if(y===null||Math.abs(y-floor)>.46)return false
    if(room&&(k&1)){
      const a=x+k*dx,b=z+k*dz
      const left=ground.at(a+sx,b+sz,y),right=ground.at(a-sx,b-sz,y)
      if(left===null||right===null||Math.abs(left-y)>.46||Math.abs(right-y)>.46)return false
    }
    floor=y
  }
  return Math.abs(floor-to)<.001
}
