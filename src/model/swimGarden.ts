import type { Model } from './api'
import { swimFrame,swimYaw,swimBeds,stairBed,border,lawn,approachBeds,arcadeBeds,type Bed } from './swimPlan'
import { seeded } from '../core/geometry'
import type { Vec } from '../core/types'

const {p}=swimFrame
const soil=.198
export type Crown={
  x:number;v:number;rx:number;rz:number;base:number;top:number;tint:number;tree:boolean
}
function plant(x:number,v:number,rx:number,rz:number,top:number,tint:number,base=soil-.02):Crown{
  return {x,v,rx,rz,base,top,tint,tree:base>1}
}

// Visible plant groups in the 2025 view. Keep the tall crowns high over
// the railings and the lower shrubs entirely within the kerbs.
export const topiary:Crown[]=[
  plant(-24.07,32.64,1.57,1.44,4.87,0x455741,1.84),
  plant(15.14,32.04,1.74,1.59,4.94,0x364840,1.92),
  plant(23.92,32.66,1.58,1.72,5.02,0x3b4d40,1.89)
]
export const swimCrowns:Crown[]=[
  ...topiary,
  plant(-36.21,33.87,.713,.69,1.76,0x4b4c3f),
  plant(-26.37,33.48,.861,.73,1.35,0x484b41),
  plant(-24.81,34.1,.721,.636,1.08,0x476036),
  plant(-19.06,32.19,1.02,.91,1.35,0x4e493d,.452),
  plant(-19.5,33.71,.631,.58,1.09,0x435339)
]
for(const [a,b,c,d] of approachBeds.slice(1)){
  const x=(a+b)/2
  swimCrowns.push(plant(x-.326,d-.75,.626,.644,1.09,0x3e493d),
    plant(x+.44,c+1.04,.512,.699,1.29,0x24392a))
}

// A slightly asymmetric, clipped outline shared by the solid core and
// the leaf sprays. Keep the lip irregular and let light into the forks.
export function crownAt(c:Crown,t:number,a:number,core=false):Vec{
  const {x,v,rx,rz,base,top,tree}=c
  const layer=tree?Math.sin((t*.945+.051)*Math.PI)**.235:Math.sin((t*.91+.087)*Math.PI)**.432
  const fold=.051*Math.cos(c.v+3*a+2*t)+.026*Math.sin(7*a+5*t+c.x)
  const r=layer*((core?.924:1)+fold)
  const low=tree?.605*(1-t)**3:0
  const y=base+(top-base)*t+low*(core?1:.15)+.076*Math.sin(a*4+x)*(1-t)
  return [x+rx*r*Math.cos(a)+t*.084,y,v+rz*r*Math.sin(a)+.081*t]
}

function clipped(m:Model,c:Crown,detail:boolean){
  const {x,v,top,base,tree,tint}=c
  const trunk=tree||base>soil+.05
  if(trunk){
    const foot=p(x,soil-.028,v),fork=p(x+.08,base*.632,v-.03)
    m.beam(foot,fork,tree?.17:.068,tree?.183:.071,0x514338,'wood')
    for(let i=0;i<(detail?6:3);i++){
      const a=v+i*2.4
      const shoulder=p(x+.276*Math.cos(a),base-.033,v+.24*Math.sin(a))
      const [u,y,z]=crownAt(c,.32,a)
      m.beam(fork,shoulder,.079,.086,0x493e36,'wood')
      m.beam(shoulder,p(u*.72+x*.28,y,z*.72+v*.28),.054,.057,0x4d4036,'wood')
      if(detail&&tree)for(const s of [-1,1]){
        const b=a+.51*s,[u,y,z]=crownAt(c,.27,b)
        const twig=p(u*.81+x*.19,y-.21,z*.81+v*.19)
        m.beam(shoulder,twig,.034,.036,0x5e513f,'wood')
        for(const turn of [-.16,.16]){
          const [tx,,tz]=crownAt(c,.14,b+turn)
          const low=p(tx,base+.149+.106*Math.cos(5*b),tz)
          m.beam(twig,low,.019,.022,0x504535,'wood')
        }
      }
    }
  }
  const count=detail?(tree?16:12):8
  const levels=detail?[0,.113,.328,.625,.825,.953,.998]:[0,.28,.712,.92,.998]
  let previous:Vec[]=[]
  for(const t of levels){
    const ring=Array.from({length:count},(_,j)=>p(...crownAt(c,t,2*Math.PI*j/count,true)))
    for(let j=0;j<count;j++){
      const k=(j+1)%count
      if(previous.length)m.quad(previous[j],ring[j],ring[k],previous[k],tint,'foliage')
      if(j%2===0&&((t===0&&trunk)||t===levels.at(-1))){
        const centre=p(x,t?top:base+(tree?.69:.09),v)
        const l=(j+2)%count
        m.quad(ring[t?j:l],centre,ring[t?l:j],ring[k],tint,'foliage')
      }
    }
    previous=ring
  }
}


// The western plant is transparent between many upright stems. Wind and
// close leaves are separate, but the multi-stem outline survives LOD.
export const sprout={x:-34.04,v:32.45,r:1.34,top:3.54}
const limbs=(x:number,z:number)=>{
  const rnd=seeded(53171),out:{root:Vec;knee:Vec;fork:Vec;tips:Vec[]}[]=[]
  for(let i=0;i<15;i++){
    const a=i*2.39996,r=i===0?.13:.57+1.03*rnd()
    const q=(w:number,h:number,t=a):Vec=>[x+Math.cos(t)*w,h,z+Math.sin(t)*w]
    const root=q(.06+.17*rnd(),soil-.03)
    const knee=q(r*.417,.82+.41*rnd(),a+.34*rnd())
    const fork=q(r*.73,1.61+.41*rnd(),a-.21)
    const y=sprout.top-.24*r-.397*rnd()
    const tips=[q(r,y),q(r+.16,y-.33*rnd(),a+.31),q(r+.14,y-.38*rnd(),a-.37)]
    out.push({root,knee,fork,tips})
  }
  return out
}
export const stems=limbs(sprout.x,sprout.v)

function shoots(m:Model,detail:boolean){
  const branch=(a:Vec,b:Vec,w:number)=>m.beam(p(...a),p(...b),w,w*.91,0x615541,'wood')
  const shades=[0x506245,0x596f49,0x495b38,0x708050]
  // Small clusters keep the structure readable even without alpha cards.
  const tuft=([x,y,z]:Vec,r:number,tint:number)=>{
    const top=p(x,y+r,z),foot=p(x,y-1.17*r,z)
    const around=[p(x-r,y,z),p(x,y,z+r),p(x+r,y,z),p(x,y,z-r)]
    for(let j=0;j<4;j++)m.quad(around[j],foot,around[(j+1)%4],top,tint,'foliage')
  }
  const rnd=seeded(51715)
  for(const [i,{root,knee,fork,tips}] of stems.entries()){
    branch(root,knee,.041)
    branch(knee,fork,.029)
    for(const [j,tip] of tips.entries()){
      if(!detail&&j===2)break
      branch(fork,tip,.016)
      const n=detail?4:2
      for(let k=0;k<n;k++){
        const t=1-k*(.86/n)
        const centre=tip.map((x,d)=>fork[d]+t*(x-fork[d])+(rnd()-.5)*.127) as Vec
        tuft(centre,(detail?.045:.14)+.072*rnd(),shades[(i+j+k)%4])
      }
    }
  }
}

export type Hedge={box:Bed;top:number;tint:number}
function row(box:Bed,top:number,tint:number):Hedge{return {box,top,tint}}
const inset=([a,b,c,d]:Bed):Bed=>[a+.101,b-.101,c+.101,d-.101]
export const hedges=[
  row([-37.72,-36.92,30.56,34.18],.64,0x77935f),
  row([-37.76,-35.07,34.12,34.88],.65,0x6e8e5d),
  row([-36.91,-29.74,30.62,31.53],.709,0x415e32),
  row([-31.95,-29.24,31.53,33.86],.741,0x5b7340),
  row([-35.08,-31.86,33.78,34.95],.461,0x7c8d58),
  row(inset(border),.397,0x624c35),
  ...approachBeds.map((bed,i)=>row(inset(bed),i?.432:.634,i?0x343f2a:0x465f33)),
  ...arcadeBeds.map(bed=>row(inset(bed),bed===stairBed?.802:.891,0x436333))
]

// Roll both sides of the hedge in towards its top. The ends remain
// closed at a distance even after the individual shoots have faded.
function trim(m:Model,{box:[a,b,c,d],top,tint}:Hedge,detail:boolean){
  const long=b-a>d-c,width=long?d-c:b-a,length=long?b-a:d-c
  const n=detail?Math.ceil(length/.56):1
  let previous:Vec[]=[]
  for(let j=0;j<=n;j++){
    const t=j/n,swelling=1+.068*Math.sin(a+17*t)*Math.sin(Math.PI*t)
    const at=(across:number,up:number)=>{
      const shift=across*width*swelling,height=soil-.014+(top-soil)*up*swelling
      return long?p(a+t*length,height,(c+d)*.5+shift):p((a+b)*.5-shift,height,c+t*length)
    }
    const section=[at(-.48,0),at(-.49,.57),at(-.382,.9),at(0,1),
      at(.384,.93),at(.49,.609),at(.483,0)]
    if(j)for(let k=1;k<section.length;k++)
      m.quad(previous[k-1],section[k-1],section[k],previous[k],tint,'foliage')
    if(j===0||j===n){
      if(j===n)section.reverse()
      m.quad(section[0],section[1],section[5],section[6],tint,'foliage')
      m.quad(section[1],section[2],section[4],section[5],tint,'foliage')
      m.quad(section[2],section[3],section[4],at(0,.76),tint,'foliage')
    }
    previous=section
  }
}


// A few pale flowers spill over the sill near the low western hedge.
// The narrow stems and folded petals use the existing plant batch.
function flowers(m:Model){
  const rnd=seeded(71320)
  const colors=[0xb495d0,0xc9b2e5,0xffeedc,0xcaa7d0]
  for(let i=0;i<37;i++){
    const x=-34.88+2.81*rnd(),v=34.87+.326*rnd()
    const h=.281+.28*rnd(),r=.036+.028*rnd()
    const stem=p(x-.06,.25,34.71),node=p(x,h,v)
    m.beam(stem,node,.011,.011,0x435129,'wood')
    const tint=colors[i%4]
    for(let j=0;j<4;j++){
      const a=i+j*Math.PI/2
      const petal=(offset:number,f:number)=>p(x+r*f*Math.cos(a+offset),
        h+r*(.36*f+.59*Math.sin(a+offset)),v+r*.74*f*Math.sin(a+offset))
      m.quad(node,petal(-.55,.76),petal(0,1.09),petal(.55,.76),tint,'foliage')
    }
  }
}

export function swimGarden(m:Model,detail:boolean){
  const random=seeded(1579)
  for(const bed of swimBeds){
    const [a,b,c,d]=bed,x=(a+b)/2,v=(c+d)/2,w=b-a,l=d-c
    const west=bed===lawn
    m.box(p(x,.121,v),[w,.132,l],0xb4b6ae,swimYaw,'stone')
    m.box(p(x,soil-.016,v),[w-.19,.032,l-.19],west?0x89934c:0x586135,swimYaw,'foliage')
    if(!detail)continue
    const n=Math.ceil(w/.621)
    for(let i=0;i<n;i++){
      const u=a+w*(i+.5)/n
      const tone=[0xbbbbb1,0xc1c3b4,0xb9bcb3,0xb2b3aa][Math.floor(4*random())]
      m.box(p(u,.134,d-.042),[w/n-.015,.121,.102],tone,swimYaw,'stone')
    }
  }
  for(const hedge of hedges)trim(m,hedge,detail)
  for(const c of swimCrowns)clipped(m,c,detail)
  shoots(m,detail)
  if(detail)flowers(m)
}
