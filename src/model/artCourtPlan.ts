import type {Point,Polygon,Ring} from '../core/types'
import {insideRing} from '../core/geometry'
import {plan} from '../../data/art-forecourt.json'

export const {datum,curve,lamp,walkLeft,walkRight}=plan
export const hedge=plan.hedge as Ring
export const displaySteps=32
export function screenAt(t:number){
  const u=1-t,[a,b,c,d]=curve
  const v=(axis:number)=>a[axis]*u**3+3*b[axis]*t*u*u+3*c[axis]*t*t*u+d[axis]*t**3
  const tangent=(i:number)=>(b[i]-a[i])*u*u+2*(c[i]-b[i])*t*u+(d[i]-c[i])*t*t
  const dx=tangent(0),dz=tangent(1),n=Math.hypot(dx,dz)
  return {x:v(0),z:v(1),h:v(2),nx:dz/n,nz:-dx/n}
}
// The lowest observed corner is 7 pixels inside the frame. The
// top edge is still visible at the left border, so continue by two
// short segments into the shaded end next to the gallery.
export const stations=Array.from({length:displaySteps+3},(_,i)=>screenAt((i-2)/displaySteps))
const bed=(inset:number):Polygon=>[[...stations.map(({x,z,nx,nz}):Point=>[x+nx*inset,z+nz*inset]),
  [-548.79,183.26],[-549.63,180.73],[-552.4,179.2]]]
export const display=bed(0),border=bed(.055)

export const garden:Polygon=[[...hedge,[-549.15,220.92],[-549.28,206.71],[-549.78,197.73],
  [-549.92,191.39],[-550.65,189.58],[-552.42,188.22],[-557.46,187.75],
  [-557.96,186.64],[-557.6,185.36]]]
export const post:Polygon=[[[lamp[0]-.076,lamp[1]-.076],[lamp[0]+.076,lamp[1]-.076],
  [lamp[0]+.076,lamp[1]+.076],[lamp[0]-.076,lamp[1]+.076]]]

// Along the gallery path the plateau meets the original field without
// an exposed vertical edge. The last station returns to the stone bed.
export const upperVerge:Ring=[walkRight[1] as Point,[-583.88,188.43],[-580.26,191.63],
  [-574.42,191.83],[-568.24,190.66],[-562.67,189.43],[-557.47,189.65],
  [-553.29,190.37],[-550.18,194.47],[-549.58,203.76],[-549.09,219.73],[-548.27,219.77]]
export const lowerVerge:Ring=[[-586.12,186.65],[-585.16,189.12],[-581.58,193.96],
  [-574.78,194.67],[-567.78,193.28],[-562.59,191.92],[-558.15,191.62],
  [-554.79,192.36],[-552.27,195.47],[-551.84,204.15],[-550.72,220.81],[-548.79,220.82]]
export const raisedGrass:Ring=[...walkRight.slice(1) as Ring,[-557,185.68],
  [-557.46,186.97],[-552.26,188.2],[-548.93,188.04],[-547.76,220.5],
  ...upperVerge.slice(1).reverse()]
export const turf=.125,buried=-.015

// Quad vertices follow the same diagonal as Triangles.quad. Each
// outer edge is buried by 15 mm so the two meshes only touch on a line.
export const verge=upperVerge.slice(1).map((u,i)=>
  [lowerVerge[i],lowerVerge[i+1],u,upperVerge[i]] as const)
const grades=verge.flatMap(([a,b,c,d])=>{
  const panel=([x,z]:Point,[u,v]:Point,[s,t]:Point,upper:boolean)=>{
    const ux=u-x,uz=v-z,sx=s-x,sz=t-z
    const det=ux*sz-uz*sx
    return (i:number,j:number)=>{
      const dx=i-x,dz=j-z
      const f=(dx*sz-dz*sx)/det,g=(ux*dz-uz*dx)/det
      if(f< -1e-8||g< -1e-8||f+g>1.00000001)return
      return Math.max(0,buried+(turf-buried)*(g+(upper?f:0)))
    }
  }
  return [panel(a,b,c,false),panel(a,c,d,true)]
})
export function galleryGrade(x:number,z:number){
  if(x< -586.13||x> -547.75||z<184||z>220.82)return
  if(insideRing([x,z],raisedGrass))return turf
  for(const grade of grades){
    const y=grade(x,z)
    if(y!==undefined)return y
  }
}
