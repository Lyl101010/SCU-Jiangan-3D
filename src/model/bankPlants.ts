import {terraceBeds} from './terraceBeds'
import {inStair} from './libraryTerrace'
import {seeded} from '../core/geometry'
import type {Vec} from '../core/types'
import type {BankStrip} from './bankSurface'

// x, y, z, height, rotation, slope along the two horizontal axes,
// atlas cell, hue and optional seasonal palette. All positions come from the rendered triangles.
export type BankPlant=[number,number,number,number,number,number,number,number,number,number?]
const fringeDensity=[0,5,7,10,24,43,39,19,5,1.8,.95]

export function bankPlants({profile,sections}:BankStrip){
  const spots:BankPlant[]=[]
  if(profile.slot)return spots
  const rand=seeded(911+profile.seed*9349)
  const field=profile.seed===1
  const lookout=profile.seed===23||profile.seed===25
  function fill(a:Vec,b:Vec,c:Vec,row:number,open:boolean,edge=false){
    const [x,y,z]=a,bx=b[0]-x,by=b[1]-y,bz=b[2]-z,cx=c[0]-x,cy=c[1]-y,cz=c[2]-z
    const projected=bx*cz-cx*bz
    if(Math.abs(projected)<.002)return
    const dx=(by*cz-cy*bz)/projected,dz=(bx*cy-cx*by)/projected
    const steep=Math.hypot(dx,dz)
    if(steep>3.45)return
    // The steep banks on the sides of the stone terrace have a fringe
    // of sedges. Lose height and density on the walkable shoulder.
    const base=edge?fringeDensity[row]:
      row<3?3.8:row<6?2.24:open?1.83:.16
    const area=.5*Math.abs(projected)*Math.min(1.82,Math.hypot(1,steep))
    const count=Math.floor(area*base+rand())
    for(let j=0;j<count;j++){
      let u=rand(),v=rand()
      if(u+v>1){u=1-u;v=1-v}
      const X=x+bx*u+cx*v,Y=y+by*u+cy*v,Z=z+bz*u+cz*v
      const block=Math.sin(.46*X-.08*Z)+.82*Math.sin(.73*Z+.27*X)+.53*Math.cos(.81*X+1.11*Z)
      const patch=Math.max(0,Math.min(1,.44+block*.31))
      if(edge){
        const moss=.47+.19*Math.sin(3.02*X+.74*Z)+.18*Math.cos(3.74*Z)+.16*Math.sin(7.18*X-2.48*Z)
        const tuft=Math.min(1,Math.max(.06,patch*.46+moss*.75))
        if(rand()>.23+.79*tuft)continue
        const h=(row<3?.62:row<5?.447:row<7?.305:row<8?.218:.143)
          *(.59+.8*tuft)*(.64+.69*rand())
        // Include the bevel and allowance for wind at the ends of the rail.
        if(X> -362.166-h&&Z>53.49-h&&Z<64.91+h)continue
        const cell=row<4&&rand()<.11?3:rand()<.64?6:7
        spots.push([X,Y,Z,h,rand()*Math.PI,dx,dz,cell,.64*tuft+.36*rand()])
        continue
      }
      if(rand()>Math.min(1,(open?.55:.29)+patch*.71))continue
      const large=row<3,low=row>5
      const shrub=(open?patch>.68:patch>.81)&&rand()<(open?.4:.25)
      const cell=shrub?Math.floor(rand()*3):rand()<(open?.18:.04)?3:large&&rand()<.62?7:6
      const scale=(.65+.41*patch)*(.62+rand()*.68)
      const h=(shrub?.88:cell===3?.548:large?.616:low&&!open?.246:.432)*scale
      const hue=.31*rand()+.69*patch
      spots.push([X,Y,Z,h,rand()*Math.PI,dx,dz,cell,hue])
    }
  }
  for(let i=1;i<sections.length;i++){
    const prev=sections[i-1],row=sections[i]
    const open=field&&profile.rows[i][5]<112
    const top=lookout?11:open?10:8
    for(let j=1;j<top;j++){
      fill(prev[j],row[j],row[j+1],j,open,lookout)
      fill(prev[j],row[j+1],prev[j+1],j,open,lookout)
    }
  }
  // Continue a little way around the original corners without changing
  // any previously generated plants on the two long banks.
  if(profile.seed===22||profile.seed===26){
    const i=profile.seed===22?sections.length-1:1
    const a=sections[i-1],b=sections[i]
    for(let j=4;j<8;j++){
      fill(a[j],b[j],b[j+1],j,false,true)
      fill(a[j],b[j+1],a[j+1],j,false,true)
    }
  }
  if(!field)return spots
  const clear=spots.filter(([x,,z,h])=>!inStair(x,z,.12+.59*h))
  terraceBeds({profile,sections},clear)
  return clear
}
