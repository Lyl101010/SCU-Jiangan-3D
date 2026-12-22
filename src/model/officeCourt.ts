import type { Point, Polygon } from '../core/types'
import { Triangles } from '../core/geometry'
import { pavingLevel } from '../core/elevation'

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
