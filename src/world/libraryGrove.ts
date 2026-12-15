import group from '../../data/library-grove.json'
import edge from '../../data/library-grove-edges.json'

// The registry is keyed only by the rounded planting positions, so both
// the near mesh and the moving/far cards see the same individual widths.
const id=(x:number,z:number)=>Math.round(x*10)*100000+Math.round(z*10)
const widths=new Map([...group.east,...group.west].map(([x,z,,,width])=>[id(x,z),width]))
const wide=edge.broadleaf.filter(row=>row.length>4)
const oval=new Map(wide.map(([x,z,,,width])=>[id(x,z),width]))
const headings=new Map(wide.map(([x,z],i)=>[id(x,z),i%3]))
export const broadView=(x:number,z:number)=>headings.get(id(x,z))
export const broadYaw=(x:number,z:number)=>-1.946+(broadView(x,z)??0)*Math.PI*2/3
// Four cypress views above three broadleaf views in one optional atlas.
// The origin used by the texture unit is the bottom left corner.
export const broadHeight=256/(576+256)
export const broadWidth=(x:number,z:number)=>oval.get(id(x,z))
export const lakeWidth=(x:number,z:number)=>widths.get(id(x,z))
// Project the same branch graph into four headings. Stable for moving shots.
export const lakeView=(x:number,z:number)=>(Math.round(x*10)*3+Math.round(z*10))&3
export const lakeYaw=(x:number,z:number)=>-1.946+lakeView(x,z)*Math.PI*.5
export const clearFraction=.134
export const limeHeight=1.06

// Raise the lateral growth and keep the tree foot at its original height.
// The shared branch graph stores relative coordinates in 1/10000 heights.
export function lakeLimbs(limbs:number[]){
  return limbs.map((p,i)=>{
    const j=i%8
    if(j===1||j===4)return p===0?0:Math.round(p*(1-clearFraction)+10000*clearFraction)
    return j===6||j===7?Math.round(p*1.16):p
  })
}
export function lakeSprayHeight(h:number){
  return clearFraction+Math.max(0,h)*(1-clearFraction)
}

/** Alpha coverage for a ray hitting the front-facing tree card. */
export function lakeCoverage(x:number,y:number,alpha:(v:number)=>boolean){
  const raised=(y-clearFraction)/(1-clearFraction)
  if(raised<0)return Math.abs(x-.5)<.031-.007*y/clearFraction
  return alpha(raised)
}
