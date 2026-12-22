import type {Point,Polygon,Vec} from '../core/types'
import {pavingLevel} from '../core/elevation'
import {frame,type Model,type Surface} from './api'
import {arenaYaw,stadium} from './arenaPlan'
import {swimFrame,swimYaw} from './swimPlan'

// The two masts are 73 m apart. The three photo measurements and the
// shared-dimension assumption are in scripts/geo/fit_sports_lamps.py.
const base=pavingLevel.plaza
const arm=base+9.09,cap=arm+.97,tip=cap+.53
const reach=.97,lean=.344
const sin=Math.sin(lean),cos=Math.cos(lean)
function mast(site:typeof stadium,yaw:number,u:number,v:number,phase:number){
  const foot=site.q(u,v)
  const [x,z]=foot
  const circle=(r:number):Polygon=>[Array.from({length:12},(_,i)=>{
    const t=Math.PI*i/6
    return [x+r*Math.cos(t),z+r*Math.sin(t)] as Point
  })]
  const heads=Array.from({length:4},(_,i)=>{
    const azimuth=phase-yaw+i*Math.PI/2
    const radial=(r:number,y:number):Vec=>[x+r*Math.cos(azimuth),arm+y,z+r*Math.sin(azimuth)]
    const at=(height:number,r:number,angle:number):Vec=>{
      const s=r*Math.sin(angle),a=r*Math.cos(angle)
      const [px,py,pz]=radial(reach+sin*height+cos*a,sin*a-cos*height)
      return [px-s*Math.sin(azimuth),py,pz+s*Math.cos(azimuth)]
    }
    return {radial,at}
  })
  const throwDistance=reach+(arm-base)*Math.tan(lean)
  return {foot,throwDistance,local:[u,v] as Point,phase,heads,stand:circle(.236),crown:circle(1.31),
    bulbs:heads.map(({at})=>at(.332,0,0))}
}
export const sportsMasts={
  arena:mast(stadium,arenaYaw,-19.90,61.30,.909),
  aquatic:mast(swimFrame,swimYaw,-6.21,38.41,.754)
}

type Pole=typeof sportsMasts.arena

export function sportsMastVolumes(light:Pole,add:(area:Polygon,low:number,high:number)=>void){
  add(light.stand,0,tip)
  add(light.crown,arm-.4,arm+.41)
}

// Four cylindrical lights tilt away from the pole. Recess the luminous
// disc inside a lip so an observer above the forecourt sees the cap.
function housing(m:Model,head:Pole['heads'][number],detail:boolean){
  const n=detail?12:6
  const ring=(h:number,r:number)=>Array.from({length:n},(_,i)=>head.at(h,r,i*2*Math.PI/n))
  const band=(a:Vec[],b:Vec[],paint:number)=>{
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      m.quad(a[i],a[j],b[j],b[i],paint,'metal')
    }
  }
  const disk=(h:number,points:Vec[],paint:number,skin:Surface)=>{
    const centre=head.at(h,0,0)
    for(let i=0;i<n;i+=2)m.quad(centre,points[i],points[i+1],points[(i+2)%n],paint,skin)
  }
  const rim=ring(.318,.214),back=ring(-.312,.194)
  band(back,detail?ring(.274,.211):rim,0x778492)
  disk(-.312,[...back].reverse(),0x58636b,'metal')
  if(!detail){
    disk(.318,rim,0xf5eee2,'opal')
    return
  }
  const lip=ring(.318,.176),lens=ring(.288,.174)
  band(ring(.274,.211),rim,0x384859)
  band(rim,lip,0x2e3d45)
  band(lip,lens,0x536068)
  disk(.288,lens,0xf2e7d5,'opal')
}

export function sportsMast(m:Model,light:Pole,detail:boolean){
  const [x,z]=light.foot
  const shaft=(lo:number,hi:number,r:number,top:number,tone:number,skin:Surface='metal')=>
    m.cylinder([x,(lo+hi)*.5,z],r,hi-lo,tone,skin,top,detail?12:6)
  shaft(base-.016,base+.084,.236,.228,0x535e63)
  shaft(base+.082,arm+.06,.138,.072,0xa2acaf)
  shaft(arm-.194,arm+.155,.128,.125,0x495768)
  shaft(arm+.144,cap,.059,.046,0x778995)
  shaft(cap-.233,cap,.439,.246,0x88949d)
  shaft(cap-.263,cap-.229,.435,.438,0x354756)
  shaft(cap-.284,cap-.262,.375,.375,0xf5eed9,'opal')
  shaft(cap,tip,.027,.012,0x586878)
  if(detail){
    shaft(base+.081,base+.61,.164,.151,0x8c959b)
    shaft(base+.582,base+.63,.157,.156,0x646f74)
    const hoop=(i:number):Vec=>[x+.472*Math.cos(i*Math.PI/8),arm-.008,z+.472*Math.sin(i*Math.PI/8)]
    for(let i=0;i<16;i++)m.beam(hoop(i),hoop(i+1),.048,.058,0x455260)
  }
  for(const head of light.heads){
    m.beam(head.radial(.075,0),head.radial(.843,0),.084,.082,0x435264)
    if(detail){
      m.beam(head.radial(.128,-.136),head.radial(.543,0),.041,.052,0x4e5864)
      m.beam(head.radial(.408,-.071),head.radial(.809,-.071),.057,.032,0x394958)
    }
    housing(m,head,detail)
  }
}
