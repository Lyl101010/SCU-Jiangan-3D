import type { Building, Point, Polygon, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

// The institute faces the lake. The unnamed candidate behind it has its
// own frame facing the courtyard. The two structures share no ground mesh.
const institute='w599534386', candidate='e-nw-c'
const tile=0xf0ece2, trim=0xf8f6ed, cement=0xc0bfb8, base=0x908f87
const charcoal=0x555457, basalt=0x49484a, recess=0x343a42, sill=0xd0cfc8
const steel=0x76808a, aluminium=0xbdc4c8, dark=0x28333c, blue=0x495f72
const light=0x748896, dusk=0x435268, ochre=0xb19d89
const title='四川大学新能源与低碳技术研究院'

export function isEnergy(b:Building):boolean {
  return b.kind==='lab'&&(b.id===institute||b.id===candidate)
}

function axis(a:Point,b:Point){
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {...frame(a,yaw),a,b,yaw,w:Math.hypot(b[0]-a[0],b[1]-a[1])}
}
const south=axis([-773.98,-386.22],[-716.45,-397.51])
const west=axis([-747.10,-449.08],[-742.82,-417.72])
function ordered(b:Building):Ring {
  const r=b.plan[0], f=b.id===institute?south:west
  const dist=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const i=r.reduce((best,p,j)=>dist(p,f.a)<dist(r[best],f.a)?j:best,0)
  const at=(j:number)=>r[(i+j+r.length)%r.length]
  const dir=dist(at(1),f.b)<dist(at(-1),f.b)?1:-1
  return r.map((_,j)=>at(dir*j))
}

// Front landing, four risers, and a 1:12 descent to the right. The first
// riser begins on the 7 cm plaza. The passage behind the right pier stays open.
const door=12.56, left=door-4.2, right=door+4.2, landing=2.78
const rise=.15, run=.38, floor=.07, top=floor+4*rise, foot=landing+3*run
const slopeEnd=right+7.2, rampWidth=2.05
const rampY=(x:number)=>floor+(slopeEnd-x)/12
export function energyHeight(x:number,z:number):number {
  if(x< -767||x> -749||z< -392||z> -383)return 0
  const [u,v]=south.local([x,z])
  if(v<0||v>foot||u<left||u>slopeEnd)return 0
  if(u>right)return v<=rampWidth?rampY(u):0
  return top-rise*Math.max(0,Math.ceil((v-landing)/run))
}
export function energyBarriers(blocks:Building[]):Polygon[] {
  const out:Polygon[]=[]
  function stop({q}:typeof south,a:number,b:number,v:number,V:number) {
    out.push([[q(a,v),q(a,V),q(b,V),q(b,v)]])
  }
  for(const b of blocks)if(isEnergy(b)){
    if(b.id===institute){
      stop(south,left,left+.72,0,2.64)
      stop(south,right-.72,right,rampWidth,2.64)
      stop(south,left,left+.19,2.64,foot)
      stop(south,right-.19,right,2.64,foot)
      stop(south,right-.05,slopeEnd,rampWidth-.12,rampWidth)
    }else{
      for(const u of [8.21,16.29])stop(west,u-.32,u+.32,0,1.33)
    }
  }
  return out
}

function facade(m:Model,a:Point,b:Point,detail:boolean){
  const f=axis(a,b),{p,yaw}=f
  const quad=(a:Vec,b:Vec,c:Vec,d:Vec,tone:number,k:Surface='stone')=>
    m.quad(p(...a),p(...b),p(...c),p(...d),tone,k)
  const panel=(u:number,U:number,y:number,Y:number,v:number,tone:number,k:Surface='metal')=>
    quad([u,y,v],[U,y,v],[U,Y,v],[u,Y,v],tone,k)
  const box=(u:number,U:number,y:number,Y:number,v:number,V:number,tone:number,k:Surface='stone')=>
    m.box(p((u+U)/2,(y+Y)/2,(v+V)/2),[U-u,Y-y,V-v],tone,yaw,k)
  const bar=(a:Vec,b:Vec,size:number,tone=steel)=>m.beam(p(...a),p(...b),size,size,tone,'metal')
  return {...f,detail,m,panel,quad,box,bar}
}
type Face=ReturnType<typeof facade>

// A shared opening includes the recessed jambs, stone sill and transom.
// The light upper panels in the institute photos are louvres or fanlights.
function opening(f:Face,x:number,width:number,y:number,height:number,n:number,seed:number,
  depth=.15,awning=false,paint=tile){
  const {detail,panel,quad}=f
  const l=x-width/2,r=x+width/2,t=y+height,glass=.044
  const pane=seed%5===0?light:seed%3===0?dusk:blue
  panel(l,r,y,t,glass,pane,seed%19===0?'lit':'glass')
  panel(l,r,t+.32,t+1.05,glass,seed%6?base:steel)
  if(!detail)return
  const hi=t+1.05
  quad([l,y,depth],[r,y,depth],[r,y,glass],[l,y,glass],trim)
  quad([l,hi,glass],[r,hi,glass],[r,hi,depth],[l,hi,depth],base)
  for(const u of [l,r]){
    const a=u===l?depth:glass,b=u===l?glass:depth
    quad([u,y,a],[u,y,b],[u,hi,b],[u,hi,a],sill)
    panel(u-.028,u+.028,y,hi,.071,aluminium)
  }
  panel(l-.035,r+.035,y-.088,y,depth+.008,trim)
  panel(l,r,t-.049,t,.071,aluminium)
  panel(l,r,t,t+.32,depth,paint,'mosaic')
  for(let i=0;i<4;i++){
    const h=t+.384+i*.168
    panel(l,r,h,h+.042,.081,sill)
  }
  for(let j=1;j<n;j++){
    const u=l+width*j/n
    panel(u-.033,u+.033,y,hi,.089,trim)
  }
  if(awning){
    const mid=y+.61*height
    panel(l,r,mid-.036,mid+.034,.087,aluminium)
    quad([l+.04,y+.05,depth+.31],[r-.04,y+.05,depth+.31],[r-.04,mid,.095],[l+.04,mid,.095],light,'glass')
    panel(l,r,y,y+.065,depth+.311,aluminium)
  }
}

// The outer skin is split around each window. A narrow band between
// adjacent openings keeps the depth visible when looking along the wall.
function bays(f:Face,start:number,end:number,y:number,Y:number,count:number,level:number,
  wide:boolean,paint=tile,depth=.15,variant=0){
  const {panel,detail}=f
  const pitch=(end-start)/count
  const low=y+.74, high=low+1.71, head=high+1.05
  if(detail){
    panel(start,end,y,low,depth,paint,'mosaic')
    panel(start,end,head,Y,depth,paint,'mosaic')
  }else if(paint===charcoal)panel(start,end,y,Y,.02,paint,'brick')
  let edge=start
  for(let j=0;j<count;j++){
    const pair=wide&&j===0
    const n=pair?2:4,span=pair?2.57:Math.min(1.05,pitch*.134)
    for(let i=0;i<n;i++){
      const x=start+pitch*(j+.5+(i-(n-1)/2)*(pair?.401:.199))
      const seed=level*17+j*9+i*11+variant
      if(detail)panel(edge,x-span/2,low,head,depth,paint,'mosaic')
      opening(f,x,span,low,1.71,pair?4:1,seed,depth,level>0&&!pair&&seed%41===3,paint)
      edge=x+span/2
    }
  }
  if(detail)panel(edge,end,low,head,depth,paint,'mosaic')
}

function screen(f:Face,a:number,b:number,y:number,h:number,n:number,rows:number,lightGrid=false){
  const {panel,detail}=f,post=lightGrid?aluminium:dark
  panel(a,b,y,h,.043,lightGrid?light:dusk,'darkGlass')
  const cols=detail?n:Math.ceil(n/2)
  for(let j=1;j<cols;j++){
    const x=a+(b-a)*j/cols
    panel(x-.039,x+.039,y,h,.085,post)
  }
  for(let j=1;j<rows;j++){
    const t=y+(h-y)*j/rows
    panel(a,b,t-.045,t+.045,.11,post)
  }
}

function parapet(f:Face,h:number){
  const {w,box}=f
  box(0,w,h-.56,h,-.22,.159,tile,'mosaic')
  if(f.detail)box(-.025,w+.025,h,h+.058,-.256,.186,sill,'metal')
}

// Daylight through the entrance, dark spandrel over the leaves, and
// narrow stainless handles. The annex has no nameplate or inscription.
function lobby(f:Face,x:number,w:number,y:number,h:number){
  const {panel,box,detail}=f
  const a=x-w/2,step=w/6
  panel(a-.31,a+w+.31,y,h,.086,recess)
  for(let i=0;i<6;i++){
    const l=a+i*step,r=l+step
    panel(l+.03,r-.03,y+.055,h-.7,.126,i%2?blue:dusk,i===1||i===4?'lit':'glass')
    if(!detail)continue
    panel(l+.03,r-.03,h-.63,h-.09,.123,blue,'darkGlass')
    box(l-.027,l+.027,y,h,.119,.164,aluminium,'metal')
    if(i===2||i===3){
      const u=i===2?r-.125:l+.125
      box(u-.021,u+.021,y+.66,y+1.49,.169,.244,sill,'metal')
    }
  }
  if(detail)panel(a-.11,a+w+.11,h-.69,h-.621,.159,aluminium)
}

function porch(f:Face){
  const {box,bar,panel,quad,p,yaw,m,detail}=f
  for(let j=0;j<4;j++){
    const v=foot-j*run,y=top-(3-j)*rise
    box(left,right,j?y-rise:.01,y,-.012,v,basalt)
    if(detail)box(left+.19,right-.19,y-.043,y,v-.007,v+.022,sill,'metal')
  }
  // Side ramp, capped with a continuous walking surface. Leave both
  // the lower end and a 1.9 m gap behind the right pier unobstructed.
  quad([right,top,rampWidth],[slopeEnd,floor,rampWidth],[slopeEnd,floor,0],[right,top,0],cement,'paving')
  quad([right,.006,rampWidth],[slopeEnd,.006,rampWidth],[slopeEnd,floor,rampWidth],[right,top,rampWidth],base)
  for(const u of [left+.095,right-.095]){
    box(u-.095,u+.095,.045,top+.052,2.62,foot,cement)
    box(u-.032,u+.032,top+.035,top+.93,2.681,2.745,steel,'metal')
    box(u-.032,u+.032,top+.041,top+.59,foot-.081,foot-.017,steel,'metal')
    bar([u,top+.93,2.67],[u,top+.585,foot],.066)
  }
  const side=rampWidth-.06
  const rails=detail?[.51,.92]:[.92]
  for(const height of rails)bar([right,top+height,side],[slopeEnd,floor+height,side],.063,aluminium)
  for(let i=0;i<=5;i++){
    const x=right+(slopeEnd-right)*i/5,h=rampY(x)
    box(x-.034,x+.034,h-.022,h+.93,side-.033,side+.033,steel,'metal')
  }
  panel(left+.32,right-.32,top,4.45,.063,basalt,'brick')
  lobby(f,door,4.6,top,3.82)
  box(left,left+.72,top,4.45,-.054,2.64,charcoal,'brick')
  box(right-.72,right,top,4.45,rampWidth,2.64,charcoal,'brick')
  box(left,right,4.45,6.42,-.031,2.64,charcoal,'brick')
  box(left+.72,right-.72,4.395,4.45,.08,2.61,sill)
  panel(left+.76,right-.76,3.82,4.42,.21,0x291e21)
  if(!detail)return
  box(door-1.76,door+1.76,4.346,4.396,.84,1.05,trim,'lit')
  panel(door+2.69,door+3.28,1.7,2.19,.112,ochre)
  m.sign(title+'\nINSTITUTE OF NEW ENERGY AND LOW-CARBON TECHNOLOGY',
    p(door,5.03,2.679),6.95,.94,yaw,0xfffaf1,'sans-serif')
  m.sign('INELT',p(door,5.872,2.685),1.68,.56,yaw,0x90cd56,'sans-serif')
}

function mainRoof(f:Face,h:number){
  const {box,quad,bar,m,p,yaw,detail}=f
  // A small, raised return of the western stair glazing projects above
  // the roof line. The thin solar panel is visible in the older banner.
  box(.06,4.85,h-.60,h+3.05,-19.24,-12.14,tile,'mosaic')
  box(.025,4.92,h+3.05,h+3.17,-19.29,-12.09,sill,'roof')
  const x=f.w*.505
  for(let i=-3;i<=3;i++){
    const u=x+i*4.56
    bar([u,h-.61,-.41],[u,h+2.25,-.41],.065)
    if(detail)bar([u,h+1.18,-.41],[u,h-.61,-1.54],.055)
  }
  bar([x-14.31,h+.49,-.41],[x+14.31,h+.49,-.41],.059)
  m.sign(title,p(x,h+1.398,-.318),29.65,2.32,yaw,0xb4201d,'sans-serif')
  const rack=(a:number,b:number,back:number,front:number,c:number)=>
    quad([a,h+.04-front*.49,front],[b,h+.04-front*.49,front],
      [b,h+.04-back*.49,back],[a,h+.04-back*.49,back],c,'darkGlass')
  rack(7.11,11.68,-2.69,-.54,0x344861)
  for(const u of [7.38,11.41]){
    bar([u,h-.61,-2.69],[u,h+1.36,-2.69],.064)
    bar([u,h-.61,-.54],[u,h+.31,-.54],.064)
  }
  if(!detail)return
  for(let j=0;j<=5;j++){
    const u=7.11+j*.914
    bar([u,h+.32,-.54],[u,h+1.37,-2.69],.044,aluminium)
  }
  for(const z of [-.54,-1.615,-2.69])
    bar([7.11,h+.059-z*.49,z],[11.68,h+.059-z*.49,z],.034,aluminium)
  for(let j=1;j<=5;j++){
    const u=f.w*j/6
    box(u-.023,u+.023,h-.555,h-.52,-19.34,-.29,sill,'metal')
  }
}

// A shallow setback behind the ground-floor piers changes the silhouette
// without creating a public passage through the original building polygon.
function mainBuilding(m:Model,r:Ring,h:number,detail:boolean){
  const [sw,se,ne,nw]=r
  const front=facade(m,sw,se,detail),back=facade(m,ne,nw,detail)
  const end=facade(m,nw,sw,detail),east=facade(m,se,ne,detail)
  const {w,box,q}=front,pitch=w/7
  const a=2*pitch+.61,b=w-.76,low=4.29
  const lower=[sw,q(a,0),q(a,-.94),q(b,-.94),q(b,0),se,ne,nw]
  m.prism([r],0,.16,base)
  m.prism([lower],.16,low-.16,tile,'mosaic')
  m.prism([r],low,h-low-.66,tile,'mosaic')
  m.prism([r],h-.66,.1,cement,'roof')
  for(const side of [front,back,end,east])parapet(side,h)
  const portico=facade(m,q(a,-.94),q(b,-.94),detail)
  for(let i=0;i<5;i++){
    const u=a+(b-a)*i/5,step=(b-a)/5
    box(u-.25,u+.25,.16,low,-.44,.124,trim,'mosaic')
    screen(portico,u-a+.65,u-a+step-.62,.84,3.77,6,2,true)
    if(detail){
      box(u-.263,u+.263,.16,.44,-.45,.135,base)
      box(u+.93,u+step-.94,low-.085,low-.024,-.7,-.54,trim,'lit')
    }
  }
  box(a-.25,b+.12,low-.23,low,-.48,.15,tile,'mosaic')
  const start=(level:number)=>.37+level*3.92
  for(let j=0;j<5;j++){
    const y=start(j),Y=j===4?h-.56:start(j+1)
    bays(front,0,j===0?pitch:w,y,Y,j===0?1:7,j,true)
    bays(back,0,back.w,y,Y,7,j,false,tile,.145,6)
    // The west return has a broad blank wall in front of the glazed stair.
    opening(end,8.55,1.13,y+.74,1.71,1,j+4)
    if(detail)end.panel(.34,7.51,y+.05,y+.262,.147,cement)
    for(const u of [5.8,12.6,14.26,15.92])opening(east,u,.94,y+.74,1.71,1,j+Math.round(u))
  }
  screen(end,.42,7.42,.52,h-.58,6,15)
  for(let i=1;i<5;i++){
    const y=start(i)
    end.box(.32,7.5,y-.38,y+.34,-.12,.177,tile,'mosaic')
  }
  mainRoof(front,h)
  screen(end,.56,7.28,h+.08,h+2.61,6,2)
  if(detail){
    for(const u of [.13,7.63])end.box(u-.13,u+.13,.3,h-.12,-.07,.203,trim,'mosaic')
    for(const x of [0,w]){
      const d=x===0?1:-1
      box(x-.09,x+.09,low,h-.56,-.082,.156,tile,'mosaic')
      box(x-.09,x+.09,.3,h-.56,-19.81,-19.53,tile,'mosaic')
      front.panel(x+d*.338-.028,x+d*.338+.028,low,h-.56,.161,sill)
    }
  }
  porch(front)
}

// The west elevation in the 2020 construction photograph shows a pale
// corner, three darker storeys, two deeply framed rows, and a narrow slot.
// Its correspondence with this footprint is probable, not confirmed.
function courtyardBuilding(m:Model,r:Ring,h:number,detail:boolean){
  const [nw,sw,se,ne]=r
  const front=facade(m,nw,sw,detail),north=facade(m,ne,nw,detail)
  const rear=facade(m,se,ne,detail),southEnd=facade(m,sw,se,detail)
  const {box,q,w,panel}=front
  const corner=5.16,end=20.49,slot=22.16,step=3.93
  const y0=.34,split=y0+3*step
  const upper=[nw,q(corner,0),q(corner,-.61),q(end,-.61),q(end,0),sw,se,ne]
  m.prism([r],0,y0,base)
  m.prism([r],y0,split-y0,tile,'mosaic')
  m.prism([upper],split,h-split-.66,trim,'mosaic')
  m.prism([r],h-.66,.1,cement,'roof')
  for(const side of [front,rear,southEnd,north])parapet(side,h)
  const inset=facade(m,q(corner,-.61),q(end,-.61),detail)
  const pitch=(end-corner)/4
  for(let level=0;level<5;level++){
    const y=y0+level*step,Y=level===4?h-.56:y+step
    screen(front,.56,corner-.52,y+.48,y+3.34,4,3,true)
    screen(north,north.w-6.33,north.w-.46,y+.48,y+3.34,5,3,true)
    if(level<3){
      if(level)bays(front,corner,end,y,Y,2,level,false,charcoal,.158,7)
      else{
        panel(corner,end,y,Y,.026,charcoal,'brick')
        if(detail)front.quad([corner,Y,.026],[end,Y,.026],[end,Y,.158],[corner,Y,.158],basalt)
        for(const u of [6.26,7.46,18.15,19.38])
          opening(front,u,.94,y+.61,1.84,1,Math.round(u),.15,false,charcoal)
      }
    }else{
      for(let i=0;i<4;i++){
        const x=i*pitch
        for(const j of [1,2])opening(inset,x+j*pitch/3,1.02,y+.66,1.78,1,17*i+j+level,.146,j===1&&level===3)
        box(corner+x-.154,corner+x+.154,y,Y,-.65,.164,trim,'mosaic')
        box(corner+x,corner+x+pitch,y,y+.42,-.65,.166,trim,'mosaic')
        if(detail)box(x+corner+.21,x+corner+pitch-.21,y+.4,y+.48,-.51,.126,sill)
      }
      box(end-.22,end+.09,y,Y,-.67,.163,trim,'mosaic')
    }
    // The shadow line and the return wall separate the dark central wing
    // from the white end. The true recess depth is unknown.
    panel(end+.13,slot-.1,y+.23,Y-.28,.084,recess,'darkGlass')
    box(end+.02,slot,y-.13,y+.23,-.021,.24,tile)
    if(detail)panel(end+.19,end+.26,y+.23,Y-.28,.109,base)
    bays(front,slot,w-1.72,y,Y,1,level,false,trim,.141,9)
    opening(front,w-.93,.75,y+.72,1.84,1,level+7)
    for(const f of [north,southEnd,rear]){
      const n=f===rear?4:f===north?2:3
      const margin=f===north?7.26:1.15
      const dx=(f.w-margin-1.15)/n
      for(let i=0;i<n;i++){
        const u=1.15+dx*(i+.5)
        for(const offset of [-1.38,1.38])
          opening(f,u+offset,2.12,y+.71,1.78,2,level*11+i*7+Math.sign(offset),.138)
      }
    }
  }
  box(0,corner,h-.64,h+2.54,-6.68,0,tile,'mosaic')
  box(-.04,corner+.04,h+2.54,h+2.68,-6.73,.058,sill,'roof')
  screen(front,.64,corner-.49,h+.16,h+2.04,4,2,true)
  screen(north,north.w-6.21,north.w-.56,h+.16,h+2.04,5,2,true)
  if(detail){
    for(const x of [corner-.14,slot-.11,w-.12])
      box(x-.101,x+.101,.3,h-.56,-.048,.192,tile,'mosaic')
    for(let i=1;i<=4;i++){
      const u=w*i/5
      box(u-.026,u+.026,h-.563,h-.51,-22.83,-.35,sill,'metal')
    }
  }
  // Keep the entrance level with the courtyard. Avoid deriving a sign,
  // destination or a public route from an unfinished construction photo.
  for(const u of [8.21,16.29])box(u-.32,u+.32,.02,3.71,-.082,1.33,ochre)
  box(7.89,16.61,3.71,4.9,-.04,1.33,ochre)
  box(8.53,15.97,3.65,3.71,.07,1.28,basalt)
  lobby(front,12.25,5.13,.076,3.58)
}

export function energy(m:Model,b:Building,detail:boolean):void {
  if(!isEnergy(b))return
  const r=ordered(b)
  if(b.id===institute)mainBuilding(m,r,b.height,detail)
  else courtyardBuilding(m,r,b.height,detail)
}
