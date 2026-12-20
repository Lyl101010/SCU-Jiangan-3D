import type { Building, Point, Polygon, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'
import {wenHigh,wenLow,wenSide} from './wenWater'
import {tall,short,side as third} from '../../data/wenxiang.json'

// The low annex and six wings share grey facing brick, pale window lintels
// and rust-red latticework. The west (Law) court stays in colleges.ts.
const brick=0x766f6b, reveal=0x494645, tower=0x635f5c, pale=0xcac6ba, trim=0xe2ded2
const lintel=0x8f8a80, slate=0x505557
const roof=0x60616a, ridge=0x828184, iron=0x353f43, rail=0x959f9e, red=0x853c32
const shadow=0x2d373e, glass=0x54737e, deep=0x385461, tile=0xb4afa4
const dist=(a:Point,b:Point)=>Math.hypot(b[0]-a[0],b[1]-a[1])
function axis(a:Point,b:Point) {
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {...frame(a,yaw),yaw,w:dist(a,b)}
}
function rect(f:ReturnType<typeof axis>,x0:number,x1:number,z0:number,z1:number):Polygon {
  return [[f.q(x0,z0),f.q(x0,z1),f.q(x1,z1),f.q(x1,z0)]]
}

// Archive the entrance edge to make collision and steps available even
// before any render batch has loaded. +Z faces out of the building.
function stair(i:number,a:Point,b:Point,x:number,w:number) {
  return {...axis(a,b),i,a,b,x,w}
}
const entries:Record<string,ReturnType<typeof stair>>={
  w604433536:stair(2,[255.77,-227.07],[267.83,-236.11],7.53,4),
  w604433537:stair(0,[362.21,-301.68],[339.5,-331.92],7.76,6.4),
  w604433538:stair(0,[356.28,-353.12],[401.18,-295.14],36.65,6.4),
  w604433539:stair(1,[387.39,-359.07],[417.45,-382.43],19.05,5.8),
  w604433540:stair(1,[426.84,-388.89],[460.6,-415.46],27.6,6.8),
  w604433541:stair(0,[458.7,-433.06],[485.61,-398.24],21.75,5.6),
  w604433542:stair(3,[494.05,-392.81],[450.91,-360.55],24.4,6.1)
}
export function isWenxiang(b:Building):boolean {
  return b.kind==='arts'&&Object.hasOwn(entries,b.id)
}
function ordered(b:Building) {
  const r=b.plan[0],e=entries[b.id]
  const first=r.reduce((k,p,i)=>dist(p,e.a)<dist(r[k],e.a)?i:k,0)
  const at=(i:number)=>r[(i+r.length)%r.length]
  const sign=dist(at(first+1),e.b)<dist(at(first-1),e.b)?1:-1
  return r.map((_,i)=>at(first+(i-e.i)*sign))
}
const stairs=Object.values(entries), rise=.13, run=.37, landing=1.74
const garden=axis([357.253,-334.023],[361.22,-337.068])
export function wenxiangHeight(x:number,z:number):number {
  if(x<250||x>496||z< -446||z> -219)return 0
  const [a,b]=garden.local([x,z])
  if(a>=0&&a<=garden.w&&b>=0&&b<=15.2)return .18
  for(const f of stairs) {
    const [u,v]=f.local([x,z])
    if(Math.abs(u-f.x)<=f.w*.5&&v>=0&&v<=landing+3*run)
      return rise*(4-Math.max(0,Math.ceil((v-landing)/run)))
  }
  return 0
}

// A walkable stone verge along the east of the centre path. Planting
// belongs to the terrain so a detail swap never adds a second tree.
function courtGarden(m:Model,detail:boolean) {
  const {p,w}=garden
  const d=15.2,s=.22
  m.prism(rect(garden,0,w,0,d),0,.164,tile)
  m.quad(p(s,.18,d-s),p(w-s,.18,d-s),p(w-s,.18,s),p(s,.18,s),0x90ae63,'grass')
  if(!detail)return
  const {box}=wall(m,detail,garden)
  for(const z of [0,d-s])box(0,w,.164,.183,z,z+s,pale)
  for(const x of [0,w-s]){
    box(x,x+s,.164,.183,s,d-s,pale)
    for(let j=1;j<10;j++){
      const v=d*j/10
      m.quad(p(x,.187,v+.012),p(x+s,.187,v+.012),p(x+s,.187,v-.012),p(x,.187,v-.012),reveal)
    }
  }
}

// Keep the measured north boundary. Only the narrow arm spanning the
// courtyard is above the ground. Its last 2.5 m close the gap to wing 538.
function westCourt(r:Ring) {
  const rear=axis(r[3],r[4])
  const [x,z]=rear.local(r[1]),[a,b]=rear.local(r[0])
  const main=[r[0],r[1],rear.q(x-(a-x)*z/(b-z),0),r[4],r[5]]
  const span=axis(r[1],r[2])
  return {main,span,length:span.w+2.57,depth:-span.local(r[3])[1]}
}
const westPiers=[3.5,8.82,17.46,22.76]
const eastSpan=axis([433.51,-394.14],[456.24,-364.53])
const eastPiers=[9.2,18.65,28.1]
// Called in addition to the usual footprint blockers, except for 537 whose
// full polygon would incorrectly close the north exit of the west court.
export function wenxiangBarriers(blocks:Building[]):Polygon[] {
  const out:Polygon[]=[]
  for(const b of blocks) {
    if(!isWenxiang(b))continue
    const e=entries[b.id]
    for(const sign of [-1,1]) {
      const x=e.x+sign*(e.w*.5-.12)
      out.push(rect(e,x-.115,x+.115,0,landing+3*run))
    }
    if(b.id==='w604433537') {
      const {main,span,depth}=westCourt(ordered(b))
      out.push([main])
      for(const x of westPiers)for(const z of [-.4,.4-depth])
        out.push(rect(span,x-.215,x+.215,z-.25,z+.25))
    }
    if(b.id===tall.id){
      const r=ordered(b),side=axis(r[0],r[1]),front=axis(r[1],r[2])
      out.push(rect(front,0,front.w,-.04,.43),rect(side,side.w-tall.tower.depth,side.w,-.12,.27))
    }
    if(b.id===third.id){
      const r=ordered(b),outer=axis(r[2],r[3])
      out.push(rect(outer,0,outer.w,-.04,.46))
    }
    if(b.id===short.id){
      const r=ordered(b),f=axis(r[1],r[2])
      out.push(rect(f,0,f.w+.27,-.06,short.base+.41))
      const end=axis(r[2],r[3])
      out.push(rect(end,.035,end.w,-.08,.376))
    }
    if(b.id==='w604433540')for(const x of eastPiers)for(const z of [-.54,-7.36])
      out.push(rect(eastSpan,x-.215,x+.215,z-.215,z+.215))
  }
  return out
}

/** Intersection of the north-west return with the long wall. Reuse the
 * same seam for the one-storey step in the shell and camera boundary. */
function tallDeck(door:ReturnType<typeof axis>,r:Ring):Polygon {
  const [u,v]=door.local(r[4]),[u1,v1]=door.local(r[3])
  return [[door.q(u+(u1-u)*v/(v-v1),0),r[1],r[2],r[3],r[4]]]
}

function shortDeck(r:Ring):Polygon{
  const f=axis(r[1],r[2]),x=short.glass.left
  const [a,d]=f.local(r[0]),[b,e]=f.local(r[3])
  return [[r[0],r[1],f.q(x,0),f.q(x,d+(x-a)*(e-d)/(b-a))]]
}

type Add=(shape:Polygon,bottom:number,top:number)=>void
export function wenVolumes(b:Building,add:Add){
  const r=ordered(b),court=axis(r[0],r[1])
  const p=b.id===short.id?short:b.id===third.id?third:tall
  const front=p===third?axis(r[2],r[3]):axis(r[1],r[2])
  if(p===third){
    add(b.plan,0,p.height)
    add(rect(front,0,front.w,-.17,.87),0,p.height)
    const end=axis(r[1],r[2])
    add(rect(end,0,end.w,-.07,.45),0,p.height)
  }else if(p===short){
    const g=short.glass
    add(b.plan,0,g.height)
    add(shortDeck(r),g.height,p.height)
    add(rect(front,0,front.w+.32,-.16,short.base+.6),0,5.151)
    add(rect(front,0,g.left,-.24,short.front+.83),4.85,p.height)
    add(rect(front,g.left,g.right+.06,g.lip-g.depth-.1,g.lip+.07),4.72,g.height+.04)
    const east=axis(r[2],r[3])
    add(rect(east,0,east.w,-.13,.43),0,g.height+.04)
    add(rect(axis(r[3],r[0]),21,27.82,-.16,2.19),3.59,3.96)
  }else{
    const upper=b.height-4
    add(b.plan,0,upper)
    add(tallDeck(court,r),upper,b.height)
    add(rect(court,-.75,39.61,-19.69,1.24),upper-.13,upper+2.97)
    const {tower:t,ledge:e}=tall
    add(rect(front,t.left-.47,t.width,-t.depth,.59),0,t.height+.071)
    add(rect(front,e.left,e.right,-.12,e.over),e.height-.6,e.height+.23)
    add(rect(front,0,front.w,-.28,.72),0,p.height)
  }
  // Envelope the slopes by four increasingly narrow horizontal slices.
  for(let j=0;j<4;j++){
    const t=j/4,back=p.back+(p.ridgeDepth-p.back)*t,lip=p.over-(p.ridgeDepth+p.over)*t
    add(rect(front,p.left+p.setback*t,p.right-p.setback*t,-back,lip),
      p.height-.602,p.height+(p.ridge-p.height)*(t+.25))
  }
}

function wall(m:Model,detail:boolean,f:ReturnType<typeof axis>) {
  const {p,yaw}=f
  const panel=(a:number,b:number,y:number,h:number,z:number,color:number,k:Surface='metal')=>
    m.quad(p(a,y,z),p(b,y,z),p(b,h,z),p(a,h,z),color,k)
  const box=(a:number,b:number,y:number,h:number,z:number,d:number,color:number,k:Surface='stone')=>
    m.box(p((a+b)/2,(y+h)/2,(z+d)/2),[b-a,h-y,d-z],color,yaw,k)
  const beam=(a:Vec,b:Vec,w:number,h:number,color:number)=>
    m.beam(p(...a),p(...b),w,h,color,'metal')
  return {...f,m,detail,panel,box,beam}
}
type Wall=ReturnType<typeof wall>

// Recessed curtain wall strips on the stair landings and near each doorway.
function panes(f:Wall,a:number,b:number,y:number,h:number,z:number,cols:number,rows:number) {
  const {panel,detail}=f
  panel(a,b,y,h,z,deep,'glass')
  for(let j=1;j<rows;j++){
    const t=y+(h-y)*j/rows
    panel(a,b,t-.16,t+.12,z+.024,iron)
    if(detail)panel(a,b,t-.13,t-.058,z+.042,rail)
  }
  if(detail)for(let i=0;i<=cols;i++){
    const x=a+(b-a)*i/cols
    panel(x-.036,x+.036,y,h,z+.061,iron)
  }
}
function entry(f:Wall,b:Building) {
  const {x,w}=entries[b.id], a=x-w/2, d=x+w/2
  const {box,panel,detail,beam}=f
  for(let i=0;i<4;i++){
    const z=landing+(3-i)*run
    box(a,d,i*rise,(i+1)*rise,-.036,z,tile)
    if(detail)box(a,d,(i+1)*rise-.043,(i+1)*rise,z-.105,z+.014,pale)
  }
  panel(a+.16,d-.16,.52,3.66,.116,iron)
  const n=w>5?6:4
  for(let i=0;i<n;i++){
    const x0=a+.29+(w-.58)*i/n,x1=x0+(w-.58)/n
    const door=i>=n/2-1&&i<=n/2
    panel(x0+.034,x1-.034,.62,2.9,.147,door?glass:deep,door?'lit':'glass')
    if(detail&&door){
      const p=i<n/2?x1-.14:x0+.14
      box(p-.022,p+.022,1.35,2.08,.15,.246,trim,'metal')
    }
  }
  if(detail)panel(a+.31,d-.31,2.99,3.52,.14,deep,'glass')
  for(const u of [a+.12,d-.12]){
    box(u-.115,u+.115,.52,3.8,-.05,.27,pale)
    box(u-.115,u+.115,.52,3.79,1.23,1.48,rail,'metal')
    beam([u,1.35,1.37],[u,1.35,landing],.071,.071,iron)
    beam([u,1.35,landing],[u,.96,landing+3*run],.071,.071,iron)
    if(detail)for(let i=0;i<=3;i++){
      const z=landing+i*run-.054
      box(u-.028,u+.028,(4-i)*rise,1.36-i*rise,z-.028,z+.028,rail,'metal')
    }
  }
  box(a-.36,d+.36,3.64,3.84,-.03,2.18,shadow,'metal')
  box(a-.39,d+.39,3.84,3.94,-.05,2.19,pale)
  if(detail)for(const u of [x-1.15,x+1.15])
    box(u-.38,u+.38,3.608,3.66,1.1,1.33,trim,'lit')
}

// One deep masonry grid contains pairs of windows, with a louvred strip
// between them. The upper gallery sits behind freestanding red screens.
function bays(f:Wall,a:number,b:number,n:number,h:number,floors:number,
  options:{door?:number;gallery?:boolean;double?:boolean;seed?:number}={}) {
  const {box,panel,detail}=f
  const {door,gallery=false,double=false,seed=0}=options
  const dx=(b-a)/n,base=4.21,step=(h-base)/(floors-1)
  const crown=h-step*(double?2:1)
  const front=gallery?.49:.245
  panel(a,b,.12,base,.025,pale,'stone')
  for(let j=0;j<n;j++){
    const x=a+dx*j,c=x+dx*.5
    if(j!==door)panes(f,x+.42,x+dx-.42,.41,base-.53,.069,4,1)
    for(let k=1;k<floors;k++){
      const y=base+(k-1)*step,t=y+step,upper=y>=crown-.02
      const l=x+(upper?.31:.49),r=x+dx-(upper?.31:.49)
      const y0=y+(upper?.36:.54),y1=t-(upper?.37:.48)
      const variant=(seed+7*j+k*13)%11
      const shade=variant%3===0?glass:deep
      const lit=variant===1||variant===5
      if(!detail){
        panel(l,r,y0,y1,.083,shade,lit?'lit':'glass')
        panel(c-.24,c+.24,y0,y1,.122,upper?iron:rail)
        continue
      }
      panel(l-.08,r+.08,y0-.052,y1+.05,.069,shadow)
      const half=upper?.098:Math.min(.44,dx*.07)
      for(const side of [-1,1]){
        const u=side<0?l:c+half,v=side<0?c-half:r
        panel(u,v,y0+.075,y1-.05,.11,shade,lit&&side<0?'lit':'glass')
        const split=u+(v-u)*(side<0?.63:.37)
        panel(split-.034,split+.034,y0,y1,.145,iron)
        panel(u,v,y0+.63,y0+.702,.16,upper?iron:pale)
      }
      if(!upper) {
        panel(c-half,c+half,y0,y1,.173,slate)
        const rows=gallery?13:7
        for(let i=0;i<rows;i++){
          const v=y0+(y1-y0)*i/rows
          panel(c-half,c+half,v,v+.067,.197,rail)
        }
        for(const u of [c-half,c+half])panel(u-.037,u+.037,y0,y1,.216,pale)
        // Return the two jambs into the window recess.
        for(const u of [l,r])f.m.quad(f.p(u,y0,.057),f.p(u,y1,.057),f.p(u,y1,front),f.p(u,y0,front),reveal,'brick')
        f.m.quad(f.p(l,y0,front),f.p(r,y0,front),f.p(r,y0,.06),f.p(l,y0,.06),lintel,'stone')
        f.m.quad(f.p(l,y1,.06),f.p(r,y1,.06),f.p(r,y1,front),f.p(l,y1,front),reveal,'brick')
      }
    }
  }
  for(let j=0;j<=n;j++){
    const x=a+dx*j
    if(detail) {
      box(x-.195,x+.195,.13,base,-.035,.205,trim)
      box(x-.49,x+.49,base,crown,-.04,front,gallery?lintel:brick,'brick')
      box(x-.135,x+.135,crown,h,-.036,gallery?.8:.34,tower,'brick')
    } else panel(x-.35,x+.35,base,h,.21,gallery?lintel:brick,'brick')
  }
  for(let j=0;j<=floors-(double?3:2);j++){
    const y=base+j*step
    const band=j===0?tower:gallery?lintel:brick
    if(detail)box(a-.36,b+.36,y-.48,y+.54,-.031,front-.035,band,'brick')
    else panel(a,b,y-.3,y+.26,.162,band,'brick')
  }
  if(!gallery)return
  box(a-.38,b+.38,crown+.54,crown+.67,-.04,.64,pale)
  if(double){
    box(a-.76,b+.76,h-step-.24,h-step+.043,-.04,1.47,tower,'brick')
    box(a-.78,b+.78,h-step+.04,h-step+.21,-.09,1.51,pale)
  }
  for(let j=0;j<3;j++) {
    const y=h-.57-.19*j
    panel(a,b,y-.055,y+.055,.65,red)
  }
  if(detail)for(let j=0;j<n*9;j++){
    const x=a+(j+.5)*dx/9
    panel(x-.034,x+.034,h-1.09,h-.48,.69,red)
  }
}

// Each roof has two slopes, a small uplift at both verge tips, a metal
// ridge cap, a double pale drip edge and a dark triangular end vent.
function pitched(f:Wall,a:number,b:number,back:number,front:number,h:number,rise:number) {
  const {m,p,box,beam,detail}=f
  const mid=(front+back)/2
  const end=Math.min(2.7,(b-a)*.1)
  const xs=[a,a+end,b-end,b]
  const up=(i:number)=>i===0||i===3?.22:0
  const top=h+rise
  for(const z of [front,back]){
    for(let i=0;i<3;i++){
      const x=xs[i],y=xs[i+1],p0=h+up(i),p1=h+up(i+1)
      const s=z===front?x:y,t=z===front?y:x
      const A=z===front?p0:p1,B=z===front?p1:p0
      const corner=(u:number,v:number,k:number)=>p(u,v+(top-v)*k,z+(mid-z)*k)
      // Split the slightly ruled surface near both ends to avoid a crease.
      const n=i===1||!detail?1:3
      for(let j=0;j<n;j++)m.quad(corner(s,A,j/n),corner(t,B,j/n),
        corner(t,B,(j+1)/n),corner(s,A,(j+1)/n),roof,'roof')
      m.quad(p(s,A-.31,z),p(t,B-.31,z),p(t,B,z),p(s,A,z),pale,'stone')
      const inner=z===front?z-1.64:z+1.64
      m.quad(p(s,A-.31,inner),p(t,B-.31,inner),p(t,B-.31,z),p(s,A-.31,z),reveal,'wood')
      if(detail){
        beam([x,p0+.025,z],[y,p1+.025,z],.22,.105,rail)
        beam([x,p0-.235,z],[y,p1-.235,z],.16,.058,trim)
      }
    }
    if(detail){
      for(let j=1;j<7;j++) {
        const d=(z-mid)*j/7,v=top-rise*j/7
        box(a+end,b-end,v-.019,v+.034,mid+d-.047,mid+d+.047,ridge,'metal')
      }
    }
  }
  box(a-.12,b+.12,top-.09,top+.16,mid-.178,mid+.178,ridge,'metal')
  for(const side of [-1,1]){
    const x=side===-1?a:b
    const d=(front-back)*.5*side
    m.quad(p(x,h-.3,mid+d),p(x,h-.3,mid-d),p(x,h+.22,mid-d),p(x,h+.22,mid+d),tower,'brick')
    m.quad(p(x,h+.22,mid+d),p(x,h+.22,mid-d),p(x,top,mid-.052*side),p(x,top,mid+.052*side),tower,'brick')
    if(!detail)continue
    const px=x+side*.046
    m.quad(p(px,h+.16,mid+d*.61),p(px,h+.16,mid-d*.61),
      p(px,h+rise*.79,mid-.072*side),p(px,h+rise*.79,mid+.072*side),shadow,'darkGlass')
    for(const z of [front,back]) {
      beam([x,h+.2,z],[x,top,mid],.26,.21,ridge)
      beam([px,h+.14,mid+(z-mid)*.61],[px,h+rise*.81,mid],.12,.13,pale)
    }
    beam([px,h+.14,mid-d*.61],[px,h+.14,mid+d*.61],.12,.12,pale)
    for(let i=-1;i<=1;i++){
      const z=mid+i*d*.255
      beam([px,h+.15,z],[px,h+rise*(i?.51:.79),z],.11,.1,pale)
    }
  }
}
function shaft(f:Wall,a:number,b:number,h:number,n:number) {
  const {box,panel,detail}=f
  panel(a,b,.13,h,.036,tower,'brick')
  const w=(b-a)/4
  for(let i=1;i<=3;i++){
    const x=a+i*w,d=Math.min(.48,w*.24)
    if(!detail)panel(x-d,x+d,.78,h-1.1,.087,deep,'darkGlass')
    else {
      for(let j=0;j<n;j++){
        const y=h*j/n
        panel(x-d,x+d,y+.8,y+h/n-.61,.087,deep,'darkGlass')
        panel(x-.032,x+.032,y+.82,y+h/n-.58,.13,iron)
      }
      box(x-d-.11,x-d,.46,h-.43,.029,.19,brick,'brick')
    }
  }
}

// The ends of the two courtyard wings have mirrored glass stairwells,
// deep brick piers and rectangular, open-sided roof frames.
function stairTower(f:Wall,a:number,b:number,side:number,h:number,n:number) {
  const {box,panel,detail,beam}=f
  const middle=side>0?b-5.12:a+5.12
  const start=side>0?a:middle,end=side>0?middle:b
  const left=side>0?middle:a,right=side>0?b:middle
  box(start,end,4.05,h-2.67,.04,1.1,iron,'metal')
  panes(f,start,end,4.11,h-2.7,1.13,6,n)
  panes(f,start,end,h-2.63,h+.43,.16,6,1)
  box(left,right,4.05,h+2.44,-2.18,1.76,tower,'brick')
  box(start-.04,end+.04,h+1.96,h+2.43,-2.18,.85,tower,'brick')
  const edge=side>0?start+.17:end-.17
  box(edge-.17,edge+.17,4.03,h+2.22,-2.18,.83,tower,'brick')
  if(detail){
    const x=side>0?right-.88:left+.14
    panel(x,x+.74,4.34,h+2.1,1.801,deep,'darkGlass')
    for(let j=0;j<29;j++)panel(x,x+.74,5+.63*j,5.076+.63*j,1.844,iron)
    const v=side>0?right+.031:left-.031
    f.m.quad(f.p(v,4.39,1.51),f.p(v,4.39,.068),f.p(v,h+2.14,.068),f.p(v,h+2.14,1.51),deep,'darkGlass')
    for(let j=0;j<48;j++){
      const y=4.67+.394*j
      beam([v,y,.08],[v,y,1.51],.072,.095,iron)
    }
    // Warm recessed lighting below the projecting curtain wall.
    box(start+.26,end-.26,4.02,4.08,.79,.86,pale,'lit')
  }
}

// The west connector occupies the short arm of 537. Two glass end links
// flank three stone frames. A visitor can pass between the four pier pairs.
function courtLink(m:Model,detail:boolean,c:ReturnType<typeof westCourt>) {
  const {span,length,depth}=c
  const {box,panel}=wall(m,detail,span)
  box(-.08,length,4.32,9.65,-depth,0,deep,'glass')
  box(-.08,length,4.02,4.32,-depth-.08,.08,reveal)
  box(-.08,length,9.65,9.85,-depth-.1,.1,tile,'roof')
  for(const x of westPiers)for(const z of [-.4,.4-depth])
    box(x-.215,x+.215,0,10.43,z-.25,z+.25,tower,'brick')
  for(const side of [-1,1]) {
    const z=side>0?0:-depth
    box(2.92,length-2.92,9.29,10.49,z-.23,z+.23,brick,'brick')
    for(const x of westPiers){
      const half=x===westPiers[0]||x===westPiers[3]?.58:.25
      box(x-half,x+half,4.06,9.34,z-.208,z+.208,brick,'brick')
    }
    for(let j=0;j<3;j++){
      const a=westPiers[j]+.42,b=westPiers[j+1]-.42
      const u=a+(j===0?.28:0),v=b-(j===2?.28:0)
      box(u,v,4.24,8.83,z-.151,z+.151,pale)
      panel(u+.38,v-.38,4.62,8.45,z+.17*side,brick,'brick')
    }
    if(detail){
      for(const x of [1.17,2.27,length-1.17,length-2.27])
        panel(x-.036,x+.036,4.32,9.65,z+.056*side,iron)
      for(const a of [0,length-3.16]) {
        box(a,a+3.16,10.58,10.66,z-.054,z+.054,rail,'metal')
        for(let j=0;j<=8;j++){
          const x=a+j*.395
          panel(x-.024,x+.024,9.8,10.61,z,rail)
        }
      }
    }
  }
}

// Secondary passage positions follow the campus axonometric map. Keep the
// ground open beneath them. Each link belongs to exactly one streaming unit.
function gallery(f:Wall,length:number,width:number,levels:number) {
  const {box,panel,detail}=f
  const top=4.35+levels*3.82
  box(-.32,length+.36,4.35,top,-width,0,deep,'glass')
  for(let i=0;i<=levels;i++){
    const y=4.35+i*3.82
    box(-.35,length+.37,y-.31,y+.18,-width-.079,.079,i===levels?tile:tower,i===levels?'roof':'brick')
  }
  if(detail)for(const z of [.044,-width-.044]){
    const count=Math.round(length/1.52)
    for(let j=1;j<count;j++){
      const x=length*j/count
      panel(x-.043,x+.043,4.35,top,z,iron)
    }
  }
}
function eastCourt(m:Model,detail:boolean) {
  const f=wall(m,detail,eastSpan), {box,w}=f
  gallery(f,w,7.9,2)
  for(const x of eastPiers)for(const z of [-.54,-7.36])
    box(x-.215,x+.215,0,4.14,z-.215,z+.215,pale)
  if(detail)for(let i=0;i<3;i++)
    box(12.9+i*4,15.7+i*4,12.17,12.38,-5.44,-2.46,rail,'metal')
}

function shell(m:Model,plan:Polygon,h:number,y=0) {
  m.prism(plan,y,h-y-.14,brick,'brick')
  m.prism(plan,h-.14,.14,tile,'roof')
}
function annex(m:Model,plan:Polygon,h:number,front:Wall,side:(i:number)=>Wall) {
  shell(m,plan,h)
  for(let i=0;i<4;i++){
    const f=side(i)
    f.box(-.15,f.w+.15,h-.29,h+.16,-.39,.14,pale)
    f.panel(.18,f.w-.18,.14,.68,.05,tower,'brick')
    if(i===2){
      for(const x of [.76,10.47])panes(f,x,x+3.84,1.02,h-.71,.076,3,1)
    }else panes(f,.82,f.w-.82,h-2.12,h-.78,.076,9,1)
  }
  front.box(4.6,10.48,h,h+.37,-8.79,-5.88,iron,'metal')
  front.box(4.51,10.57,h+.37,h+.48,-8.91,-5.77,rail,'metal')
}

/** Both detail variants own a complete shell. Reversing or rotating a
 * polygon ring does not change which side receives the entrance. */
export function wenxiang(m:Model,b:Building,detail:boolean) {
  if(!isWenxiang(b))return
  const r=ordered(b), h=b.height,n=b.floors
  const plan=[r,...b.plan.slice(1)]
  const face=(a:Point,c:Point)=>wall(m,detail,axis(a,c))
  const side=(i:number)=>face(r[i],r[(i+1)%r.length])
  const door=side(entries[b.id].i)
  entry(door,b)
  if(b.id==='w604433536') {
    annex(m,plan,h,door,side)
    return
  }
  if(b.id==='w604433537'){
    const court=westCourt(r),outer=side(4),end=side(5)
    shell(m,[court.main],h)
    courtLink(m,detail,court)
    courtGarden(m,detail)
    stairTower(door,.29,11.92,-1,h,n)
    bays(door,12.36,door.w-.55,4,h,n,{gallery:true})
    bays(outer,1.12,outer.w-.78,7,h,n,{seed:1})
    shaft(end,.32,end.w-6.4,h,n)
    panes(end,end.w-6.29,end.w-.45,.6,h-.72,.105,4,n)
    const back=face(court.main[2],r[4])
    bays(back,1.06,back.w-1.1,3,h,n)
    pitched(outer,-.43,outer.w-5.82,-21.81,1.1,h+.16,2.65)
    return
  }
  if(b.id==='w604433538'){
    const inside=side(3),outer=side(4)
    // One storey lower on the side facing 537. Intersect the inner return
    // with the long west edge, leaving the actual L-shaped plan at grade.
    const top=h-4
    shell(m,plan,top)
    shell(m,tallDeck(door,r),h,top)
    bays(door,7.67,31.91,4,top,n-1,{gallery:true,seed:2})
    stairTower(door,32.34,46.73,1,top,n-1)
    shaft(door,47.13,door.w-7.44,top,n-1)
    wenHigh(m,detail,r)
    bays(outer,.97,outer.w-1.11,7,top,n-1,{seed:3})
    bays(side(5),.69,side(5).w-.72,3,top,n-1)
    shaft(side(2),.42,side(2).w-.48,h,n)
    bays(inside,1.06,inside.w-1.04,8,h,n,{seed:5})
    pitched(door,-.73,39.61,-19.67,1.21,top+.15,2.64)
    gallery(face([454.27,-344.83],[459.67,-348.97]),6.82,5.44,2)
    return
  }

  shell(m,plan,b.id===short.id?short.glass.height:h)
  const end=(i:number)=>{
    const f=side(i)
    shaft(f,.36,f.w-4.48,h,n)
    panes(f,f.w-4.28,f.w-.43,.54,h-.56,.083,3,n)
  }
  switch(b.id) {
    case 'w604433539':
    case 'w604433540':{
      const languages=b.id==='w604433540',back=side(3)
      bays(door,.79,door.w-.75,languages?7:5,h,n,{door:languages?4:2,seed:6})
      bays(back,.84,back.w-.88,languages?7:6,h,n,{seed:7})
      end(0)
      end(2)
      pitched(door,-.61,door.w+.58,languages?-19.22:-18.54,1.11,h+.16,2.42)
      if(languages)eastCourt(m,detail)
      else gallery(face([415.1,-385.35],[424.14,-392.29]),11.4,8.23,3)
      break
    }
    case 'w604433541':{
      bays(door,.66,door.w-.96,7,h,n,{door:3,seed:8})
      wenSide(m,detail,r)
      end(3)
      break
    }
    case 'w604433542':{
      const cap=short.glass.height
      shell(m,shortDeck(r),h,cap)
      wenLow(m,detail,r)
      // The rear entry lies in the third bay. Keep it on its landing.
      const right=door.w-.64,j=entries[b.id].x
      const left=(7*j-2.5*right)/4.5
      bays(door,left,right,7,h,n,{door:2})
      const width=side(1).w-short.glass.left
      panes(door,.59,width-.48,.82,cap-.86,.102,4,n-1)
      shaft(door,width+.18,left-.19,h,n)
      end(0)
      break
    }
  }
}
