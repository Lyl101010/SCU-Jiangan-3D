import {seeded} from '../core/geometry'
import {shoulder} from './libraryUpper'
import {inStair} from './libraryTerrace'
import type {BankPlant} from './bankPlants'
import type {BankStrip} from './bankSurface'

/** Distances along the actual polyline, not a straight east-west border.
 * Centres and visible heights estimated from SCU 40394. Species unknown.
 * Type 1 is a dark tussock, 2 a reed stand and 3 the shorter dry fringe. */
const clumps=[
  // centre, half-length, height, density per metre, type
  [243.62,1.36,.96,7,1],
  [238.24,2.29,2.02,11,1],[235.4,2.2,2.31,11,1],
  [229.16,1.28,1.29,8,1],
  [204.66,1.95,1.89,11,1],[201.11,2,2.44,12,1],
  [198.94,2.17,2.34,11,1],[196.33,2.97,2.15,12,1],
  [188.18,6.71,1.79,9,2],[180.26,5.29,1.63,10,2],
  [210.3,39.01,.389,6.2,3]
]

/** Place each root in the same triangle as bankMesh and shoreHeight.
 * The first coordinate runs along the shore, the second goes inland. */
export function terraceBeds({profile,sections}:BankStrip,plants:BankPlant[]){
  if(profile.seed!==1)return
  const rand=seeded(31789)
  for(const [centre,radius,height,density,kind] of clumps){
    const n=Math.round(2*radius*density)
    for(let k=0;k<n;k++){
      const side=2*(k+rand())/n-1
      const t=centre+radius*side
      const i=profile.rows.findIndex(r=>r[5]>=t)-1
      const a=sections[i],b=sections[i+1]
      const u=(t-profile.rows[i][5])/(profile.rows[i+1][5]-profile.rows[i][5])
      const depth=rand()
      const shore=kind===3?1.06+depth*1.28:1.28+depth*1.64
      const j=Math.floor(shore),v=shore-j
      const l=a[j],r=b[j+1],m=u>v?b[j]:a[j+1]
      const interp=(axis:number)=>l[axis]*(1-Math.max(u,v))+r[axis]*Math.min(u,v)+m[axis]*Math.abs(u-v)
      const x=interp(0),y=interp(1),z=interp(2)
      const taper=kind===1?Math.sqrt(1-.79*side*side):1
      const variation=.921+.082*Math.sin(t*1.97)+.066*Math.sin(t*3.7)
      const h=height*variation*taper*(.773+.427*rand())*(kind===3?1:.864+.187*depth)
      const hue=rand()
      const cell=kind===2?(hue>.82?3:7):kind===3?(hue>.63?7:6):hue<.57?Math.floor(rand()*3):7
      if(!inStair(x,z,.13+h*.55))plants.push([x,y,z,h,rand()*Math.PI,0,0,cell,hue,kind])
    }
  }
}

/** Lower ornamental drifts soften the return to the grass. The exact
 * triangle heights include the original shoulder wherever it comes up
 * through the outside corners of the added ground. */
export function shoulderBeds(height:(x:number,z:number)=>number|undefined){
  const spots:BankPlant[]=[]
  const rand=seeded(51668)
  for(const side of [-1,1])for(let i=0;i<292;i++){
    const t=rand(),s=rand(),[x,,z]=shoulder(side,t,s)
    const y=height(x,z)
    if(y===undefined)continue
    const mass=Math.cos(12*t+2*s+side)+.67*Math.sin(18*s+t)+.64*Math.cos(18*t-7*s)
    const shrub=(s>.446&&t<.32||s>.61&&mass>.61)&&t<.84
    const h=shrub?.32+.12*mass+.38*rand():.105+.264*rand()
    if(s*4.1<h*.82+.125||s>.852&&shrub||t>.93)continue
    spots.push([x,y,z,h,rand()*Math.PI,0,0,shrub?Math.floor(rand()*3):6,rand(),shrub?1:0])
  }
  return spots
}
