import type { Building, Point, Ring, Vec } from '../core/types'
import { signedArea } from '../core/geometry'
import { frame, type Model, type Surface } from './api'

// No functional labels. Only the long roof is well resolved in the
// university illustration. The other profiles are conservative estimates.
type Cover='vault'|'gable'|'hip'|'lean'
type Site={
  cover:Cover; spring:number; sheet:number; wall:number
  front:'north'|'south'; bays:number; highLight?:boolean
}
const sites:Record<string,Site>={
  'e-nw-hall':{cover:'vault',spring:4.67,sheet:0xabc4d2,wall:0xe6e2d9,front:'south',bays:22,highLight:true},
  'e-nw-a':{cover:'gable',spring:4.35,sheet:0x688ca3,wall:0xd6d8d3,front:'south',bays:7},
  'e-nw-b':{cover:'gable',spring:4.41,sheet:0x7895a7,wall:0xd7d4c8,front:'south',bays:6,highLight:true},
  'e-west-services':{cover:'hip',spring:4.15,sheet:0x66899f,wall:0xe1dbcd,front:'north',bays:4},
  'e-west-a':{cover:'lean',spring:3.82,sheet:0xbaafa0,wall:0xd4caba,front:'north',bays:3,highLight:true},
  'e-west-b':{cover:'gable',spring:3.92,sheet:0xbcbfbb,wall:0xdbd8ce,front:'north',bays:5}
}

const length=(a:Point,b:Point)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const mix=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const lift=([x,z]:Point,h:number):Vec=>[x,h,z]
const rim=0x9ba7aa, slate=0x718087, putty=0xd9d9d2

export function isLowRoof(b:Building){
  return Object.hasOwn(sites,b.id)&&b.plan.length===1&&b.plan[0].length===(b.id==='e-nw-b'?6:4)
}

// On these six oblique plans the southernmost corner is always southwest.
// Use the original vertices so neither roof caps nor texture seams extend
// over the trimmed university boundary or the return of the L-shaped hall.
function order(points:Ring){
  const start=points.reduce((j,p,i)=>p[1]>points[j][1]?i:j,0)
  const step=signedArea(points)<0?1:-1
  return points.map((_,i)=>points[(start+step*i+points.length)%points.length])
}

function wall(m:Model,a:Point,b:Point,s:Site,side:'front'|'rear'|'end',detail:boolean){
  const w=length(a,b),yaw=Math.atan2(a[1]-b[1],b[0]-a[0]),{p}=frame(a,yaw)
  const h=s.spring
  const pane=(x:number,y:number,width:number,height:number,depth:number,tint:number,mat:Surface='metal')=>
    m.quad(p(x-width/2,y-height/2,depth),p(x+width/2,y-height/2,depth),
      p(x+width/2,y+height/2,depth),p(x-width/2,y+height/2,depth),tint,mat)
  const bar=(x:number,y:number,width:number,height:number,d:number,tint:number,mat:Surface='metal')=>
    m.box(p(x,y,d/2+.01),[width,height,d],tint,yaw,mat)

  const hall=s.cover==='vault'
  if(detail){
    bar(w/2,h-.115,w,.18,.158,rim)
    pane(w/2,.43,w,.076,.026,rim,'stone')
  }
  if(side==='end'){
    if(w>8&&detail){
      // A small high louvre with a recessed dark backing.
      const y=h-.89, width=Math.min(3.33,w*.18)
      pane(w/2,y,width+.18,.94,.029,putty)
      pane(w/2,y,width,.79,.04,0x4e6065)
      for(let j=-2;j<=2;j++)pane(w/2,y+j*.146,width,.051,.058,rim)
    }
    return
  }
  const count=side==='front'?s.bays:Math.max(2,Math.round(w/(hall?5.8:5.25)))
  const step=w/count
  const entry=side==='front'?(hall?12:Math.floor(count/2)):-1
  for(let i=0;i<count;i++){
    const x=step*(i+.5)
    if(i&&detail){
      if(hall||i%2===0)bar(i*step,h*.49,.142,h*.96,.083,putty,'plaster')
      else pane(i*step,h*.49,.04,h*.95,.026,0xb5bbb9)
    }
    if(i===entry){
      const dw=Math.min(step*.69,hall?3.25:1.93),dh=hall?3.42:2.62
      pane(x,dh/2,dw+.26,dh+.11,.046,0x424e51)
      if(!detail)continue
      for(const d of [-1,1]){
        pane(x+d*dw*.25,dh/2+.019,dw*.5-.03,dh-.11,.059,slate)
        pane(x+d*dw*.25,dh-.475,dw*.5-.22,.58,.078,0x415b68,'darkGlass')
        bar(x+d*.093,1.05,.033,.32,.102,putty)
      }
      bar(x,dh+.13,dw+.55,.155,.235,putty,'plaster')
      continue
    }
    if(!hall&&side==='rear'&&i%3===1)continue
    const high=s.highLight||side==='rear'
    const y=high?h-1.23:2.04,wh=high?(hall?.91:.78):1.42
    const ww=step*(hall?.91:high?.57:.51)
    if(detail)pane(x,y,ww+.16,wh+.175,.026,0x888f8d,'stone')
    pane(x,y,ww,wh,.044,hall?0x75929b:0x607987,'darkGlass')
    if(!detail)continue
    const n=hall?5:Math.max(2,Math.round(ww/.96))
    for(let j=1;j<n;j++)pane(x+ww*(j/n-.5),y,.052,wh+.026,.059,putty)
    if(!high)pane(x,y+.235,ww,.055,.063,putty)
    bar(x,y-wh/2-.083,ww+.24,.083,.159,putty,'stone')
  }
  if(detail){
    for(const x of [.255,w-.255]){
      bar(x,h/2,.088,h-.12,.111,slate)
      for(const y of [.54,h-.57])bar(x,y,.134,.072,.145,rim)
    }
  }
}

// Each horizontal strip interpolates a pair of surveyed end edges.
// The western houses have more subdued pitches than the blue north roofs.
function cover(m:Model,[a,b,c,d]:Ring,style:Cover,spring:number,crown:number,
               color:number,detail:boolean){
  const lengthwise=(length(a,b)+length(d,c))*.5
  const base=spring+.127
  const sections=style==='vault'?(detail?12:6):style==='lean'?1:2
  const rows=detail?Math.max(3,Math.round(lengthwise/(style==='vault'?5.8:2.35))):1
  function rail(i:number){
    const t=i/sections
    const rise=style==='lean'?1-t:style==='vault'?4*t*(1-t):1-Math.abs(t*2-1)
    const y=base+(crown-base)*rise
    const inset=style==='hip'?rise*.242:0
    const from=mix(a,d,t),to=mix(b,c,t)
    return (u:number,h=y)=>lift(mix(from,to,inset+u*(1-2*inset)),h)
  }
  for(let i=0;i<sections;i++){
    const s=rail(i),n=rail(i+1)
    if(style!=='hip'){
      m.quad(s(0,spring),s(0),n(0),n(0,spring),putty,'plaster')
      m.quad(n(1,spring),n(1),s(1),s(1,spring),putty,'plaster')
    }
    const width=detail?.039/lengthwise:0
    for(let j=0;j<rows;j++){
      const u=j/rows,v=(j+1)/rows
      m.quad(s(u),s(v-width),n(v-width),n(u),j%3===1?color-0x030403:color,'metal')
      if(detail)m.quad(s(v-width),s(v),n(v),n(v-width),j===rows-1?rim:slate,'metal')
    }
  }
  for(const side of [0,sections]){
    const r=rail(side)
    m.quad(r(0,spring),r(1,spring),r(1),r(0),slate,'metal')
  }
  if(style==='hip'){
    for(const side of [0,1]){
      const low=rail(0)(side),high=rail(1)(side),far=rail(2)(side)
      const mid=lift(mix(side?b:a,side?c:d,.5),base)
      // Split the triangular hip down its centre. The quad diagonal runs
      // from ridge to the midpoint on the eave, so both triangles have area.
      m.quad(high,low,mid,far,color,'metal')
      m.quad(rail(0)(side,spring),low,far,rail(2)(side,spring),slate,'metal')
      if(detail){
        m.beam(low,high,.083,.076,rim)
        m.beam(far,high,.083,.076,rim)
        m.beam(low,mid,.071,.055,slate)
        m.beam(mid,far,.071,.055,slate)
      }
    }
  }
  if(detail&&(style==='gable'||style==='hip'))m.beam(rail(1)(0),rail(1)(1),.144,.087,rim)
}

export function lowRoof(m:Model,b:Building,detail:boolean){
  if(!isLowRoof(b))return
  const s=sites[b.id],r=order(b.plan[0])
  m.prism([r],0,.395,0x858b88,'stone')
  m.prism([r],.395,s.spring-.395,s.wall,'plaster')
  for(let i=0;i<r.length;i++){
    const side=i===0?'south':i===r.length-2?'north':'end'
    wall(m,r[i],r[(i+1)%r.length],s,side==='end'?'end':side===s.front?'front':'rear',detail)
  }
  if(r.length===4){
    cover(m,r,s.cover,s.spring,b.height,s.sheet,detail)
    return
  }
  // Short lower roof over the eastern return. Project the notch wall to
  // the opposite edge without spanning the missing southeast corner.
  const [a,b0,c,d,e,f]=r
  const dx=e[0]-f[0],dz=e[1]-f[1],ux=c[0]-b0[0],uz=c[1]-b0[1]
  const t=((b0[0]-f[0])*uz-(b0[1]-f[1])*ux)/(dx*uz-dz*ux)
  const cut=mix(f,e,t)
  cover(m,[a,b0,cut,f],'gable',s.spring,b.height,s.sheet,detail)
  cover(m,[c,d,e,cut],'lean',s.spring,s.spring+.452,0x9aaeba,detail)
}
