import type {Point,Ring,Vec} from '../core/types'
import type {Model} from './api'
import {arenaYaw as stadiumYaw,canopySupports,eastTip,fascia,gymRow,northTip,pierAt,roofLights,roofPier,
  serviceRing,southTip,stairPost,stadium,wingBottom,wingPlan,wingTop} from './arenaPlan'

const {local,p}=stadium
const facing=0x8194a5,shadow=0x344658,edge=0x283848,red=0xad3944
const midpoint=(a:Point,b:Point):Point=>[(a[0]+b[0])/2,(a[1]+b[1])/2]
function point(c:Point,down=0):Vec{
  return p(c[0],wingTop(...c)-down,c[1])
}

// A triangular skin split at the centroid keeps all three quads coplanar.
// The roof, fascia, ribs and underside use the same continuous plane.
function roof(m:Model,detail:boolean){
  const center:Point=[(northTip[0]+southTip[0]+eastTip[0])/3,(northTip[1]+southTip[1]+eastTip[1])/3]
  for(const [i,a] of wingPlan.entries()){
    const b=wingPlan[(i+1)%3],before=wingPlan[(i+2)%3]
    const next=midpoint(a,b),prev=midpoint(before,a)
    m.quad(point(a),point(next),point(center),point(prev),red,'roof')
    m.quad(point(prev,fascia),point(center,fascia),point(next,fascia),point(a,fascia),0xb8b191,'metal')
    const band=(lo:number,hi:number,colour:number)=>
      m.quad(point(a,lo),point(b,lo),point(b,hi),point(a,hi),colour,'metal')
    band(fascia,fascia-.135,edge)
    band(fascia-.135,.144,facing)
    band(.144,0,shadow)
    for(const down of [.18,.537,fascia-.165])
      m.beam(point(a,down),point(b,down),.109,.085,edge)
    if(!detail)continue
    const panels=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/1.324)
    for(let k=0;k<panels;k++){
      const t=k/panels,c:Point=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
      m.beam(point(c,fascia),point(c,.11),.074,.073,edge)
    }
  }
}

function blade(m:Model,detail:boolean){
  const {base,head,plinth}=roofPier
  const corner=(ring:Ring,i:number,y:number):Vec=>[ring[i][0],y,ring[i][1]]
  const tier=(lo:number,hi:number,extra:number,color:number,granite=false)=>{
    const a=pierAt(lo,extra),b=pierAt(hi,extra)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      m.quad(corner(a,i,lo),corner(a,j,lo),corner(b,j,hi),corner(b,i,hi),
        color,granite?'stone':'metal')
    }
  }
  tier(base[1],plinth,0,0x3e5066,true)
  tier(plinth,head[1],0,0x7693af)
  const top=pierAt(head[1])
  const cap=top.map(c=>point(local(c),fascia-.04))
  for(let i=0;i<4;i++){
    const j=(i+1)%4,a=corner(top,i,head[1]),b=corner(top,j,head[1])
    m.quad(a,b,cap[j],cap[i],0x4f6476,'metal')
    m.beam(a,b,.15,.143,edge)
    if(detail)m.beam(corner(pierAt(plinth),i,plinth),a,.092,.091,0x96aebf)
  }
  if(!detail)return
  for(let i=1;i<=3;i++)tier(i*plinth/3-.035,i*plinth/3+.025,.016,0x56616c,true)
  for(let i=1;i<9;i++){
    const y=plinth+(head[1]-plinth)*i/9
    tier(y-.021,y+.023,.012,0x435970)
  }
  for(let i=0;i<7;i++){
    const seam=(y:number):Vec=>{
      const [a,b]=pierAt(y,.012)
      return [a[0],y,a[1]+(b[1]-a[1])*(i+.5)/7]
    }
    m.beam(seam(base[1]),seam(plinth),.034,.034,0x56616c,'stone')
  }
}

function support(m:Model){
  const top=(a:Point)=>point(a,fascia-.037)
  const raise=(ring:Ring,base:number,colour:number)=>{
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length]
      m.quad(p(a[0],base,a[1]),p(b[0],base,b[1]),top(b),top(a),colour,'metal')
    }
  }
  raise(serviceRing,gymRow.rim-.01,0x768fa4)
  for(const [u,v,w,d] of canopySupports){
    const ramp=wingBottom(u,v)-.28
    const low=2.405
    m.box(p(u,1.23,v),[w+.09,2.35,d+.09],shadow,stadiumYaw,'stone')
    m.box(p(u,(low+ramp)/2,v),[w,ramp-low,d],0x829db1,stadiumYaw,'metal')
    raise([[u-w/2,v-d/2],[u-w/2,v+d/2],[u+w/2,v+d/2],[u+w/2,v-d/2]],ramp,0x567186)
  }
  // A continuous shaft through all four outside landings.
  const q=stairPost
  m.beam(p(q[0],gymRow.floor,q[1]),top(q),.43,.43,0xb3bcc1)
}

export function arenaWing(m:Model,detail:boolean){
  roof(m,detail)
  blade(m,detail)
  support(m)
  if(detail){
    const line=(x:number,a:Point,c:Point)=>a[1]+(c[1]-a[1])*(x-a[0])/(c[0]-a[0])
    for(let x=Math.ceil(northTip[0])+1;x<southTip[0]-1;x+=1.6){
      const z0=line(x,eastTip,x>eastTip[0]?southTip:northTip),z1=line(x,northTip,southTip)
      if(z1-z0>1.1){
        const a:Point=[x,z0+.19],b:Point=[x,z1-.19]
        m.beam(point(a,-.012),point(b,-.012),.053,.054,0x963940)
        m.beam(point(a,fascia),point(b,fascia),.043,.032,0x918678)
      }
      if(Math.abs(x)>37.3)continue
      const z2=48.83*Math.sqrt(1-(x/37.61)**2)
      if(z2>z1+.65)m.beam(p(x,gymRow.roof+.125,z1+.1),p(x,gymRow.roof+.125,z2-.24),.058,.056,0x9e4040)
    }
  }
  // Level glazing on curbs deep enough to follow the pitch on both sides.
  for(const [x,z] of roofLights){
    const h=wingTop(x,z)
    m.box(p(x,h+.11,z),[7.6,.65,2.42],edge,stadiumYaw,'metal')
    m.box(p(x,h+.471,z),[7.51,.1,2.32],0x678598,stadiumYaw,'glass')
    if(detail)for(const dx of [-1.9,0,1.9])
      m.box(p(x+dx,h+.525,z),[.078,.075,2.4],0xa6bac9,stadiumYaw,'metal')
  }
}
