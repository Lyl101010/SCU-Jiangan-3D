import {seeded} from '../core/geometry'
import type {Vec} from '../core/types'
import spec from '../../data/east-entrance.json'
import type {Model} from './api'
import {gateFrame} from './axialPlan'
import type {Pass,Site} from './placeFrame'

const {greenery:g,wall:w}=spec
const {p}=gateFrame
const lawn=[0x426326,0x55702c,0x456328,0x587330,0x516928,0x698235]
export type Crown={
  u:number,v:number,ru:number,rv:number,base:number,top:number,spin:number,tone:number,
  zone:'inner'|'bay'|'flower'
}

function planting(){
  const random=seeded(50756)
  const [x,end,a,z]=g.inner
  const plants:Crown[]=[]
  for(const s of [-1,1]){
    // Plant in the strips between the frames. The heights of individual
    // shrubs and the silhouettes behind the wall are estimates.
    let l=w.end
    for(const [i,[r,next]] of [...w.bays,[w.tail,w.tail]].entries()){
      const count=Math.ceil((r-l)/1.68)
      for(let j=0;j<count;j++){
        const u=l+.39+(j+.5)*(r-l-.78)/count
        plants.push({u:u*s,v:60.14+.254*random(),ru:Math.min(1.22,(r-l)*.32),rv:1.07,
          base:w.bed-.04,top:g.heights[i]+(random()-.42)*.43,spin:random()*6.28,
          tone:Math.floor(random()*lawn.length),zone:'bay'})
      }
      l=next
    }
    for(let i=0;i<19;i++){
      const u=x+1.1+i*(end-x-2.2)/18
      const high=5.76+.94*random()+.48*Math.sin(u*.56+s)
      plants.push({u:s*u,v:(a+z)*.5+.17*(random()-.5),ru:1.62+random()*.65,rv:1.45,
        base:.13,top:high,spin:random()*6.28,tone:Math.floor(random()*4),zone:'inner'})
    }
  }
  for(const [u,v] of g.planters){
    plants.push({u,v,ru:.697,rv:.716,base:g.boxTop-.079,top:g.flowerTop,spin:random()*6.28,tone:2,zone:'flower'})
  }
  return plants
}
export const entryCrowns=planting()

/** Both the coarse opaque centre and the high-detail sprays use this
 * contour. The upper side rolls slightly over the bottom of each shrub. */
export function crownPoint(c:Crown,t:number,angle:number,core=false):Vec{
  const {u,v,ru,rv,spin,zone,base,top}=c
  const wide=zone!=='flower'
  const radial=Math.sin(.291+t*2.803)**(wide?.387:.612)
  const folds=.066*Math.sin(5*angle+spin+t)+.046*Math.sin(7*angle-2*t)
  const r=radial*((core?.927:1)+folds)
  const drift=wide?.154:.019
  return [u+ru*r*Math.cos(angle)+drift*t*Math.cos(spin),
    base+(top-base)*t+drift*.71*Math.cos(spin-angle*3)*Math.sin(t*Math.PI),
    v+rv*r*Math.sin(angle)+drift*t*Math.sin(spin)]
}

function crown(m:Model,c:Crown,detail:boolean){
  const n=detail?10:6
  const levels=detail?[0,.16,.42,.75,.901,.976,1]:[0,.41,.907,1]
  const point=(t:number,j:number)=>p(...crownPoint(c,t,c.spin+j*(Math.PI*2/n),true))
  for(let k=1;k<levels.length;k++){
    const a=levels[k-1],b=levels[k]
    const tint=b<.4?0x344824:b<=.75&&c.zone==='inner'?0x3f552b:lawn[c.tone]
    for(let j=0;j<n;j++){
      const tint2=detail&&j%3===2&&a>.44?lawn[(c.tone+1)%lawn.length]:tint
      m.quad(point(a,j),point(b,j),point(b,j+1),point(a,j+1),tint2,'foliage')
    }
  }
  for(let j=1;j<n-2;j+=2)m.quad(point(1,0),point(1,j),point(1,j+1),point(1,j+2),lawn[c.tone],'foliage')
}

/** Short upright stems with sprays of drooping, folded leaflets. */
function leaves(m:Model,c:Crown){
  const rng=seeded(46649+Math.round((60+c.u)*233))
  const front=c.zone==='bay'
  const dir=front?1:-1
  for(let i=0;i<4;i++){
    const u=c.u+(rng()-.5)*c.ru*1.17
    const v=c.v+dir*(c.rv-.32+rng()*.22)
    const top=c.base+(front?c.top-c.base:3.27)*(.42+i*.149)+rng()*.28
    m.beam(p(u-.072,c.base,v-.24*dir),p(u,top,v),.046,.051,0x6b522f,'wood')
    for(let j=0;j<13;j++){
      const spin=2.39884*j+c.spin+i*1.071
      const dx=Math.cos(spin),dz=Math.sin(spin)
      const teal=[0x385226,0x697a25,0x899a28,0x425b1e,0x57712b]
      const len=(front?.391:.611)+.27*rng(),angle=.21+.98*j/13
      const leaf=(k:number,l:number,b:number):Vec=>{
        const ahead=k*len*Math.cos(angle)
        const y=top+k*len*Math.sin(angle)-Math.pow(k,2.54)*len*.69+b
        return p(u+ahead*dx-l*dz,y,v+ahead*dz+l*dx)
      }
      const width=(.026+.051*rng())*(front?1:1.43)
      const colour=teal[Math.floor(rng()*teal.length)]
      const start=leaf(.016,0,0),tip=leaf(1,0,0)
      m.quad(start,leaf(.43,width,.036),leaf(.776,width*.69,.032),tip,colour,'foliage')
      m.quad(start,tip,leaf(.76,-width*.46,.039),leaf(.46,-width,.071),colour,'foliage')
    }
  }
}

function flowers(m:Model,c:Crown,detail:boolean){
  const rng=seeded(c.u>0?31509:10593)
  for(let j=0;j<(detail?131:24);j++){
    const a=j*2.39996+c.spin
    const [u,y,v]=crownPoint(c,.514+.463*rng(),a)
    const r=(.016+.029*rng())*(detail?1:1.98)
    const h=y+.025+.064*rng()
    const shade=[0xffcc0d,0xe8a621,0xffdc3c,0xffb613,0xffdf51][Math.floor(5*rng())]
    // Offset the yellow clusters from the darker foliage below.
    m.quad(p(u-r,h-.85*r,v),p(u+r,h-.79*r,v+.36*r),p(u+r*.92,h+.71*r,v),p(u-.85*r,h+.63*r,v-.38*r),shade,'foliage')
    m.quad(p(u,h-.72*r,v-r),p(u,h-.67*r,v+r),p(u+.68*r,h+.43*r,v+.87*r),p(u+.55*r,h+.68*r,v-.81*r),shade,'foliage')
    if(!detail)continue
    m.quad(p(u-r,h,v+r),p(u+.71*r,h+.69*r,v+r),p(u+.84*r,h+.63*r,v-r),p(u-r*.81,h,v-r),0xfcdc26,'foliage')
  }
}

export function entryGarden(pass:Pass,f:Site){
  const {box,volume}=f
  const [l,r,a,z]=g.inner
  for(const s of [-1,1]){
    box(s*(l+r)*.5,.099,(a+z)*.5,r-l,.212,z-a,0x495329,'foliage',true)
    volume(s*(l+r)*.5,(a+z)*.5,r-l,z-a,.211,5.74)
  }
  for(const [u,v] of g.planters){
    const w=g.boxWidth,t=g.boxTop
    box(u,(t+spec.paving)/2,v,w,t-spec.paving,w,0xae503e,'plaster',true)
    volume(u,v,w-.2,w-.2,t,t+.63)
    if(!pass.detail||!pass.m)continue
    for(const y of [.26,t-.09])box(u,y,v,w+.074,.11,w+.074,0xba5c49,'plaster')
    for(const s of [-1,1])for(let i=0;i<12;i++){
      const dx=((i+.5)/12-.5)*w,offset=s*(w/2+.008)
      box(u+dx,.644,v+offset,.015,.658,.022,0x833628,'metal')
      box(u+offset,.644,v+dx,.022,.658,.015,0x833628,'metal')
    }
    box(u,t+.011,v,w-.066,.044,w-.066,0x51422c,'foliage')
  }
  for(const [i,c] of entryCrowns.entries()){
    if(c.zone==='bay')volume(c.u,c.v,c.ru*1.87,c.rv*1.69,w.bed,c.top)
    if(!pass.m)continue
    crown(pass.m,c,pass.detail)
    if(c.zone==='flower')flowers(pass.m,c,pass.detail)
    else if(pass.detail&&(c.zone==='bay'||i%4===0||Math.abs(c.u)<16))leaves(pass.m,c)
  }
}
