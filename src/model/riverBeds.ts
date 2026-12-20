import type {Campus,Point,Vec} from '../core/types'
import {gradeAt,type Grades} from '../core/grades'
import {seeded} from '../core/geometry'
import {frame} from './api'
import type {Pass} from './placeFrame'
import type {BankPlant} from './bankPlants'
import {riverSite,along,firstPost,type Reach} from './riverPlan'
import garden from '../../data/river-garden.json'

const green=[0x485f27,0x708a31,0x536e31,0x738637,0x556e21]
const stem=[0x364825,0x415825,0x394d21,0x55611e,0x485a21]
function level(grid:Grades,[x,z]:Point){
  const h=gradeAt(grid,x,z)
  if(h===undefined)throw Error('Shrub outside graded bank '+[x,z])
  return h
}
const extent=(v:number)=>Math.sqrt(Math.max(0,1-Math.pow(Math.max(0,(v-.272)/.728),2.6)))

/** Broken rows with lawn between. The skirt follows the slope, while
 * the crown is trimmed closer to horizontal. Keep these dark interiors
 * when fine leaves are culled on lower tiers and in the mirror pass. */
export function riverBeds(pass:Pass,data:Campus){
  const grid=riverSite(data).walkable
  for(const [i,[x,z,yaw,r,d,h]] of garden.beds.entries()){
    const {q}=frame([x,z],yaw),base=level(grid,[x,z])
    const edge=(j:number,n:number,w:number)=>{
      const a=Math.PI*2*j/n
      return q(w*r*Math.cos(a),-w*d*Math.sin(a))
    }
    pass.obstacles?.push([Array.from({length:10},(_,k)=>edge(k,10,.905))])
    if(!pass.m)continue
    const count=pass.detail?11:7
    const rnd=seeded(1313+311*i)
    let prev:Vec[]=[]
    for(const f of pass.detail?[0,.34,.71,.923,1]:[0,.631,1]){
      const top=f>.8
      const row=Array.from({length:count},(_,j):Vec=>{
        const p=edge(j,count,extent(f)*(.869+.115*rnd()))
        return [p[0],(1-f)*level(grid,p)+f*base+(f===0?-.057:h*f*.94),p[1]]
      })
      if(prev.length)for(let j=0;j<count;j++){
        const k=(j+1)%count,slot=i%green.length
        const tint=f<.4?stem[slot]:top?green[slot]:green[(slot+(j%4===2?2:0))%5]
        pass.m.quad(prev[j],prev[k],row[k],row[j],tint,'foliage')
      }
      prev=row
    }
  }
}

/** Wrapping branch sprays and clumps of low grass follow the same
 * estimated alignment and slope as the underlying hedge. */
export function riverSprays(data:Campus,reach:Reach):BankPlant[]{
  const plants:BankPlant[]=[],{walk:w,north}=reach
  const grid=riverSite(data).walkable,rnd=seeded(north?1905:2709)
  for(const [i,[x,z,yaw,r,d,h]] of garden.beds.entries()){
    // Local direction is tangent to the nearer of the two paved edges.
    let local=false
    for(const post of w.posts)if(Math.hypot(x-post.p[0],z-post.p[1])<11.2){local=true;break}
    if(!local)continue
    const {q}=frame([x,z],yaw),base=level(grid,[x,z])
    const n=Math.ceil(79*d*r+43*(r+d)*h),hue=[.31,.854,.46,.72,.56][i%5]
    for(let j=0;j<n;j++){
      // The broad top needs more cover than an equal-height sampling
      // would give it. Step down the sides with a golden-angle turn.
      const a=j*2.399963,v=.09+.91*Math.sqrt((j+rnd())/n)
      const span=extent(v)*(.933+.091*rnd())
      const p=q(span*r*Math.cos(a),-span*d*Math.sin(a))
      const floor=level(grid,p)
      const size=.289-.086*v+.207*rnd()
      const y=Math.max(floor-.016,floor*(1-v)+(base+h)*v-size*.61)
      plants.push([p[0],y,p[1],size,a-yaw+.76*rnd(),0,0,Math.floor(3*rnd()),hue*(.25+.74*v),5])
    }
  }
  // Small groups well behind the walkway, leaving the field open.
  for(let i=0;i<46;i++){
    const mid=.45+rnd()*(w.length-.9),j=1.08+2.42*rnd()
    for(let k=0;k<14;k++){
      const p=along(w,mid+.952*(rnd()-.5),j+.54*(rnd()-.5)).p
      const y=level(grid,p)
      const dx=(level(grid,[p[0]+.031,p[1]])-y)/.031
      const dz=(level(grid,[p[0],p[1]+.031])-y)/.031
      plants.push([p[0],y,p[1],.092+.193*rnd(),3.14*rnd(),dx,dz,rnd()<.27?7:6,rnd(),0])
    }
  }
  // Vegetation at some joints. Place roots on the battered wall or at
  // its lower seam. Do not cover every post or scatter plants into water.
  for(let i=0;i<w.posts.length;i++){
    const s=firstPost+i*w.pitch
    if(i>3&&rnd()>.413)continue
    const count=5+Math.floor(16*rnd()),high=i<=3||rnd()<.34
    for(let k=0;k<count;k++){
      const r=high?.08+.904*rnd():.8+.193*rnd()
      const {p,yaw}=along(w,s+(rnd()-.5)*.69,6+r)
      const [x,z]=p
      plants.push([x,-.821-.47*r,z,.094+.31*rnd(),-yaw+.3*(rnd()-.5),0,0,
        rnd()<.74?Math.floor(3*rnd()):7,.27+rnd()*.54,6])
    }
  }
  return plants
}
