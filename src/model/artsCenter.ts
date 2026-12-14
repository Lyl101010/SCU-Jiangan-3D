import type { Building, Point, Polygon } from '../core/types'
import { frame, type Model, type Surface } from './api'

// Same u (north-east), v (south-east) frame as e-art-center in additions.py.
// The plan and oblique views constrain the massing. Openings are estimates.
const yaw=37*Math.PI/180
const site=frame([576,-245],yaw)
const podium=16.7
const roof=56
const front=-30
const lobby=11
const pale=0xebe6d9, stone=0xd6cebd, reveal=0x6c706d, trim=0x9d8b71
const sash=0x404f54, apron=0x929897, zinc=0xb4b7b3
const glass=[0x728f98,0x66858f,0x7c9aa1,0x829da2,0x71939d,0x65808c]
const supports=[-1,1].flatMap(side=>[
  {u:lobby+side*9.6,v:front-3.2,w:.62,d:.76},
  {u:lobby+side*11.4,v:front-.72,w:1.06,d:1.52},
])

// Ground keeps b.plan. Only these four pieces extend beyond it at eye level.
export function artsCenterBarriers(blocks:Building[]):Polygon[] {
  if(!blocks.some(b=>b.id==='e-art-center'))return []
  return supports.map(({u,v,w,d})=>[[
    site.q(u-w/2,v-d/2),site.q(u+w/2,v-d/2),
    site.q(u+w/2,v+d/2),site.q(u-w/2,v+d/2),
  ]])
}

// Exterior is positive depth. Each edge is given in the direction seen from
// outside, including the two non-orthogonal segments at the rear.
function facade(m:Model,a:Point,b:Point){
  const [x,z]=site.q(...a),[xx,zz]=site.q(...b)
  const angle=Math.atan2(z-zz,xx-x)
  const {p}=frame([x,z],angle)
  const width=Math.hypot(xx-x,zz-z)
  function pane(l:number,r:number,y:number,top:number,d:number,c:number,s:Surface='metal'){
    m.quad(p(l,y,d),p(r,y,d),p(r,top,d),p(l,top,d),c,s)
  }
  function box(l:number,r:number,y:number,top:number,d0:number,d1:number,c:number,s:Surface='metal'){
    m.box(p((l+r)/2,(y+top)/2,(d0+d1)/2),[r-l,top-y,d1-d0],c,angle,s)
  }
  return {width,pane,box}
}
type Wall=ReturnType<typeof facade>

// Keep the long horizontal ribbons and vertical breaks at both distances.
// The closer model adds recessed window divisions and projecting fins.
function windows(w:Wall,y0:number,top:number,rows:number,bays:number,detail:boolean,seed:number,deep=false){
  const {width,pane,box}=w
  const end=deep ? .54 : Math.min(1.4,width*.095)
  const pitch=(width-2*end)/bays,dy=(top-y0)/rows
  const pier=deep ? .16 : Math.min(.81,pitch*.17)
  for(let j=0;j<rows;j++){
    const y=y0+j*dy,bottom=y+(deep ? .39 : .79),head=y+dy-(deep ? .36 : .63)
    const tint=glass[(j*5+seed)%glass.length]
    if(!detail){
      for(let k=0;k<bays;k+=3){
        const lit=(k+j*2+seed)%7===0
        pane(end+k*pitch,end+Math.min(k+3,bays)*pitch,bottom,head,.07,tint,lit?'lit':'glass')
      }
      continue
    }
    pane(end-.08,width-end+.08,bottom-.09,head+.08,.033,sash)
    for(let k=0;k<bays;k++){
      const x=end+k*pitch
      const l=x+pier*.34,r=x+pitch-pier*.34
      const lit=(k*13+j*7+Math.floor(k/3)+seed)%9<2
      pane(l,r,bottom,head,.065,glass[(k*5+j*7+seed)%glass.length],lit?'lit':'glass')
      const shift=l+(r-l)*(k%2 ? .69 : .31)
      pane(shift-.037,shift+.037,bottom,head,.098,sash)
    }
    pane(end,width-end,head-.61,head-.55,.112,sash)
    if(!deep)box(end-.17,width-end+.17,bottom-.17,bottom-.06,-.02,.25,pale,'stone')
    else if(j<rows-1)pane(end,width-end,head+.14,head+.5,.04,reveal)
  }
  for(let i=0;i<=bays;i++){
    const x=end+i*pitch
    const color=deep?zinc:i%3===0?pale:stone
    if(detail)box(x-pier/2,x+pier/2,y0+.22,top-.22,-.042,deep ? .28 : .39,color,deep?'metal':'stone')
    else pane(x-pier/2,x+pier/2,y0+.22,top-.22,.135,color,'stone')
  }
  if(y0<1)box(.11,width-.11,.05,.38,-.01,.11,reveal,'stone')
  pane(.1,width-.1,top-.21,top,.04,reveal)
}

// Main volume. The broad pale strips on opposite sides of the darker middle
// persist in the two look directions. The terrace levels cannot be counted.
function upper(m:Model,detail:boolean){
  const slab=(l:number,r:number,a:number,b:number,y:number,t:number,c:number,s:Surface='stone')=>
    m.box(site.p((l+r)/2,(y+t)/2,(a+b)/2),[r-l,t-y,b-a],c,yaw,s)
  const fore=-25.6,rear=40.8,link0=-.2,link1=15.2
  const west=-1.35,east=21.5
  for(const side of [-1,1]){
    const left=side<0?-20.6:east,right=side<0?west:43.6
    const top=side<0?roof-.65:roof
    const inner=side<0?right:left
    slab(left,right,fore,rear,podium-.1,top-.32,0xdcd7c9,'plaster')
    slab(left-.19,right+.19,fore-.18,rear+.18,top-.32,top,pale)
    slab(left+.45,right-.45,fore+.4,rear-.4,top,top+.03,side<0?0xc5c6be:0xd4d4cb,'roof')
    const outside=side<0?facade(m,[left,fore],[left,rear]):facade(m,[right,rear],[right,fore])
    const start=facade(m,[right,fore],[left,fore])
    const back=facade(m,[left,rear],[right,rear])
    windows(outside,podium,top-.72,10,15,detail,1+side)
    windows(start,podium,top-.72,10,5,detail,5+side,true)
    windows(back,podium,top-.72,10,5,detail,3+side)
    for(const [v0,v1] of [[fore,link0],[link1,rear]]){
      const wall=side<0?facade(m,[inner,v1],[inner,v0]):facade(m,[inner,v0],[inner,v1])
      windows(wall,podium,top-.72,10,6,detail,4+side)
    }
    const terrace=side<0?facade(m,[inner,link1],[inner,link0]):facade(m,[inner,link0],[inner,link1])
    windows(terrace,roof-3.96,top-.72,1,4,detail,side+2)
    // The darker transverse patch near the middle of each roof is shown
    // without assigning an equipment type or adding tall roof structures.
    slab(left+3,right-3,3.15,12.55,top+.025,top+.48,apron,'roof')
    if(detail){
      for(let i=0;i<5;i++)slab(left+3.58,right-3.58,3.8+i*1.86,4.76+i*1.86,top+.48,top+.56,zinc,'metal')
      for(const u of [left+.26,right-.26])slab(u-.12,u+.12,fore+.06,rear-.06,top,top+.33,pale)
      for(const v of [fore+.17,rear-.17])slab(left+.38,right-.38,v-.11,v+.11,top,top+.33,pale)
    }
  }
  const mid=roof-4.2
  slab(west-.06,east+.06,link0,link1,podium-.07,mid,apron,'plaster')
  slab(west,east,link0-.12,link1+.12,mid,mid+.19,zinc,'roof')
  windows(facade(m,[east,link0],[west,link0]),podium,mid-.14,9,7,detail,1,true)
  windows(facade(m,[west,link1],[east,link1]),podium,mid-.14,9,7,detail,5,true)
  // Central roof decks remain solid all the way down to ground level.
  for(const [a,b] of [[fore+.6,link0-.3],[link1+.3,rear-.6]]){
    slab(west+.5,east-.5,a,b,podium-.08,podium+.23,apron,'roof')
    if(detail)for(let i=1;i<=8;i++){
      const u=west+.5+(east-west-1)*i/9
      slab(u-.045,u+.045,a+.2,b-.2,podium+.23,podium+.29,zinc,'metal')
    }
  }
}

// The eastern projection has a distinct, lower roof. Keep a larger solid
// wall across the hall and a continuous glazed band close to the ground.
function annex(m:Model,detail:boolean){
  const sides=[facade(m,[69,-13],[46,-13]),facade(m,[69,18],[69,-13]),facade(m,[46,18],[69,18])]
  for(const [n,w] of sides.entries()){
    const {width,pane,box}=w
    const count=n===1?9:7
    windows(w,.13,5.05,1,count,detail,n,true)
    pane(.12,width-.12,5.2,15.65,.047,0xc1b7a4,'plaster')
    pane(.38,width-.38,13.78,15.49,.078,0x61747a,'glass')
    box(n===2 ? .48 : .15,width-(n===0 ? .48 : .15),5.04,5.28,-.035,.51,pale,'stone')
    for(let j=0;j<=count;j++){
      const x=.43+j*(width-.86)/count
      if(detail)box(x-.132,x+.132,5.22,15.7,-.01,.39,0xe2d9c6,'stone')
      else pane(x-.132,x+.132,5.22,15.7,.116,pale,'stone')
    }
    if(detail)for(let k=1;k<5;k++)pane(.21,width-.21,5.28+k*1.68,5.31+k*1.68,.068,0x9f988b)
  }
  m.box(site.p(57.65,podium+.04,2.5),[21.5,.09,29.9],0xc5c6c0,yaw,'roof')
}

function entrance(m:Model,detail:boolean){
  const {box,pane}=facade(m,[lobby+11,front],[lobby-11,front])
  pane(0,22,.1,15.77,.045,sash)
  for(let i=0;i<12;i++){
    const x=i*22/12
    pane(x+.048,x+22/12-.048,4.73,15.58,.094,glass[(i+2)%6],i%5===2?'lit':'glass')
    if(detail)box(x-.04,x+.04,4.87,15.65,.08,.22,zinc)
  }
  for(const y of [5.03,8.67,12.4,15.59])box(.02,21.98,y,y+.16,.071,.29,zinc)
  for(const {u,v,w,d} of supports){
    const rise=d>1?15.91:4.75
    m.box(site.p(u,rise/2,v),[w,rise,d],pale,yaw,'stone')
    if(detail)m.box(site.p(u,.25,v),[w+.036,.4,d+.036],reveal,yaw,'stone')
  }
  box(-.96,22.96,15.73,16.25,-.02,1.5,pale,'stone')
  box(-.42,22.42,4.64,4.89,-.05,4.22,reveal)
  box(-.48,22.48,4.89,5.07,-.025,4.32,trim)
  box(-.48,22.48,5.07,5.18,-.06,4.37,pale,'stone')
  box(.01,21.99,.076,.143,-.015,.277,apron,'stone')
  // Three pairs of glazed entrance doors, set back under the level canopy.
  for(let i=0;i<3;i++){
    const x=3.95+7.05*i
    pane(x-3.44,x+3.44,.12,4.62,.086,0x546e76,'darkGlass')
    for(const j of [-1,1]){
      const mid=x+j*.67
      pane(mid-.625,mid+.625,.17,3.18,.137,0x536e76,'glass')
      if(!detail)continue
      box(mid-.66,mid+.66,.14,.28,.116,.19,zinc)
      box(x+1.33*j-.046,x+1.33*j+.046,.1,3.28,.119,.205,zinc)
      box(x+.147*j-.027,x+.147*j+.027,.84,1.72,.132,.24,0xc4bbab)
    }
    box(x-1.39,x+1.39,3.17,3.31,.115,.23,zinc)
    if(detail){
      box(x-.024,x+.024,.156,3.17,.117,.197,sash)
      pane(x-3.39,x+3.39,1.12,1.191,.161,0xc8c7ba)
      for(const j of [-1,1])box(x+j*2.37-.04,x+j*2.37+.04,.09,4.64,.094,.188,apron)
    }
  }
  if(detail){
    for(let i=1;i<12;i++){
      const x=i*22/12
      box(x-.04,x+.04,4.54,4.64,.25,4.13,zinc)
    }
    for(const d of [1.3,3.72])box(.2,21.8,4.51,4.57,d-.052,d+.052,0xd5cdb5,'lit')
  }
}

export function artsCenter(m:Model,b:Building,detail:boolean){
  m.prism(b.plan,0,podium-.63,stone,'plaster')
  m.prism(b.plan,podium-.63,.31,reveal,'metal')
  m.prism(b.plan,podium-.32,.32,pale,'stone')
  const edges:[Point,Point,number][]=[
    [[-1,front],[-36,front],8], [[46,front],[23,front],5],
    [[-36,front],[-36,-18],3], [[-36,-18],[-21,-18],3],
    [[-21,-18],[-21,43],14], [[-21,43],[40,46],14],
    [[40,46],[46,42],2], [[46,42],[46,18],6], [[46,-13],[46,front],4],
  ]
  for(let i=0;i<edges.length;i++){
    const [a,z,n]=edges[i],wall=facade(m,a,z)
    windows(wall,.14,5.05,1,n,detail,i,true)
    windows(wall,5.16,15.92,3,n,detail,i+2)
    // Stop at the return of the short western projection.
    wall.box(i===4 ? .48 : .1,wall.width-.1,5.04,5.28,-.04,.48,pale,'stone')
  }
  upper(m,detail)
  annex(m,detail)
  entrance(m,detail)
}
