import type { Point, Polygon } from '../core/types'
import { Triangles } from '../core/geometry'
import { pavingLevel } from '../core/elevation'
import { first, step, rows, signedWidths } from '../../data/mingyuan-court.json'
import { officeFrame } from './mingyuanPlaza'

/** Individual pruning estimates. Reflect a subset of the atlas profiles
 * so the seven silhouettes don't all lean the same way. The mesh and
 * ground contact use the absolute width, independent of viewing angle. */
export function officeProfile(x:number,z:number){
  if(x<146||x>181||z<296||z>337)return
  const [u,v]=officeFrame.local([x,z])
  const row=rows.findIndex(r=>Math.abs(r-v)<.08)
  const j=Math.round((first-u)/step)
  if(row>=0&&Math.abs(first-u-j*step)<.08)return signedWidths[row][j]
}

/** Every ring comes from the actual hole in the paving. The centimetre
 * grid rounds each corner separately, so don't recompute it from a trunk.
 * The bottom meets the existing grass almost flush. */
export function officeCourt(plan:Polygon,slabs:Triangles,stone:Triangles,soil:Triangles) {
  slabs.face(plan,pavingLevel.plaza,0xf0eff1)
  for(const outer of plan.slice(1)){
    let u=0,v=0
    for(const [x,z] of outer){u+=x/outer.length;v+=z/outer.length}
    const inner=outer.map(([x,z]):Point=>[u+.834*(x-u),v+.834*(z-v)])
    const rim=[outer,inner]
    stone.face(rim,.082,0xadafa7)
    stone.sides(rim,.025,.082,0x807e73,.68)
    soil.face([inner],.026,0xa08456)
  }
}
