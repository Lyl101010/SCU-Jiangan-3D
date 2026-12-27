import type {Model} from './api'
import type {Point,Ring,Vec} from '../core/types'
import {insideRing,seeded} from '../core/geometry'
import {model} from '../../data/art-skylights.json'
import {spur,green} from './artLawnPlan'
import {garden,hedge,screenAt} from './artCourtPlan'

type Random=()=>number

// Draw a small leafy crown using the same two branch masks as the
// south lawn. Keep the bottom in the bed and vary the upward tilt.
function leaves(m:Model,random:Random,x:number,y:number,z:number,w:number,h:number,color:number,a:number){
  const dx=w*.5*Math.cos(a),dz=w*.5*Math.sin(a)
  const u=random()>.5?.5:0,side=h*(random()-.5)*.47
  const l=x-dz*side/w,r=z+dx*side/w
  m.quad([x-dx,y,z-dz],[x+dx,y,z+dz],[l+dx,y+h,r+dz],[l-dx,y+h,r-dz],
    color,'artLeaf',[u+.003,.003,u+.497,.497],[.48,.51,1.18,1.21])
}

function border(m:Model,detail:boolean){
  const random=seeded(740261)
  // Pair the kerb nearest the viewer with the opposite edge. At the
  // corner the planter is wider, with red tips above the yellow-green.
  const rear:Ring=[[-557.96,186.64],[-557.46,187.75],[-554.34,188.01],
    [-552.42,188.22],[-550.65,189.58],[-549.92,191.39],[-549.78,197.73],
    [-549.59,201.1],[-549.28,206.71],[-549.15,220.92]]
  m.prism(garden,.301,.224,0x536235,'foliage')
  const across=detail?7:3
  const at=(row:number,u:number)=>{
    const point=(line:Ring):Point=>{
      const [x,z]=line[row],[a,b]=line[row+1]
      return [x+(a-x)*u,z+(b-z)*u]
    }
    const [a,b]=point(hedge),[c,d]=point(rear)
    return Array.from({length:across+1},(_,i):Vec=>{
      const t=i/across,x=a+(c-a)*t,z=b+(d-b)*t
      const belly=.43*Math.pow(Math.sin(t*Math.PI),.72)
      const y=.556+belly+.069*Math.sin(z*1.5)+.115*random()
      return [x,y,z]
    })
  }
  const colors=[0xfff194,0xf7eb9f,0xc7c475,0xf6e495,0xffcf74,0xf9ca83,0xedb48c]
  const tip=[0xc7be68,0xffdc84,0xe4b278,0xe3d896,0xf1ee88,0xffec9b]
  let prev=at(0,0)
  const start=prev
  for(let i=0;i<hedge.length-1;i++){
    const span=(r:Ring)=>Math.hypot(r[i+1][0]-r[i][0],r[i+1][1]-r[i][1])
    const n=Math.ceil(Math.max(span(hedge),span(rear))/(detail?.39:.87))
    for(let j=1;j<=n;j++){
      const row=at(i,j/n)
      for(let k=0;k<across;k++){
        const a=prev[k],b=row[k],c=row[k+1],d=prev[k+1]
        const s=k/across
        const col=colors[Math.min(6,Math.floor(s*2+random()*5.34))]
        const lu=2.36+.31*s
        m.quad(d,c,b,a,col,'foliage',[i+j/n,k*.54,i+(j+1)/n,k*.54+.54],[lu,lu+.04,lu-.03,lu-.04])
        if(detail){
          const x=.5*(a[0]+c[0]),z=.5*(a[2]+c[2])
          leaves(m,random,x,a[1]-.16,z,.267+random()*.09,.25+random()*.095,
            tip[Math.floor(random()*tip.length)],random()*3)
        }
      }
      for(const k of [0,across]){
        const [x,y,z]=prev[k],[a,h,b]=row[k]
        m.quad([x,.293,z],[a,.293,b],row[k],prev[k],0x71853a,'foliage',
          [i+j/n,0,i+(j+1)/n,.37],[.58,.66,1.48,1.31])
        if(detail){
          for(let q=0;q<(i<7?4:2);q++){
            const t=random()
            leaves(m,random,x+(a-x)*t,y+(h-y)*t-.26,z+(b-z)*t,.29,.284+random()*.14,
              colors[Math.floor(random()*6)],random()*3)
          }
        }
      }
      prev=row
    }
  }
  // Close the short rounded end at the junction with the path.
  const cap=start.map(([x,,z],i):Vec=>{
    const f=Math.sin(Math.PI*i/across)
    return [x-.23*f,.54+.09*f,z-.095*f]
  })
  for(let i=1;i<=across;i++){
    const [x,,z]=cap[i-1],[u,,v]=cap[i]
    m.quad(start[i-1],cap[i-1],cap[i],start[i],0xd1cb7e,'foliage',
      [i*.4,.36,(i+1)*.4,0],[1.86,.73,.79,1.96])
    m.quad([x,.303,z],[u,.303,v],cap[i],cap[i-1],0x808635,'foliage')
  }
  if(detail)for(let j=0;j<57;j++){
    const x=-557.94+2*random(),z=184.82+2.45*random()
    if(insideRing([x,z],garden[0]))
      leaves(m,random,x,.321,z,.52,.51+random()*.32,0xc2b95d,random()*3)
  }
}

function spikes(m:Model,x:number,y:number,z:number,h:number,detail:boolean,random:Random){
  const n=detail?36:13
  m.cylinder([x,y-.41,z],.027,.84,0x635e39,'wood',.042,6)
  for(let i=0;i<n;i++){
    const a=i*2.3999,t=i/n
    const r=h*(.088+t*.78)*(.75+.31*random())
    const dx=Math.cos(a),dz=Math.sin(a),w=h*.049
    const at=(u:number,v:number,s:number):Vec=>[x+dx*u*r+dz*w*s,y+v*h,z+dz*u*r-dx*w*s]
    const b=.46*(1-.5*t)
    const col=[0x293f22,0x4d702e,0x223817,0x6c833b][i%4]
    m.quad(at(0,0,-.1),at(.36,b,-1),at(1,1-1.16*t,.04),at(.36,b,1),
      col,'foliage',undefined,[.54,.6,1.32,.85])
  }
}

export function artBeds(m:Model,detail:boolean){
  border(m,detail)
  const random=seeded(924610)
  const leavesTint=[0x767044,0x789456,0x698451,0x4e6c43,0x8d9f57,0x4b754d]
  const flower=[0xcc3681,0xae226d,0xc02a82,0x983b78,0xdf62ae]
  // Plants are behind the panels. The two high, stiff rosettes are
  // prominent over the lower punctuation of brightly coloured bracts.
  const n=detail?133:33
  for(let i=0;i<n;i++){
    const t=random()*.925
    const {x,z,nx,nz,h}=screenAt(t)
    const peak=Math.exp(-(((t-.26)*4.8)**2))
    const v=h+.044+peak*.36+.116*random()
    const w=.463+random()*.31
    const y=detail?v-.34:v-.23
    const u=x+nx*w,b=z+nz*w
    const col=leavesTint[i%leavesTint.length]
    if(i%3===0||!detail)m.cylinder([u,(y+.37)*.5,b],.214,y-.37,col,'foliage',.35,7)
    for(let k=0;k<(detail?4:1);k++){
      leaves(m,random,u,y-.31,b,.40+random()*.28,.61+random()*.22,col,random()*3.14)
    }
    if(t>.088&&t<.53&&(i%3||!detail)){
      leaves(m,random,u-nx*.13,v-.218,b-nz*.13,.32,.41+random()*.23,flower[i%5],random()*2.85)
    }
  }
  spikes(m,-553.67,2.87,179.37,.94,detail,random)
  spikes(m,-552.61,2.85,180.42,.65,detail,random)
  roofline(m,detail)
}

// Crown silhouettes seen against the cloudy sky. Keep the upper row
// by the existing parapet and the circle plantings north of the rail.
function roofline(m:Model,detail:boolean){
  const rnd=seeded(945022)
  const colors=[0x95904e,0x797742,0x6d7738,0x859650,0x687438]
  const crown=(x:number,z:number,h:number,w:number,t:number,side=false)=>{
    const col=colors[Math.floor(rnd()*colors.length)]

    const base=green+.038
    if(detail)m.beam([x,base,z],[x-.035,base+h*.66,z],.018,.022,0x514b32,'wood')
    for(let k=0;k<(detail?7:3);k++){
      const a=(side?0:1.57)+(rnd()-.5)*.86
      const u=x+(side?.36:.126)*w*(rnd()-.5)
      const v=z+(side?.19:.44)*w*(rnd()-.5)
      leaves(m,rnd,u,base+h*(k?.088+.16*rnd():-.024),v,w*(.78+.37*rnd()),h*(.61+.37*rnd()),col,a)
    }
    if(t%4===0)leaves(m,rnd,x,base-.12,z,w*.89,h*.69,0x6a7b34,side?.09:1.54)
  }
  const n=detail?101:63
  for(let i=0;i<n;i++){
    const z=179.3+29.6*(i+.2*rnd())/n
    const h=.16+1.56*Math.exp(-(((z-191)/4.25)**2))+.38*rnd()+.29*Math.sin(z*1.3)**2
    crown(spur+.116,z,h,.66+rnd()*.37,i)
  }
  for(let i=0;i<(detail?52:13);i++){
    const x=-555.1+13.13*rnd()
    const h=.34+rnd()*.44+.56*Math.sin(x*1.6)**4
    crown(x,177.91,h,.63,i,true)
  }
  for(const [x,r] of [[model.west.at(-1)!,model.rw.at(-1)!],[model.east.at(-1)!,model.re.at(-1)!]]){
    for(let i=0;i<(detail?32:9);i++){
      const a=3.61+rnd()*2.42
      crown(x+(r+.15)*Math.cos(a),model.z.at(-1)!+(r+.15)*Math.sin(a),.52+rnd()*.48,.7,i,true)
    }
  }
}
