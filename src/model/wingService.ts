import type {Point,Polygon,Ring,Vec} from '../core/types'
import type {Model,Surface} from './api'
import service from '../../data/wing-service.json'
import {length,offsetLine,ribbon,wall,type Face} from './wingFrame'

const pale=0xd7d8d5,aluminium=0xa7b4b6,shadow=0x586467
const fenceGreen=0x3e665a,meshGreen=0x597970

function grate(s:Face,x:number,end:number,base:number,top:number,d:number){
  const {m,p}=s
  m.quad(p(x,base,d),p(end,base,d),p(end,top,d),p(x,top,d),0xffffff,'courtVent',
    [.011,.013,.489,.987])
}

// Run continuous stations across the bends in the mapped curtain wall.
// Splitting a pane at a bend must preserve both jambs and its UV range.
function serviceFront(m:Model,path:Ring){
  const offset=offsetLine(path)
  const stops=[0]
  for(let i=1;i<path.length;i++)stops.push(stops[i-1]+length(path[i-1],path[i]))
  const extent=stops[stops.length-1]
  const panel=(a:number,b:number,y:number,h:number,d:number,colour:number,k:Surface='metal',uv?:[number,number,number,number])=>{
    for(let i=1;i<path.length;i++){
      const start=stops[i-1],end=stops[i]
      const left=Math.max(a,start),right=Math.min(b,end)
      if(right-left<.00001)continue
      const p=(u:number,v:number):Vec=>{
        const [x,,z]=offset(i-1,v,d),[r,,s]=offset(i,v,d)
        const f=(u-start)/(end-start)
        return [x+(r-x)*f,v,z+(s-z)*f]
      }
      const at=(u:number)=>uv?uv[0]+(uv[2]-uv[0])*(u-a)/(b-a):0
      m.quad(p(left,y),p(right,y),p(right,h),p(left,h),colour,k,
        uv?[at(left),uv[1],at(right),uv[3]]:undefined)
    }
  }
  return {panel,extent}
}

/** SCU entrance panorama, looking right. Nine narrow bays and one
 * wide panel precede the blank return. The louvres are between the
 * blue curtains, the white downpipe crosses the second window. */
export function serviceWindows(m:Model,ring:Ring,h:number,detail:boolean){
  const {seams,stops,grilles,depth}=service
  const top=seams[3]
  const path=ring.slice(4,10)
  const {panel,extent}=serviceFront(m,path)
  const {strip}=ribbon(m,ring.slice(4,11))
  strip(.025,.28,.152,.152,shadow,'stone')
  strip(top-.04,h+.061,.16,.16,0xd0d0ce,'plaster')
  strip(h+.061,h+.061,.169,-.14,0x929897)
  strip(top-.095,top+.04,.199,.199,shadow)
  const limit=stops[stops.length-1]
  panel(limit,extent,.04,top,.15,pale,'plaster')
  for(let i=0;i<stops.length;i++){
    const a=i===0?0:stops[i-1],b=stops[i],d=b-grilles[i]
    for(let k=0;k<4;k++){
      const y=k?seams[k-1]:.235,low=y+.127,high=seams[k]-(k===3?.036:.13)
      const seed=(i*3+k*7)%13
      const tint=[0x739ea1,0x92babe,0x7eb3b6,0x77a1a1,0x8caeb1,0x678f94][seed%6]
      panel(a,d,low,high,.103,tint,seed===0?'lit':'glass',[a,low,d,high])
      panel(d,b,low,high,depth,detail?0xffffff:0x979fa1,detail?'courtVent':'metal',[.536,0,.963,1])
      // The mid-rail passes over both louvre and glass. Keep it distinct
      // from the thicker, pale horizontal bands between storeys.
      const mid=(low+high)*.5
      panel(a,b,mid-.042,mid+.029,depth+.025,0x48575b)
      if(detail)panel(a,b,mid+.029,mid+.046,depth+.026,0xaeb2b4)
    }
    for(const u of [d,b]){
      panel(u-.031,u+.031,.26,top,depth+.021,aluminium)
      if(detail)panel(u-.038,u-.014,.26,top,depth+.026,0x59646a)
    }
  }
  for(const y of seams.slice(0,-1)){
    panel(0,limit,y-.136,y+.134,.218,pale)
    panel(0,limit,y-.169,y-.132,.211,shadow)
    if(detail)panel(0,limit,y+.131,y+.158,.217,aluminium)
  }
  // This line separates the entrance side from the gently curved part.
  panel(3.37,3.56,.28,top,.232,0xe3e5e2)
  if(detail)panel(3.55,3.593,.28,top,.234,0x90989b)
  const blank=wall(m,ring[9],ring[10])
  blank.box(-.088,blank.w+.04,.04,h,-.07,.169,pale,'plaster')
  for(const x of [22.67,27.02]){
    const y=17.87
    panel(x-.39,x+.39,y,y+2.36,.186,0x283941,'darkGlass')
    if(detail){
      for(const t of [x-.43,x+.43])panel(t-.039,t+.039,y-.08,y+2.43,.219,aluminium)
      panel(x-.398,x+.398,y+.67,y+.758,.211,aluminium)
      panel(x-.54,x+.54,y-.112,y,.229,shadow,'stone')
    }
  }
}

// Trim the ends to avoid the glazed vestibule and the west wall.
const fenceDepth=1.584
const units=[2,6,4,6,4,2]
function advance(a:Point,b:Point,distance:number):Point{
  const t=distance/length(a,b)
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
}
export function serviceRun(ring:Ring){
  const base=ring.slice(4,11)
  base[0]=advance(base[0],base[1],1.789)
  base[6]=advance(base[6],base[5],1.24)
  const line=offsetLine(base)
  const fence=base.map((_,i):Point=>{
    const [x,,z]=line(i,0,fenceDepth)
    return [x,z]
  })
  const loop=[base[0],...fence,base[6]]
  const plan:Polygon=[[...base,...fence.slice().reverse()]]
  return {base,loop,plan}
}

type Rise=(a:Point)=>number

/** Both horizontal bands follow the grade while the individual posts
 * and outdoor cabinets stay upright. */
function wire(s:Face,detail:boolean,rise:Rise){
  const {m,w,p,q,box}=s
  const n=Math.max(1,Math.ceil(w/2.84))
  const at=(x:number,y:number,z:number)=>p(x,y+rise(q(x,z)),z)
  for(let i=0;i<n;i++){
    const x=w*i/n,y=rise(q(x,0))
    box(x-.03,x+.03,y+.05,y+2.067,-.028,.028,fenceGreen,'metal')
    if(detail)box(x-.095,x+.095,y+.065,y+.161,-.09,.09,shadow,'stone')
  }
  for(const y of [.258,1.997])m.beam(at(0,y,0),at(w,y,0),.052,.054,fenceGreen)
  if(!detail)return
  const panel=(a:number,b:number,y:number,h:number,z:number)=>
    m.quad(at(a,y,z),at(b,y,z),at(b,h,z),at(a,h,z),meshGreen,'metal')
  const count=Math.ceil(w/.113)
  for(let i=0;i<count;i++){
    const x=w*(i+.5)/count
    panel(x-.0041,x+.0041,.268,1.974,.002)
  }
  for(let y=.344;y<1.95;y+=.108)panel(0,w,y,y+.009,.008)
}

export function coolingYard(m:Model,ring:Ring,detail:boolean,rise:Rise){
  const {base,loop}=serviceRun(ring)
  const foot=(a:Point):Vec=>[a[0],.124+rise(a),a[1]]
  const low=(a:Point):Vec=>[a[0],.015,a[1]]
  for(let i=1;i<loop.length;i++){
    const a=loop[i-1],b=loop[i]
    m.quad(low(a),low(b),foot(b),foot(a),0x968f84,'stone')
    wire(wall(m,a,b),detail,rise)
  }
  for(let i=0;i<units.length;i++){
    m.quad(foot(base[i]),foot(loop[i+1]),foot(loop[i+2]),foot(base[i+1]),0xbdbcb2,'stone')
    const s=wall(m,base[i],base[i+1])
    const {box,w,panel}=s
    const n=units[i],pitch=w/n
    for(let j=0;j<n;j++){
      const mid=(j+.5)*pitch,half=Math.min(.494,pitch*.418)
      const y=rise(s.q(mid,.71)),a=mid-half,b=mid+half,top=y+1.848+((j+i)%3)*.027
      box(a,b,y+.098,y+.301,.45,1.013,shadow,'metal')
      box(a,b,y+.30,top,.267,1.093,0xe4e5e0,'metal')
      if(!detail){
        panel(a+.08,b-.08,y+.392,top-.193,1.103,0x3b474b)
        continue
      }
      grate(s,a,b,y+.307,top-.015,1.113)
      box(a-.019,b+.019,top-.044,top+.024,.234,1.122,0xecece9,'metal')
    }
  }
}
