import type { Building, Point, Polygon, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

// One entrance per original footprint. Only the projecting portal jambs
// need ground obstacles. The narrower service doors are flush with the wall.
type Site={start:Point,edge:number,at:number,width:number,jamb:number}
const sites:Record<string,Site>={
  w599534382:{start:[-877.04,-486.63],edge:1,at:.50,width:6.36,jamb:.73},
  w599534383:{start:[-855.08,-523.25],edge:0,at:.46,width:3.22,jamb:0},
  w599537885:{start:[-1045.76,-205.44],edge:1,at:.51,width:5.72,jamb:.55},
  w599537886:{start:[-1006.33,-204.10],edge:3,at:.45,width:5.25,jamb:.62},
  w599537887:{start:[-1020.89,-183.01],edge:1,at:.50,width:2.83,jamb:0},
  'e-nw-annex':{start:[-1018.99,-253.00],edge:6,at:.33,width:5.78,jamb:1.34}
}
const warm=0xe5dfd2, white=0xf3f0e8, chalk=0xe7e8e3, granite=0x9b9c99
const steel=0x687786, edge=0xb3bfc5, slate=0x465460, relief=0x626c73
const ice=0x92a5b4, tint=0x637e93, sky=0x547695, bay=0x415c73
const blue=0x6286a6, faded=0x869eb1, sand=0xc7bba9, cementTrim=0xc8c9c5
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const mix=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]

export function isNorthHall(b:Building):boolean {
  return b.kind==='lab'&&Object.hasOwn(sites,b.id)
}

// Anchor the surveyed corners independently of ring start and winding.
function layout(b:Building){
  const s=sites[b.id],r=b.plan[0],n=r.length
  const start=r.reduce((j,v,i)=>distance(v,s.start)<distance(r[j],s.start)?i:j,0)
  const area=r.reduce((a,[x,z],i)=>a+x*r[(i+1)%n][1]-z*r[(i+1)%n][0],0)
  const plan=r.map((_,i)=>r[(start+(area<0?i:-i)+n)%n])
  const sides=plan.map((a,i)=>{
    const b=plan[(i+1)%n],yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
    const w=distance(a,b),x=w*s.at
    return {...frame(a,yaw),yaw,w,x,gate:i===s.edge,site:s}
  })
  return {plan,sides,front:sides[s.edge]}
}
type Side=ReturnType<typeof layout>['front']

export function northHallBarriers(blocks:Building[]):Polygon[] {
  const out:Polygon[]=[]
  for(const b of blocks)if(isNorthHall(b)&&sites[b.id].jamb){
    const {q,x,site:{width,jamb}}=layout(b).front
    for(const u of [x-width/2,x+width/2])
      out.push([[q(u-.155,0),q(u-.155,jamb),q(u+.155,jamb),q(u+.155,0)]])
  }
  return out
}

function wall(m:Model,f:Side,detail:boolean){
  const {p,yaw}=f
  const box=(a:number,b:number,y:number,h:number,v:number,d:number,c:number,k:Surface='stone')=>
    m.box(p((a+b)/2,(y+h)/2,(v+d)/2),[b-a,h-y,d-v],c,yaw,k)
  const panel=(a:number,b:number,y:number,h:number,v:number,c:number,k:Surface='metal')=>
    m.quad(p(a,y,v),p(b,y,v),p(b,h,v),p(a,h,v),c,k)
  return {...f,m,detail,box,panel}
}
type Wall=ReturnType<typeof wall>

// A bilinear patch follows all four real corners, including the skew
// edges of the south sheds. The rise is a shallow parabolic section.
// t=0 and t=1 are the near and far gable, u crosses each span.
function vault(m:Model,r:Ring,eave:number,h:number,paint:number,detail:boolean,
  spans=1,farPaint=paint){
  const [a,b,c,d]=r
  const length=(distance(a,d)+distance(b,c))*.5
  const bands=detail?Math.max(2,Math.round(length/5.3)):0
  const count=spans===1?(detail?12:6):(detail?8:4)
  const cold=paint!==farPaint
  for(let i=0;i<spans;i++){
    const at=(u:number,t:number,y:number):Vec=>{
      const [x,z]=mix(mix(a,d,t),mix(b,c,t),(i+u)/spans)
      return [x,y,z]
    }
    const rise=(u:number)=>eave+.115+4*(h-eave-.115)*u*(1-u)
    for(let k=0;k<count;k++){
      const lo=k/count,hi=(k+1)/count,L=rise(lo),H=rise(hi)
      function strip(t:number,T:number,y:number,color:number){
        m.quad(at(lo,t,L+y),at(hi,t,H+y),at(hi,T,H+y),at(lo,T,L+y),color,'metal')
      }
      strip(0,cold?.47:1,0,paint)
      if(cold)strip(.47,1,0,farPaint)
      // A thin fascia gives even the first arch segment four distinct corners.
      m.quad(at(lo,0,eave),at(hi,0,eave),at(hi,0,H),at(lo,0,L),chalk,'plaster')
      m.quad(at(hi,1,eave),at(lo,1,eave),at(lo,1,L),at(hi,1,H),chalk,'plaster')
      if(!detail)continue
      for(let j=0;j<=bands;j++){
        const t=j/bands
        strip(Math.max(0,t-.054/length),Math.min(1,t+.054/length),.022,
          j===0||j===bands?edge:steel)
      }
    }
    if(i===0)m.quad(at(0,1,eave),at(0,0,eave),at(0,0,rise(0)),at(0,1,rise(0)),steel,'metal')
    if(i===spans-1)m.quad(at(1,0,eave),at(1,1,eave),at(1,1,rise(1)),at(1,0,rise(1)),steel,'metal')
  }
}

function shell(m:Model,r:Ring,top:number,wall:number,roof:number){
  m.prism([r],0,.36,granite)
  m.prism([r],.36,top-.45,wall,'plaster')
  m.prism([r],top-.09,.09,roof,'roof')
}

// Glazing is broken into strips and occasional groups of high windows.
// Two rows of daylight openings do not imply a second storey.
function pane(f:Wall,a:number,b:number,y:number,h:number,seed:number,cols:number,light=false){
  const {panel,detail,m,p}=f
  panel(a,b,y,h,.036,seed%5===0?ice:seed%3===0?bay:tint,light?'lit':'glass')
  if(!detail)return
  for(const u of [a,b]){
    const v=u===a?.16:.036,V=u===a?.036:.16
    m.quad(p(u,y,v),p(u,y,V),p(u,h,V),p(u,h,v),edge,'metal')
    panel(u-.031,u+.031,y,h,.081,white)
  }
  m.quad(p(a,y,.165),p(b,y,.165),p(b,y,.03),p(a,y,.03),white)
  panel(a-.044,b+.044,y-.085,y,.153,edge)
  panel(a-.026,b+.026,h,h+.07,.095,relief)
  for(let j=1;j<cols;j++){
    const u=a+(b-a)*j/cols
    panel(u-.032,u+.032,y,h,.084,chalk)
  }
  if(h-y>1.17)panel(a,b,h-.41,h-.36,.087,edge)
}
function row(f:Wall,n:number,y:number,h:number,ratio:number,seed:number,skip=false){
  const pitch=f.w/n
  for(let i=0;i<n;i++){
    const u=pitch*(i+.5),w=pitch*ratio
    if(skip&&f.gate&&Math.abs(f.x-u)<(w+f.site.width)/2+.28)continue
    pane(f,u-w/2,u+w/2,y,h,seed+i*7,Math.max(2,Math.round(w/1.06)),(seed+5*i)%23===4)
  }
}

function gate(f:Wall,head:number,tone:number,style:'steel'|'fold'|'glass'|'shutter'='steel'){
  const {x,site:{width,jamb},box,panel,detail}=f
  const left=x-width/2,right=x+width/2
  const depth=jamb||.184,glazed=style==='glass'
  panel(left,right,.067,head,.09,slate)
  for(const u of [left,right])box(u-.155,u+.155,.03,head,-.049,depth,tone)
  box(left-.19,right+.19,head,head+.27,-.03,depth+.11,tone)
  box(left-.32,right+.32,head+.27,head+.394,.03,depth+.72,edge,'metal')
  const leaves=glazed?(width>4?6:2):style==='fold'?4:width>4?3:2
  for(let i=0;i<leaves;i++){
    const a=left+.19+(width-.38)*i/leaves,b=a+(width-.38)/leaves
    if(glazed){
      panel(a+.024,b-.024,.12,head-.53,.117,i%2?tint:bay,i===1?'lit':'glass')
      panel(a+.024,b-.024,head-.465,head-.08,.122,sky,'darkGlass')
    }else if(style==='fold'){
      panel(a+.022,b-.022,.11,head-.08,.124,steel)
      panel(a+.13,b-.13,1.48,head-.67,.149,tint,'glass')
      if(detail)panel(a+.13,b-.13,head-1.15,head-1.075,.156,edge)
    }else if(style==='shutter'&&i>0){
      if(i>1)continue
      panel(a+.021,right-.218,.11,head-.09,.132,cementTrim)
      if(detail)for(let j=1;j<18;j++){
        const y=.1+j*(head-.12)/18
        panel(a+.021,right-.218,y,y+.026,.161,steel)
      }
      continue
    }else{
      panel(a+.025,b-.025,.13,head-.09,.124,i===0?steel:edge)
      panel(a+.16,b-.16,head-1.05,head-.47,.15,bay,'glass')
    }
    if(!detail)continue
    if(glazed)panel(b-.022,b+.022,.11,head-.04,.155,edge)
    else if(style!=='fold')for(let j=1;j<=4;j++){
      const y=.13+(head-1.26)*j/5
      panel(a+.04,b-.04,y,y+.021,.154,relief)
    }
    const u=i<leaves/2?b-.14:a+.14
    if(glazed||style==='fold'?Math.abs(i+.5-leaves/2)<1:i===0)
      box(u-.027,u+.027,.94,1.52,.13,.228,white,'metal')
  }
  if(detail)box(x-.77,x+.77,head-.063,head-.008,.21,depth+.18,white,'lit')
}

function pillars(f:Wall,n:number,top:number,c:number){
  if(!f.detail)return
  for(let i=1;i<n;i++){
    const u=f.w*i/n
    if(f.gate&&Math.abs(u-f.x)<f.site.width/2+.37)continue
    f.box(u-.09,u+.09,.36,top-.05,-.023,.162,c)
  }
}

// The pale roof behind the research tower spans east to west. The small
// roof beside the northern boundary has three narrow, parallel curves.
function northPair(m:Model,r:Ring,sides:Side[],h:number,small:boolean,detail:boolean){
  const eave=h-(small?1.04:2.33)
  shell(m,r,eave,small?chalk:warm,edge)
  if(small)vault(m,[r[1],r[2],r[3],r[0]],eave,h,blue,detail,3)
  else vault(m,[r[2],r[3],r[0],r[1]],eave,h,faded,detail)
  for(const [i,side] of sides.entries()){
    const f=wall(m,side,detail),{box,panel,w}=f
    if(small){
      if(i===3)continue // The rear edge coincides with the campus boundary.
      if(i===1){
        for(let j=0;j<3;j++){
          const x=w*(j+.5)/3,d=w/6-.34
          panel(x-d,x+d,.38,4.12,.041,edge)
          panel(x-d+.18,x+d-.18,3.06,3.84,.069,tint,'glass')
          if(detail)for(let k=1;k<5;k++){
            const u=x-d+2*d*k/5
            panel(u-.023,u+.023,.39,4.12,.105,steel)
          }
        }
      }else{
        row(f,5,3.94,4.81,.71,i+1)
        row(f,5,1.34,2.57,.39,29-i,true)
        pillars(f,5,eave,white)
        if(f.gate)gate(f,3.31,steel)
      }
      panel(.05,w-.05,eave-.24,eave,.16,sky)
      continue
    }
    const n=i%2?10:7
    row(f,n,4.76,5.94,.56,5+i)
    row(f,n,1.48,2.53,.46,13+i,true)
    pillars(f,n,eave,white)
    if(f.gate)gate(f,4.24,slate,'fold')
    panel(0,w,eave-.242,eave,.092,steel)
    if(detail){
      for(const u of [.28,w-.28])box(u-.051,u+.051,.3,eave-.06,.035,.146,steel,'metal')
      panel(.4,w-.4,.43,.61,.089,cementTrim)
    }
  }
}

function westShed(m:Model,r:Ring,sides:Side[],h:number,detail:boolean){
  const eave=h-2.49
  shell(m,r,eave,chalk,cementTrim)
  // Satellite colours differ between the south and north halves. Keep a
  // single span on the original polygon, with a subdued change in finish.
  vault(m,[r[1],r[2],r[3],r[0]],eave,h,0x8796a2,detail,1,0x6b8ea8)
  for(const [i,side] of sides.entries()){
    const f=wall(m,side,detail)
    if(i%2===0){
      row(f,9,3.41,4.63,.87,i+9)
      pillars(f,9,eave,edge)
      f.panel(.12,f.w-.12,3.17,3.365,.173,steel)
    }else{
      row(f,5,1.46,2.7,.54,i+3,true)
      row(f,5,4.58,5.22,.74,i+11)
      if(f.gate)gate(f,4.05,sky)
      if(detail){
        f.panel(.25,f.w-.25,eave-.33,eave-.06,.12,sky)
        for(let j=0;j<6;j++){
          const y=eave+.38+j*.104
          f.panel(f.w*.413,f.w*.587,y,y+.059,.054,steel)
        }
      }
    }
  }
}

// Two oblique spans sit on the ten-sided footprint. The low roof between
// them closes the irregular junction without crossing its re-entrant notch.
function bentShed(m:Model,r:Ring,sides:Side[],h:number,detail:boolean){
  const eave=h-2.37
  shell(m,r,eave,warm,sand)
  vault(m,[r[3],r[4],r[5],mix(r[2],r[3],.16)],eave,h,0xb6b6b0,detail)
  vault(m,[r[0],r[1],r[8],r[9]],eave,h-.88,0xbeb7ab,detail)
  for(const [i,side] of sides.entries()){
    const f=wall(m,side,detail),n=Math.max(1,Math.round(f.w/5.46))
    if(i===5||i===6||i===7)continue
    const long=i===9||i===4||i===2
    row(f,n,long?3.85:4.72,long?5.23:5.57,long?.78:.59,i)
    if(i===3||i===9||i===4)row(f,n,1.51,2.82,.54,15+i,true)
    if(f.gate)gate(f,4.14,relief,'shutter')
    if(detail&&long){
      pillars(f,n,eave,cementTrim)
      f.panel(.28,f.w-.28,eave-.236,eave,.19,edge)
    }
  }
}

function shortBlock(m:Model,r:Ring,sides:Side[],h:number,detail:boolean){
  shell(m,r,h-.356,white,sand)
  for(const side of sides){
    const f=wall(m,side,detail),{box,w}=f
    box(.028,w-.028,h-.36,h,-.185,0,warm)
    row(f,Math.round(w/4.2),1.22,3.25,.57,12,true)
    if(f.gate)gate(f,3.18,granite,'glass')
    if(detail)box(.022,w-.022,h-.075,h+.015,-.19,0,edge,'metal')
  }
}

// The position platform shows a light, flat building with blue horizontal
// glazing and a shallow raised rectangle on top. Its name is unresolved.
function annex(m:Model,r:Ring,sides:Side[],h:number,detail:boolean){
  const roof=h-.91
  shell(m,r,roof,white,sand)
  for(const [i,side] of sides.entries()){
    const f=wall(m,side,detail),{panel,box,w,p}=f
    const wrap=i===5||i===6||i===7
    if(w>3.1){
      const n=Math.max(1,Math.round(w/4.08))
      row(f,n,1.05,3.14,wrap?.78:.485,i+2,true)
      if(wrap){
        const end=i===7?18.66:w
        panel(.02,end-.02,5.36,7.52,.067,sky,'glass')
        panel(.02,end-.02,3.56,4.18,.147,sky)
        if(detail){
          const bars=Math.ceil(end/1.39)
          for(let j=1;j<bars;j++){
            const u=end*j/bars
            panel(u-.043,u+.043,5.36,7.52,.109,slate)
          }
          panel(.01,end-.01,6.93,7.01,.137,edge)
          box(0,end,7.5,7.75,-.051,.23,chalk)
          box(0,end,5.18,5.37,-.06,.241,white)
        }
        if(i===7){
          for(let j=0;j<10;j++){
            const x=end+(w-end)*(j+.5)/10
            pane(f,x-.92,x+.92,5.27,7.29,3+j,2)
          }
        }
      }else{
        row(f,n,5.13,7.38,.48,i+19)
        if(w>9.5)pillars(f,n,roof,cementTrim)
      }
      if(f.gate){
        gate(f,3.31,slate,'glass')
        m.quad(p(.05,5.37,.168),p(w*.65,7.18,.168),p(w*.65,7.5,.168),p(.05,6.08,.168),white,'plaster')
        panel(w*.65,w-.03,7.18,7.5,.168,white,'plaster')
      }
    }
    if(detail)box(.066,w-.066,roof-.024,roof+.214,-.165,0,warm)
  }
  // The top rectangle fits inside the broad east-west wing. The notches
  // and the narrower western end remain visible from overhead.
  const f=wall(m,sides[6],detail)
  f.box(3.1,22.36,roof-.04,h-.08,-53.89,-5.43,edge)
  f.box(3.03,22.43,h-.08,h,-53.96,-5.36,0xe5dfcf,'roof')
  if(detail)for(let i=1;i<6;i++){
    const v=-53.91+8.08*i
    f.box(3.18,22.28,h-.013,h+.023,v-.032,v+.032,edge,'metal')
  }
}

export function northHall(m:Model,b:Building,detail:boolean):void {
  if(!isNorthHall(b))return
  const {plan,sides}=layout(b),h=b.height
  switch(b.id){
    case 'w599534382':
    case 'w599534383':northPair(m,plan,sides,h,b.id==='w599534383',detail);break
    case 'w599537885':westShed(m,plan,sides,h,detail);break
    case 'w599537886':bentShed(m,plan,sides,h,detail);break
    case 'w599537887':shortBlock(m,plan,sides,h,detail);break
    case 'e-nw-annex':annex(m,plan,sides,h,detail)
  }
}
