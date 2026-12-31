import {seeded} from '../core/geometry'
import type {Campus,Vec} from '../core/types'
import {canalAxis} from './canalPlan'
import {avenue,history,type CausewayBlock} from './canalGardenPlan'
import type {BankPlant} from './bankPlants'
import type {Palm} from './palms'

export const potSoil=.634,hedgeSoil=.366
export const planterSize=1.604
const {potFront,potCentres}=history
export const pots=potCentres.flatMap((r,i)=>[-1,1].map(side=>{
  const x=side*(potFront+.5*planterSize)
  const seed=530+i*314+side*17
  const rand=seeded(seed)
  const cycad:Palm={root:avenue.p(x,potSoil,r),h:.697+.157*rand(),r:.828+.207*rand(),feather:true,seed,raised:.222}
  // Only this shorter, spreading specimen is seen straight on from the
  // bridge and in the oblique view of the corner. Keep the taller pair.
  if(side===1&&r===1.78){cycad.h=.699;cycad.r=.788;cycad.flatten=.53}
  return {side,r,x,cycad}
}))
export const hedges=potCentres.slice(1).flatMap((r,i)=>[-1,1].map(side=>{
  const p=potCentres[i]
  const x=side*(potFront+1.094)
  const length=r-p-planterSize
  const centre=.5*(r+p)
  const rand=seeded(2718+i*1991+side*37)
  const stems=Array.from({length:11},(_,j)=>{
    const along=centre+((j+.47+rand()*.122)/11-.5)*length
    const across=x+(rand()-.5)*.086
    const h=.943+.052*rand()
    return {across,along,h}
  })
  return {side,x,length,r:centre,stems}
}))

// The outline of each opening comes from the final centimetre geometry.
// Rooted grass stays inside the inset stone trim.
export function wellSprays(data:Campus,block:CausewayBlock){
  const rows:BankPlant[]=[]
  const rnd=seeded(19203+block.centre)
  for(const a of data.areas){
    if(a.id!=='canal-grove'&&a.id!=='canal-mouth')continue
    for(const pit of a.plan.slice(1)){
      const [u,v]=canalAxis.local([(pit[0][0]+pit[2][0])*.5,(pit[0][1]+pit[2][1])*.5])
      if(a.id==='canal-mouth'?block.from!==0:u<block.from||u>=block.to)continue
      for(let j=0;j<59;j++){
        const [x,z]=canalAxis.q(u+(rnd()-.5)*1.984,v+(rnd()-.5)*1.984)
        rows.push([x,.036,z,.094+.169*rnd(),rnd()*Math.PI,0,0,rnd()<.18?7:6,rnd(),7])
      }
    }
  }
  return rows
}

export function canalSprays(){
  const rows:BankPlant[]=[],rnd=seeded(417516)
  const place=([x,y,z]:Vec,size:number,k:number,tone:number,palette=7)=>{
    rows.push([x,y,z,size,rnd()*Math.PI,0,0,k,tone,palette])
  }
  for(const {r,x} of pots)for(let j=0;j<172;j++){
    const dx=(rnd()-.5)*1.337,dz=(rnd()-.5)*1.337
    if(dx*dx+dz*dz<.023)continue
    place(avenue.p(x+dx,potSoil,r+dz),.129+rnd()*.173,rnd()<.19?7:6,rnd()*.8)
  }
  for(const {r,x,length,stems} of hedges){
    for(let j=0;j<112;j++){
      const p=avenue.p(x+.645*(rnd()-.5),hedgeSoil,r+(length-.127)*(rnd()-.5))
      place(p,.089+.107*rnd(),6,rnd()*.7)
    }
    for(const {across,along,h} of stems){
      for(let j=0;j<39;j++){
        const a=j*2.4,y=rnd(),width=.135+.108*Math.sin(y*2.91)
        const pos=avenue.p(across+Math.sin(a)*width,h-.289+.387*y,along+Math.cos(a)*.229)
        place(pos,.1+.123*rnd(),Math.floor(3*rnd()),.084+.453*y+.286*rnd(),5)
      }
    }
  }
  return rows
}
