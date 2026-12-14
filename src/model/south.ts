import type { Building, Point, Polygon, Ring } from '../core/types'
import { frame, type Model, type Surface } from './api'

// SCUPI has two inferred courtyard footprints. IDMR has three OSM
// map outlines on the separate site east of the main campus. See SOUTH.md.
const north='e-pitt-n', south='e-pitt-s'
const hall='w1157443194', west='w1157443195', east='w1157443196'
const institutes=new Set([north,south,hall,west,east])
export function isSouthBlock(b:Building){return institutes.has(b.id)}

function axis(a:Point,b:Point){
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {...frame(a,yaw),yaw,w:Math.hypot(b[0]-a[0],b[1]-a[1])}
}
function facade(m:Model,a:Point,b:Point){
  const {p,q,yaw,w}=axis(a,b)
  const box=(x:number,y:number,z:number,u:number,h:number,d:number,col:number,s:Surface='metal')=>
    m.box(p(x,y,z),[u,h,d],col,yaw,s)
  const panel=(x:number,y:number,z:number,u:number,h:number,col:number,s:Surface='metal')=>{
    const l=x-u/2,r=x+u/2,lo=y-h/2,hi=y+h/2
    m.quad(p(l,lo,z),p(r,lo,z),p(r,hi,z),p(l,hi,z),col,s)
  }
  const sill=(x:number,y:number,u:number,back:number,front:number,col:number,s:Surface='metal')=>{
    const l=x-u/2,r=x+u/2
    m.quad(p(l,y,front),p(r,y,front),p(r,y,back),p(l,y,back),col,s)
  }
  return {yaw,p,q,w,box,panel,sill}
}
function side(m:Model,r:Ring,i:number){
  return facade(m,r[i],r[(i+1)%r.length])
}
type Front=ReturnType<typeof facade>

const charcoal=0x273338, zinc=0xbac2bd, limestone=0xeed49e
const sky=[0x83a8bb,0x6590a6,0x7ba6bb,0x67889b,0x547587,0x6994a9]

/** Top-hung window in a curtain wall. Its sill tips out from the building. */
function vent(m:Model,{panel,p}:Front,x:number,y:number,z:number,u:number,h:number){
  panel(x,y,z,u,h,0x182930)
  const l=x-u/2,r=x+u/2,b=y-h*.41,t=y+h*.49
  m.quad(p(l,b,z+.34),p(r,b,z+.34),p(r,t,z+.02),p(l,t,z+.02),0x7393a2,'glass')
  panel(x,b,z+.345,u,.066,charcoal)
}

/** Large top-lit classroom windows above the smaller square lights in the
 * podium. Long glass runs share a pane per bay even on the detailed mesh. */
function glazing(m:Model,f:Front,detail:boolean,l:number,r:number,lo:number,hi:number,
  seed:number,type:'strip'|'class'|'lobby'|'court',z=.08,bayWidth?:number){
  const {panel,sill,p}=f
  const full=type==='court', classroom=type==='class', door=type==='lobby'
  const bay=bayWidth??(full?4.56:door?3.72:4.12)
  const n=Math.max(1,Math.round((r-l)/bay))
  const step=(r-l)/n,H=hi-lo,y=(hi+lo)/2
  const inset=classroom?.42:0,cols=3,rows=full?Math.round(H/1.34):door?2:3
  const pane=(step-inset)/cols,rise=H/rows
  if(!detail&&!classroom){
    panel((l+r)/2,y,z,r-l,H,full?0x558bb4:door?0x41606b:0x7396ab,door?'darkGlass':'glass')
    for(let i=1;i<n;i++)panel(l+i*step,y,z+.084,.105,H,charcoal)
    if(full)for(let i=3;i<rows;i+=3)panel((l+r)/2,lo+i*rise,z+.081,r-l,.125,charcoal)
    return
  }
  for(let i=0;i<n;i++){
    const u=step-inset,x=l+(i+.5)*step
    const code=(i*5+seed*3+i*seed)%31
    const c=full?[0x5a91b1,0x5c84af,0x456886][code%3]:door?0x466671:sky[code%sky.length]
    panel(x,y,z,u,H,c,!full&&code%7===1?'lit':door?'darkGlass':'glass')
    if(!detail)continue
    const x0=x-u/2,x1=x+u/2
    if(classroom){
      // Deep reveals are visible from the entrance and both ends of the street.
      for(const xx of [x0,x1]){
        m.quad(p(xx,lo,z),p(xx,lo,z+.22),p(xx,hi,z+.22),p(xx,hi,z),0x4a5155,'metal')
        panel(xx,y,z+.22,.094,H,charcoal)
      }
      const xx=x1-pane
      panel(xx,y,z+.07,.095,H,charcoal)
      panel(x0+pane,y,z+.03,.047,H,0x68767e)
      for(const row of [1,2])panel(xx+pane/2,lo+row*rise,z+.09,pane,.069,charcoal)
    }else{
      for(let k=0;k<cols;k++)panel(x0+k*pane,y,z+.072,.074,H,charcoal)
    }
    if(code%5===2&&!door&&pane>.75)
      vent(m,f,x1-pane/2,lo+(full?2.5:1.5)*rise,z+.093,pane-.061,rise-.06)
    if(full){
      // The steel web is seen through the blue curtain in the college photo.
      for(let k=0;k+2<rows;k+=3){
        const a=lo+k*rise+.1,b=lo+(k+3)*rise-.1
        const left=(i+k)%2?b:a,right=(i+k)%2?a:b
        m.quad(p(x0,left-.09,z+.022),p(x1,right-.09,z+.022),
          p(x1,right+.09,z+.022),p(x0,left+.09,z+.022),0x476585,'darkGlass')
      }
    }
  }
  if(!detail)return
  if(!classroom){
    panel(r,y,z+.072,.078,H,charcoal)
    for(let j=1;j<rows;j++){
      const yy=door?lo+H*.71:lo+j*rise
      panel((l+r)/2,yy,z+.079,r-l,full&&j%3===0?.147:.073,charcoal)
    }
  }
  for(const yy of [lo,hi])panel((r+l)/2,yy,z+.102,r-l,.095,charcoal)
  sill((l+r)/2,lo-.047,r-l,z-.07,z+.17,0x7f898b)
}

function awning(m:Model,f:Front,detail:boolean,x:number,u:number){
  const {box,p,panel}=f
  const depth=3.46,height=4.22
  box(x,height,depth*.5,u,.19,depth,0x638789,'glass')
  box(x,height,depth,u+.09,.36,.15,0x727575)
  if(!detail)return
  for(let i=0;i<=6;i++){
    const a=x+(i/6-.5)*(u-.23)
    box(a,height-.09,depth*.5,.119,.215,depth,0x545e5e)
    m.beam(p(a,7.81,.04),p(a,height+.12,depth-.18),.060,.060,zinc)
    box(a,7.83,.107,.19,.24,.19,charcoal)
  }
  for(let i=1;i<4;i++)box(x,height-.16,i*depth/4,u,.14,.083,0x55645f)
  for(const dir of [-1,1]){
    const door=x+dir*1.83
    for(const s of [-1,1]){
      panel(door+s*1.19,1.57,.207,.163,2.96,charcoal)
      box(door+s*.13,1.46,.32,.066,1.14,.085,zinc)
    }
    panel(door,1.54,.205,.078,2.84,charcoal)
  }
}

/** Flights run parallel to the southwest facade, recessed into a notch
 * in the podium. No stair geometry or extra collision goes into the road. */
function stairs(m:Model,f:Front,detail:boolean,start:number,end:number,depth:number){
  const {p,box,panel,sill,yaw}=f
  let x=start,y=.109
  const front=-.09,back=.13-depth
  function run(w:number,rise:number){
    const nx=x+w,ny=y+rise
    const count=rise>0?13:1
    for(const z of [front,back]){
      m.quad(p(x,.04,z),p(nx,.04,z),p(nx,ny+.22,z),p(x,y+.22,z),limestone,'stone')
      if(z===back&&nx>end-.02)continue
      m.quad(p(x,y+.22,z),p(nx,ny+.22,z),p(nx,ny+1,z),p(x,y+1,z),0xb6d1c8,'glass')
      if(!detail)continue
      m.beam(p(x,y+1.02,z),p(nx,ny+1.02,z),.067,.072,zinc)
      for(let k=0;k<Math.ceil(w/1.27);k++){
        const t=k/Math.ceil(w/1.27)
        box(x+t*w,y+t*rise+.61,z,.049,.855,.059,0x748485)
      }
    }
    if(rise&&detail){
      for(let i=0;i<count;i++){
        const a=x+i*w/count,b=y+i*rise/count
        sill(a+.5*w/count,b+rise/count,w/count,back,front,0xd3cebf,'paving')
        m.quad(p(a,b,back),p(a,b,front),p(a,b+rise/count,front),p(a,b+rise/count,back),0xbdb3a0,'stone')
      }
    }else m.quad(p(x,y,front),p(nx,ny,front),p(nx,ny,back),p(x,y,back),0xd3cebf,'paving')
    x=nx;y=ny
  }
  const landing=1.51,top=2.54,flight=(end-start-landing*3-top)/4
  for(let i=0;i<4;i++){run(flight,2.10);run(i===3?top:landing,0)}
  m.quad(p(start,.04,back),p(start,.04,front),p(start,.33,front),p(start,.33,back),limestone,'stone')
  const center=end-top/2
  panel(center,y+1.565,back-.055,2.41,3.12,0x325267,'darkGlass')
  if(!detail)return
  panel(center,y+1.55,back-.022,.078,3.1,charcoal)
  const sx=start+5.91
  box(sx,.11,.043,10.39,.21,.52,0x686861,'stone')
  box(sx,.237,.047,10.28,.088,.50,0x4e6a37,'plaster')
  for(let i=0;i<23;i++){
    const h=.08+(i*7%5)*.014
    box(sx+(i-11)*.445,.245+h/2,.243,.422,h,.133,i%3?0x58743e:0x628446,'plaster')
  }
  box(sx,1.076,.117,9.81,1.385,.26,0x1c2025)
  panel(sx+2.069,.607,.266,5.64,.449,0x9f2521)
  // Small shrubs behind the sign leave all lettering clear at eye level.
  for(const [pos,top] of [[-3.67,3.52],[-.71,2.73],[3.07,3.36]]){
    const tx=sx+pos
    box(tx,(top+1.04)/2,-.046,.053,top-1.65,.053,0x765b43,'plaster')
    for(let i=0;i<9;i++){
      const v=i/8,d=i%2?1:-1
      const dx=d*(.54-.46*v),y=top-1.37+v*.85
      const z=.014*(i%4)
      m.quad(p(tx-.022,y,-.05),p(tx+.022,y,-.05),p(tx+dx+.012,y+.57,z),p(tx+dx-.012,y+.57,z),0x674d39,'plaster')
      for(let l=1;l<=5;l++){
        const x=tx+dx*l/5,h=y+.57*l/5,u=.12*(l%2?d:-d)
        m.quad(p(x,h,z),p(x+u-.065,h+.137,z+.047),p(x+u,h+.28,z),p(x+u+.07,h+.125,z-.038),
          [0x60783c,0x465e3b,0x788448,0x643f36][(i+3*l)%4],'plaster')
      }
    }
  }
  const label=(str:string,u:number,v:number,w:number,h:number)=>
    m.sign(str,p(sx+u,v,.291),w,h,yaw,0xfaf8f3,'sans-serif')
  label('SCUPI',-2.84,1.071,3.84,1.38)
  label('SICHUAN UNIVERSITY-',2.07,1.506,5.19,.386)
  label('PITTSBURGH INSTITUTE',2.07,1.069,5.31,.386)
  label('四川大学匹兹堡学院',2.63,.61,3.93,.387)
}

function pitt(m:Model,b:Building,detail:boolean){
  const main=b.id===north,ring=b.plan[0],front=side(m,ring,0),H=b.height
  const left=front.w*.455,right=front.w-1.38,depth=3.30
  const podium=(x:number)=>[[ring[0],front.q(x,0),front.q(x,-depth),
    front.q(right,-depth),front.q(right,0),...ring.slice(1)],...b.plan.slice(1)]
  const base=12.24,step=(H-.94-base)/3,landing=left+13.67
  m.prism(b.plan,0,.095,0xc3bbaf,'paving')
  if(main){
    // The third-floor ribbon crosses the first two flights. Set it back
    // again where the stair rises to the upper landing.
    m.prism(podium(left),.095,8.155,limestone,'stone')
    m.prism(podium(landing),8.25,base-8.25,limestone,'stone')
  }else m.prism(b.plan,.095,base-.095,limestone,'stone')
  m.prism(b.plan,base,H-.95-base,main?0xbbbcb9:0xbbaea5,'stone')
  m.prism(b.plan,H-.95,.80,limestone,'stone')
  m.prism(b.plan,H-.15,.15,0xb4b1a7,'roof')
  b.plan.forEach((r,j)=>r.forEach((_,i)=>{
    const f=side(m,r,i),{w,panel,box}=f
    const entrance=!j&&main&&i===0,small=!j&&!main&&i===3
    const court=j===1&&i===1
    if(detail||!j)box(w*.5,H+.18,-.121,w,.424,.25,0xd2c6ac,'plaster')
    if(court){
      glazing(m,f,detail,.1,w-.1,.34,H-.67,i,'court')
      return
    }
    if(entrance){
      // Join the threshold to e-south-walk. The outer edge follows the
      // oblique footway and tucks underneath its existing paving.
      const {p}=f
      m.quad(p(.12,.044,12.5),p(left+.5,.044,15.34),p(left+.5,.044,1.66),p(.12,.044,1.66),0xe1d7c7,'paving')
      glazing(m,f,detail,.27,left-.26,.12,3.96,1,'lobby',.08,3.06)
      glazing(m,f,detail,.27,left-.26,4.72,7.66,2,'strip',.08,2.61)
      glazing(m,f,detail,.27,landing-.26,8.57,11.54,3,'strip',.08,2.67)
      // The strip continues behind the stair. Its landing has a taller door.
      glazing(m,f,detail,landing+.25,right-2.81,8.57,11.54,4,'strip',.08-depth,2.67)
      awning(m,f,detail,left*.5,left+.29)
      stairs(m,f,detail,left,right,depth)
    }else{
      // The long side seen from the path has a taller blue-glass bay.
      const blue=main&&!j&&i===1
      if(small)f.sill(w/2,.044,17.5,1.62,16.72,0xd5cabb,'paving')
      const l=blue?16.38:1.44
      if(blue)glazing(m,f,detail,.21,l-.61,.26,base-.24,i,'court')
      for(let k=0;k<3;k++){
        const lo=k*4.08+.91,hi=lo+2.76
        if(small&&k===0){
          const x=w*.5
          glazing(m,f,detail,l,x-8.2,lo,hi,i,'class')
          glazing(m,f,detail,x+8.2,w-1.44,lo,hi,i+1,'class')
          glazing(m,f,detail,x-7.38,x+7.38,.12,3.95,i+2,'lobby')
          awning(m,f,detail,x,15.37)
        }else glazing(m,f,detail,l,w-1.44,lo,hi,i+7*k,j||k===0?'class':'strip')
      }
    }
    const inset=entrance?5.35:j?1.13:3.45
    for(let k=0;k<3;k++){
      const h=base+k*step
      const l=k===2&&!j?inset+.42:inset
      glazing(m,f,detail,l,w-inset*.79,h+.46,h+step-.71,2*i+k+4*j,'class')
      if(!j){
        // Narrow stone ledges and their dark reveals break up the tall front.
        const d=k===2?.33:.47
        box(w/2,h+.13,.129,w+.14,.282,d,0xe7d7b8,'plaster')
        if(detail)panel(w/2,h-.054,.219,w,.107,0x615e55)
      }
    }
  }))
}

const grey=0x626268, brick=0x56585f, trim=0xd1cfc4, red=0x96423d

/** Segmental arch. Each strip has a brick spandrel, a narrow light rim
 * and an intrados that returns to the recessed line of the arcade. */
function arch(m:Model,f:Front,detail:boolean,x:number,u:number,spring:number,rise:number,
  cap:number,z:number,depth:number){
  const {p}=f
  const n=detail?10:6
  for(let i=0;i<n;i++){
    const a=i*Math.PI/n,b=(i+1)*Math.PI/n
    const l=x-Math.cos(a)*u/2,r=x-Math.cos(b)*u/2
    const lo=spring+rise*Math.sin(a),hi=spring+rise*Math.sin(b)
    m.quad(p(l,lo,z),p(r,hi,z),p(r,cap,z),p(l,cap,z),brick,'brick')
    if(detail){
      m.quad(p(l,lo,z+.01),p(r,hi,z+.01),p(r,hi+.135,z+.01),p(l,lo+.135,z+.01),trim,'stone')
      m.quad(p(l,lo,z-depth),p(r,hi,z-depth),p(r,hi,z),p(l,lo,z),trim,'stone')
    }
  }
}

/** Eave corners rise away from the hip. Interpolate on the real, slightly
 * skewed quadrilateral so all four roof planes meet along common hips. */
function hipRoof(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],H=b.height
  const point=(i:number,u:number,v:number):Point=>{
    const [x,z]=r[i],a=r[i%2?i-1:i+1],c=r[3-i]
    return [x+(a[0]-x)*v+(c[0]-x)*u,z+(a[1]-z)*v+(c[1]-z)*u]
  }
  const u=-1.62/side(m,r,1).w,v=-1.64/side(m,r,0).w
  const over=r.map((_,i)=>point(i,u,v))
  const ridge=r.map((_,i)=>point(i,.164,.454))
  m.prism([ridge],H+1.36,.17,0x53565c,'roof')
  for(let i=0;i<r.length;i++){
    const e=side(m,over,i),top=side(m,ridge,i),wall=side(m,r,i)
    const {p,w}=e
    const ts=detail?[0,.024,.077,.923,.976,1]:[0,.07,.93,1]
    const lift=(t:number)=>.64*Math.max(0,1-Math.min(t,1-t)/.077)**2
    for(let k=1;k<ts.length;k++){
      const t=ts[k-1],u=ts[k],y=H+lift(t),h=H+lift(u)
      const a=t*w,c=u*w
      m.quad(p(a,y,0),p(c,h,0),top.p(top.w*u,H+1.44,0),top.p(top.w*t,H+1.44,0),0x626770,'roof')
      m.quad(p(a,y-.27,0),p(c,h-.27,0),p(c,h,0),p(a,y,0),trim,'stone')
      m.quad(wall.p(t*wall.w,H-.32,0),wall.p(u*wall.w,H-.32,0),p(c,h-.27,0),p(a,y-.27,0),trim,'plaster')
    }
    if(detail){
      const n=Math.round(w/1.68)
      for(let j=1;j<n;j++){
        const t=j/n
        const x=t*w,h=H-.30+lift(t)
        m.quad(p(x-.102,H-.417,-1.81),p(x+.102,H-.417,-1.81),
          p(x+.102,h-.096,-.11),p(x-.102,h-.096,-.11),red,'plaster')
        e.panel(x,h-.055,-.106,.204,.132,red,'plaster')
      }
      m.beam(e.p(0,H+.67,0),top.p(0,H+1.51,0),.23,.16,grey,'roof')
    }
  }
}

/** Dark-red window frames, white collars and projecting louvre screens. */
function bay(m:Model,f:Front,detail:boolean,main:boolean,x:number,y:number,span:number,rise:number,
  top:boolean,seed:number,overGate:boolean){
  const {panel,sill,p}=f
  const w=span*(top?.71:.54),h=rise*(top?.64:.698)
  const center=y+rise*.531
  const tint=[0x344955,0x42545b,0x4c5a61,0x586870,0x455666][seed%5]
  panel(x,center,.062,w,h,tint,seed%11===1?'lit':'darkGlass')
  const ax=x+(top?.081:-.059)*span,ay=y+rise*(overGate?.341:.227)
  const u=Math.min(w*.87,1.52),v=Math.min(1.26,rise*.297)
  if(!detail){
    panel(ax,ay,.124,u,v,trim,'plaster')
    if(main)panel(ax,ay,.146,u-.229,v-.229,0x353e44)
    return
  }
  for(const s of [-1,1]){
    panel(x+s*w*.481,center,.086,.092,h,red)
    panel(x+s*w*.223,center,.087,.079,h,red)
  }
  for(const t of [-.48,.12,.48])panel(x,center+t*h,.093,w,.081,red)
  panel(ax,ay,.453,u,v,trim,'plaster')
  panel(ax,ay,.466,u-.219,v-.219,0x394047)
  sill(ax,ay+v*.5,u,.02,.46,0xb3b3ad)
  if(main){
    f.box(ax,ay,.224,u-.05,v-.045,.437,0x7a7875)
    for(let l=-2;l<=2;l++)panel(ax,ay+l*(v-.23)/5,.48,u-.224,.048,0x657074)
    for(const s of [-1,1])panel(x+s*w*.35,center-h*.13,.10,w*.27,.066,red)
  }else{
    for(const d of [-1,1]){
      const xx=ax+d*u/2
      m.quad(p(xx,ay-v/2,.018),p(xx,ay-v/2,.452),p(xx,ay+v/2,.452),p(xx,ay+v/2,.018),0x797a76,'metal')
    }
    sill(ax,ay-v/2,u,.02,.46,0x666765)
  }
}

function gate(m:Model,f:Front,detail:boolean,base:number,depth:number){
  const {w,panel,p,box,yaw}=f
  const center=w/2,span=5.67
  box(center,base+.12,-depth/2,span*3+1.50,.89,depth+.28,trim,'stone')
  for(let i=-1;i<=1;i++){
    const x=center+i*span
    panel(x,2.04,.15-depth,4.29,3.82,0x303e43,'darkGlass')
    if(detail){
      for(let k=-2;k<=2;k++)panel(x+k*.994,1.54,.214-depth,.083,2.83,red)
      for(const h of [2.43,2.84])panel(x,h,.222-depth,4.12,.113,red)
      arch(m,f,true,x,4.32,2.88,1.18,base-.15,.208-depth,.063)
      for(const s of [-1,1])box(x+s*2.34,base-.48,-.17,.47,.53,.43,trim,'plaster')
    }
  }
  for(let k=0;k<4;k++){
    const x=center+span*(k-1.5)
    box(x,base*.5,-depth/2,.94,base,depth,grey,'brick')
    if(detail)box(x,base*.5,.015,.57,base,.091,trim,'plaster')
  }
  if(!detail)return
  for(let i=0;i<3;i++)box(center,.104+i*.064,.95-i*.285,18.1,.082,.57,0xb8b5aa,'stone')
  m.sign('四川大学 · 香港理工大学灾后重建与管理学院',p(center,base+.13,.174),15.98,.73,yaw,0x8e3a33)
}

/** A small open pavilion interrupts the ridge behind the low western end. */
function tower(m:Model,f:Front,detail:boolean,H:number){
  const {p,box,panel}=f
  const x=3.36,z=-5.12,w=6.12
  box(x,H+.86,z,w,5.86,w,grey,'brick')
  for(const d of [-1,1])for(const s of [-1,1])
    box(x+s*2.56,H+5.193,z+d*2.56,1,3.04,1,brick,'brick')
  box(x,H+6.68,z,w,.63,w,grey,'brick')
  box(x,H+7.07,z,w+.11,.18,w+.11,0x858886,'roof')
  if(!detail)return
  panel(x,H+2.56,z+w/2+.042,1.71,2.39,0x465762,'darkGlass')
  for(const s of [-1,1]){
    panel(x+s*.28,H+2.56,z+w/2+.057,.075,2.39,red)
    m.beam(p(x+s*2.05,H+5.44,z+3),p(x,H+6.33,z+3),.164,.153,0x77413b)
    m.beam(p(x-3,H+5.44,z+s*2.05),p(x-3,H+6.33,z),.164,.153,0x77413b)
  }
  box(x,H+3.84,z+w*.5,4.31,.21,.64,trim,'stone')
  box(x,H+4.57,z+2.96,.193,1.32,.194,0x926542)
}

const gallery={x:6.77,w:2.67,end:17.99,piers:[.55,8.43,17.46]}
const basinSize=(w:number)=>({x:w*.681,u:w*.478,z:4.13,d:4.84})
const hallBay=(w:number)=>(w-1)/Math.round((w-1)/4.53)

/** Only the piers, reflecting pool and projecting columns are solid in
 * the court. The roadway underneath the wider arch stays open. */
export function southBarriers(blocks:Building[]):Polygon[]{
  const b=blocks.find(b=>b.id===hall)
  if(!b)return []
  const {w,q}=axis(b.plan[0][1],b.plan[0][2])
  const rect=(x:number,z:number,u:number,d:number):Polygon=>[[
    q(x-u/2,z-d/2),q(x+u/2,z-d/2),q(x+u/2,z+d/2),q(x-u/2,z+d/2)
  ]]
  const pool=basinSize(w)
  return [
    ...gallery.piers.map(z=>rect(gallery.x,z,gallery.w+.18,1.21)),
    rect(pool.x,pool.z,pool.u+.16,pool.d+.14),
    ...[4,6].map(i=>rect(.5+hallBay(w)*i,.19,1.25,.87))
  ]
}

/** The thin blue reflecting basin lies between the arcade and the avenue.
 * The rim stays inside the existing row of street trees. */
function basin(f:Front,detail:boolean){
  const {box,sill,panel,w}=f,{x,u,z,d}=basinSize(w)
  sill(w*.5,.098,w*.99,.02,6.83,0xbdb6a5,'paving')
  box(x,.188,z,u,.28,d,0x666866,'stone')
  sill(x,.341,u-.39,z-d/2+.18,z+d/2-.18,0x44869d,'glass')
  box(x-.85,.421,z-.35,u-4.61,.245,d-1.14,0x438195,'mosaic')
  sill(x-.85,.552,u-4.63,z-d/2+.224,z+d/2-.924,0x65989d,'glass')
  if(!detail)return
  for(let i=0;i<=8;i++){
    const cx=x+(i/8-.5)*(u-.32)
    box(cx,.402,z+d/2-.18,.392,.63,.424,0x4e5559,'stone')
    box(cx,.736,z+d/2-.18,.44,.109,.454,0x787973,'stone')
  }
  panel(x,.375,z+d/2-.20,u,.185,0x4b4c4b,'stone')
}

/** The western covered passage is visible end-on and broadside in the
 * two official views. Its wider opening straddles e-reconstruction-main. */
function passage(m:Model,f:Front,detail:boolean){
  const {x,w,end,piers}=gallery
  const {q,box}=f
  const a=facade(m,q(x-w/2,0),q(x-w/2,end))
  const b=facade(m,q(x+w/2,end),q(x+w/2,0))
  for(const t of piers){
    box(x,2.42,t,w,4.84,1.09,brick,'brick')
    if(detail)box(x,.434,t,w+.18,.86,1.21,0xaba99c,'stone')
  }
  for(let i=1;i<piers.length;i++){
    const l=piers[i-1]+.545,r=piers[i]-.545
    const center=(l+r)/2
    arch(m,a,detail,center,r-l,3.64,.77,4.84,0,w*.5)
    arch(m,b,detail,end-center,r-l,3.64,.77,4.84,0,w*.5)
  }
  box(x,5.02,end/2,w+.03,.36,end,0xafa998,'stone')
  for(const d of [-1,1])box(x+d*(w/2-.11),5.535,end/2,.244,.69,end,0xbec0b5,'stone')
}

function idmr(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],H=b.height
  const main=b.id===hall,entry=b.id===west
  const front=main?1:0,base=main?5.65:entry?5.41:4.58
  const f=side(m,r,front),depth=main?2.25:2.04
  const inset=r.slice()
  inset[front]=f.q(0,-depth)
  inset[front+1]=f.q(f.w,-depth)
  m.prism([inset],0,base,brick,'brick')
  m.prism(b.plan,base,H-base-.189,grey,'brick')
  hipRoof(m,b,detail)
  const rise=(H-base-.45)/(b.floors-1)
  r.forEach((_,i)=>{
    const face=side(m,r,i),{w,panel,box}=face
    const courtyard=front===i,show=courtyard||i===3&&!main
    const n=Math.round((w-1)/(main?4.53:4.09)),span=(w-1)/n
    const blank=entry&&i===2
    if(courtyard&&entry)gate(m,face,detail,base,depth)
    if(courtyard){
      for(let k=0;k<=n;k++){
        const x=.5+k*span
        if(entry&&Math.abs(x-w/2)<9)continue
        box(x,base/2,-depth/2,1.12,base,depth,grey,'brick')
        if(detail)box(x,.26,-depth/2,1.18,.52,depth+.11,0xa6a599,'stone')
      }
      if(main){
        const x=.5+hallBay(w)*5
        box(x,base+.21,.23,2*span+1.37,1.41,.86,grey,'brick')
        box(x,base+1.07,.23,2*span+1.38,.37,.89,trim,'stone')
        for(const s of [-1,1])box(x+s*span,base*.5,.19,1.25,base,.87,grey,'brick')
      }
    }
    if(detail&&w>14){
      for(let k=0;k<b.floors-1;k++)panel(w/2,base+k*rise,.056,w,.153,0x46484b,'brick')
    }
    for(let k=0;k<n;k++){
      const x=.5+(k+.5)*span
      if(courtyard){
        if(!entry||Math.abs(x-w*.5)>8.59){
          const cap=main?1.45:.67
          const port=main&&(k===4||k===5)
          arch(m,face,detail,x,span-1.12,base-cap-.413,cap,base,.016,depth)
          const h=port?4.33:3.11
          panel(x,h*.5+.132,.128-depth,span-1.46,h,0x35414a,'darkGlass')
          if(detail)for(const t of [-.75,0,.75])panel(x+t,h*.5+.131,.163-depth,.065,h,red)
        }
      }else{
        const nearStart=i===(front+1)%4,nearEnd=i===(front+3)%4
        if((!nearStart||x>depth+.24)&&(!nearEnd||x<w-depth-.24))panel(x,base*.49,.11,span*.49,2.03,0x435564,'darkGlass')
      }
      if(blank&&(k<1||k>=n-1))continue
      for(let j=0;j<b.floors-1;j++){
        const y=base+rise*j
        if(blank&&k===n-2){
          panel(x,y+rise*.51,.091,span*.62,rise*.61,0x46454a)
          if(detail)for(let l=-1;l<=1;l++){
            panel(x+l*span*.192,y+rise*.51,.115,.118,rise*.63,trim)
            panel(x,y+rise*(.51+l*.196),.116,span*.63,.114,trim)
          }
        }else if(blank&&k>=n-5&&j<3){
          const u=span*.79,spring=y+rise*.60
          panel(x,y+rise*.495,.12,u,rise*.799,0x354251,'darkGlass')
          arch(m,face,detail,x,u,spring,.88,y+rise,.213,.075)
          panel(x,y+rise*.163,.246,u,rise*.369,0xbcb8a9,'stone')
          if(detail)for(const d of [-1,0,1])panel(x+d*.817,y+rise*.539,.15,.096,rise*.459,red)
        }else bay(m,face,detail,show,x,y,span,rise,j===b.floors-2,k*3+i*7+j,
          entry&&courtyard&&j===0&&Math.abs(x-w/2)<9)
      }
    }
  })
  if(main){
    passage(m,f,detail)
    basin(f,detail)
    tower(m,f,detail,H)
  }else if(entry){
    // The grey forecourt meets the lane between the two lines of trees.
    f.sill(f.w/2,.039,22.8,1.62,16.97,0xa59f94,'paving')
    const edge=f.w/2-11.4
    f.sill((edge-3.2)/2,.039,edge+3.2,12.29,16.97,0xa59f94,'paving')
  }else f.sill(f.w/2,.039,f.w-1.1,1.62,10.63,0xc9c1b4,'paving')
}

export function southBlock(m:Model,b:Building,detail:boolean){
  if(b.id===north||b.id===south)pitt(m,b,detail)
  else if(isSouthBlock(b))idmr(m,b,detail)
}
