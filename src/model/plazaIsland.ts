import type {Campus,Polygon,Ring} from '../core/types'
import type {Triangles} from '../core/geometry'

export const roadGrade={drive:.045,shoulder:.075} as const

/** The lawn is a mapped polygon. Use its area centroid and mean radius
 * both for the low stone edge and for the profile across the drive. */
export function islandProfile(data:Campus) {
  const ring=data.areas.find(a=>a.id==='grass-circle')?.plan[0]
  if(!ring)return
  let area=0,x=0,z=0
  for(let i=0;i<ring.length;i++){
    const [u,v]=ring[i],[e,n]=ring[(i+1)%ring.length],w=u*n-e*v
    x+=(u+e)*w
    z+=(v+n)*w
    area+=w
  }
  if(Math.abs(area)<1)return
  x/=3*area
  z/=3*area
  const radius=ring.reduce((acc,[u,v])=>acc+Math.hypot(x-u,z-v),0)/ring.length
  return {x,z,radius}
}

export function islandShoulder(data:Campus,profile:NonNullable<ReturnType<typeof islandProfile>>):Polygon|undefined {
  const {x,z,radius}=profile
  // Reuse the exact road hole. The inner cut is 7 cm under
  // the sloping lip so neither the 80 nor 176 sector border leaves gaps.
  const shoulder=data.areas.filter(a=>a.layer==='road').flatMap(a=>a.plan.slice(1)).find(r=>
    r.length>=8&&r.every(([u,v])=>Math.abs(Math.hypot(u-x,v-z)-radius-4.5)<1))
  if(!shoulder)return
  const cut:Ring=Array.from({length:96},(_,i)=>{
    const a=Math.PI*i/48,r=radius+1.36
    return [x+r*Math.cos(a),z+r*Math.sin(a)]
  })
  return [shoulder,cut]
}

/** Insert a 48 cm return into the existing road triangles. The top
 * reuses the exact mapped hole. Extending just the render cut lets the
 * drop meet the drive at the same XYZ without any vertical slivers.
 * The underlying walking and road polygons stay unchanged. */
export function gradeShoulder(mesh:Triangles,plan:Polygon,profile:NonNullable<ReturnType<typeof islandProfile>>,
  shoulder:Polygon,height:number,colour:number){
  const {x,z}=profile
  const edge=shoulder[0]
  const foot:Ring=edge.map(([a,b])=>{
    const k=.48/Math.hypot(a-x,b-z)
    return [a+(a-x)*k,b+(b-z)*k]
  })
  mesh.face(plan.map(r=>r===edge?foot:r),height,colour)
  mesh.face(shoulder,roadGrade.shoulder,colour)
  const start=mesh.positions.length
  // Triangles.face keeps the original ring order and world-space UVs.
  mesh.face([foot,edge],height,colour)
  for(let i=start+3*foot.length+1;i<mesh.positions.length;i+=3)mesh.positions[i]=roadGrade.shoulder
}
