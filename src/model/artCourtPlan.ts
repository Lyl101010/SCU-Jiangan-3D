import type {Point,Polygon,Ring} from '../core/types'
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
