import type {Point,Polygon,Ring,Vec} from '../core/types'
import type {Model} from './api'
import {length,offsetLine,ribbon,wall,type Face} from './wingFrame'

const pale=0xd7d8d5,aluminium=0xa7b4b6,shadow=0x586467
const fenceGreen=0x3e665a,meshGreen=0x597970

function grate(s:Face,x:number,end:number,base:number,top:number,d:number,unit=false){
  const {m,p}=s
  m.quad(p(x,base,d),p(end,base,d),p(end,top,d),p(x,top,d),0xffffff,'courtVent',
    unit?[.011,.013,.489,.987]:[.536,0,.963,1])
}

/** Four levels of vertical louvres and covered windows under B's broad
 * pale parapet. Two slots interrupt the wall only near the auditorium. */
export function serviceWindows(m:Model,ring:Ring,f:number,h:number,detail:boolean){
  const arc=ring.slice(4,11)
  const {strip}=ribbon(m,arc)
  strip(.025,.28,.152,.152,shadow,'stone')
  strip(4*f-.08,h+.061,.16,.16,0xd0d0cb,'plaster')
  strip(h+.061,h+.061,.169,-.14,0x929897)
  strip(4*f-.209,4*f-.074,.199,.199,shadow)
  const windows=arc.slice(0,-1)
  const field=ribbon(m,windows)
  for(let k=0;k<4;k++){
    const y=f*k
    field.strip(y+.066,y+f-.08,.058,.058,0x699499,'glass')
    field.strip(y-.095,y+.14,.187,.187,0x8d9799)
    field.strip(y+.14,y+.14,.188,.045,aluminium)
    if(detail){
      field.strip(y+.026,y+.105,.196,.196,pale)
      field.strip(y+f-.986,y+f-.922,.158,.158,shadow)
    }
  }
  for(let i=0;i<windows.length-1;i++){
    const s=wall(m,windows[i],windows[i+1])
    const {w,panel,box}=s
    const n=[2,4,3,4,1][i],pitch=w/n,wide=i===4
    const gap=wide?.87:pitch*.34
    box(-.066,.066,.23,4*f-.045,-.022,.224,pale,'metal')
    for(let j=0;j<n;j++){
      const x=pitch*j,d=x+pitch-gap,b=x+pitch
      panel(d,b,.13,4*f-.17,.109,0x858d8d)
      if(detail){
        panel(d-.028,d+.034,.18,4*f-.12,.167,aluminium)
        panel(b-.042,b+.048,.18,4*f-.12,.171,pale)
      }
      for(let k=0;k<4;k++){
        const low=k*f+.146,top=(k+1)*f-.156
        const seed=(i*13+j*3+k*7)%13
        const tint=[0x739ea1,0x92babe,0x7eb3b6,0x77a1a1,0x8caeb1,0x678f94][seed%6]
        panel(x+.03,d-.028,low,top,.087,tint,seed===0?'lit':'glass')
        if(!detail)continue
        grate(s,d+.022,b-.039,low,top,.129)
        // Occasional gaps between drawn curtains. Use narrow strips on the
        // same glazed batch so the sky reflection continues across the fold.
        const folds=wide?19:5
        for(let t=0;t<folds;t++){
          const a=x+(d-x)*(t+.37)/folds
          const clear=!wide&&seed===5&&t<2
          panel(a,a+(d-x)*(clear?.93:.267)/folds,low+.02,top-.012,.104,
            clear?0x305565:0x668c91,clear?'darkGlass':'glass')
        }
      }
    }
  }
  const blank=wall(m,ring[9],ring[10])
  blank.box(-.088,blank.w+.04,.04,h,-.07,.169,pale,'plaster')
  for(let i=8;i<=9;i++){
    const {w,panel,box}=wall(m,ring[i],ring[i+1])
    const x=w*(i===8?.67:.31),y=4*f+1.03
    panel(x-.39,x+.39,y,y+2.36,.186,0x283941,'darkGlass')
    if(detail){
      for(const t of [x-.43,x+.43])box(t-.045,t+.045,y-.08,y+2.43,.16,.224,aluminium,'metal')
      panel(x-.398,x+.398,y+.67,y+.758,.211,aluminium)
      box(x-.54,x+.54,y-.112,y,.113,.281,shadow,'stone')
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
      grate(s,a,b,y+.307,top-.015,1.113,true)
      box(a-.019,b+.019,top-.044,top+.024,.234,1.122,0xecece9,'metal')
    }
  }
}
