import type {Vec} from '../core/types'
import type {Model,Surface} from './api'

type Bay={p:(x:number,y:number,z:number)=>Vec;yaw:number;outer:number;w:number;index:number}
const porcelain=0xf1e5d7,peach=0xd1ae97,silver=0x9c9e99,ink=0x373737
const sans='"Noto Sans CJK SC","Microsoft YaHei",sans-serif'

export function panel(m:Model,e:Bay,detail=true){
  return (x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Surface='metal')=>{
    if(detail)m.box(e.p(x,y,z),[w,h,d],c,e.yaw,s)
    else{
      const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5,f=z+d*.5
      m.quad(e.p(l,b,f),e.p(r,b,f),e.p(r,t,f),e.p(l,t,f),c,s)
    }
  }
}

// The coloured strip projects in front of the slab. Above it is a much
// taller, pale tiled parapet with salmon-coloured inset frames. The rail
// remains visible against the recessed row of second-floor windows.
export function northBand(m:Model,e:Bay,detail:boolean){
  const {w,outer:z,index}=e,x=w/2,box=panel(m,e)
  box(x,4.65,z-.022,w+.007,.982,.143,porcelain,'plaster')
  box(x,3.886,z+.137,w+.021,1.006,.21,porcelain,'plaster')
  box(x,4.185,z+.248,w+.024,.142,.041,0xdf6536)
  box(x,3.823,z+.248,w+.024,.318,.041,0x066454)
  box(x,3.508,z+.248,w+.024,.137,.041,0xc23339)
  const trim=panel(m,e,detail)
  const n=Math.round(w/1.28)
  if(detail)for(let j=1;j<n;j++)box(w*j/n,3.887,z+.273,.026,.976,.021,0xc3bba9)
  for(const y of [4.47,4.996])trim(x,y,z+.06,w,.064,.032,peach,'plaster')
  for(let j=0;j<n;j++){
    const step=w/n
    if(detail)box(.139+step*j,4.73,z+.06,.063,.496,.031,peach,'plaster')
    trim(.44+step*j,5.224,z-.027,.045,.364,.063,silver)
  }
  trim(x,5.382,z-.026,w,.057,.068,silver)
  trim(x,3.343,z+.109,w,.067,.269,0x805446)
  trim(x,3.262,z+.101,w,.071,.193,ink)
  if(detail&&index===20){
    // A generic description. No logo, promotion or copied signage.
    box(w*.35,3.83,z+.311,3.05,.707,.078,0xf8f4e5)
    m.sign('生活超市',e.p(w*.35,3.833,z+.371),2.91,.744,e.yaw,0x12655b,sans,0,.43)
  }
}

// A cloth with a stitched edge caught at five points. Low-frequency folds
// change the silhouette from the two ends. Do not reproduce notice text.
export function cloth(m:Model,e:Pick<Bay,'p'>,x0:number,x1:number,y:number,z:number,h:number){
  const edge=(t:number,s:number)=>{
    const bow=Math.sin(4*t*Math.PI)**2
    return e.p(x0+(x1-x0)*t,y-h*s-.062*bow,
      z+.041*bow+.026*Math.sin(t*22*Math.PI)*(.33+s))
  }
  for(let j=0;j<36;j++){
    const a=j/36,b=(j+1)/36
    m.quad(edge(a,1),edge(b,1),edge(b,0),edge(a,0),j%3?0xbd3035:0xb82d32,'plaster')
    for(const s of [.05,.955])m.beam(edge(a,s),edge(b,s),.016,.018,0xe2a367)
    if(j%9===0)m.beam(edge(a,0),e.p(x0+(x1-x0)*a,y+.098,z-.057),.019,.019,0x63534a)
  }
  m.beam(edge(1,0),e.p(x1,y+.098,z-.057),.019,.019,0x63534a)
}

export function casework(m:Model,e:Bay,detail=true){
  const {p,w,index,yaw}=e,box=panel(m,e,detail)
  const notice=(x:number,y:number,a:number,h:number,c:number,light:number)=>{
    box(x,y,.253,a,h,.09,c)
    if(!detail)return
    box(x,y+h*.336,.311,a*.79,h*.151,.023,light)
    // Three different insets break up the large colour blocks in closeup.
    box(x-.046*a,y+.032*h,.308,.686*a,.253*h,.023,0xe5dcd0)
    for(let i=0;i<3;i++)box(x-.049*a,y-h*(.202+i*.082),.309,a*(i===2?.39:.67),h*.037,.021,light)
  }
  if(index===20){
    const rim=0x99513a
    if(detail)cloth(m,e,.715,w-.10,3.282,e.outer+.163,.491)
    else box(.715+(w-.815)*.5,3.018,e.outer+.145,w-.815,.49,.08,0xbd3035,'plaster')
    for(const s of [-1,1]){
      const x=w*.626+s*1.112
      box(x,1.48,.258,.132,2.606,.119,rim)
      if(detail)box(x,1.48,.323,.022,2.606,.022,0xd38f5a)
    }
    box(w*.626,2.824,.236,2.396,.107,.158,rim)
    box(w*.626,2.925,.201,2.65,.096,.183,ink)
    for(const [a,b] of [[.395,w*.626-1.212],[w*.626+1.2,w-.18]]){
      const width=b-a,x=(a+b)/2
      box(x,1.456,.186,width,.118,.038,0x2f8075)
      box(x,.763,.191,width,.58,.056,0xd16b32)
      box(x,.961,.224,width,.044,.036,0xf2ca90)
      if(detail)for(let i=0;i<4;i++)box(a+(i+.5)*width*.25,1.448,.214,.105,.072,.027,0xd0d7b9)
    }
    box(3.746,1.291,.266,.967,1.941,.081,0x902d2c)
    box(3.746,1.291,.314,.844,1.849,.049,0xcd3034)
    if(detail)m.sign('超\n市',p(3.746,1.473,.346),.53,1.098,yaw,0xfff4dc,sans,0,.5)
    notice(1.83,1.762,.703,.776,0xede3cf,0x855147)
    notice(w-.571,1.54,.609,1.909,0xb8362b,0xf3dda4)
    if(detail)for(let j=0;j<3;j++)box(6.813+.258*j,1.868,.178,.231,.366,.026,j===1?0xe6d8bc:0xb8cabf)
  }else{
    // A smaller amber fascia and different-sized displays in the next bay.
    box(w*.51,3.42,.382,w-.336,.831,.158,0xcd6330)
    if(detail)m.sign('便民服务',p(w*.51,3.427,.477),2.38,.596,yaw,0xffe8bf,sans,0,.42)
    notice(.739,1.675,.695,.947,0xefeddf,0x993425)
    notice(w-1.273,1.423,.656,1.963,0x20799d,0xe7eeee)
    notice(w-.591,1.21,.54,1.655,0xe1e2db,0x296882)
    box(w*.507,1.153,.307,w-.519,.062,.019,0xba3636)
    box(w*.51,2.931,.32,w-.41,.068,.128,0x553832)
  }
}

// Fine vertical divisions with open lights and a high band of transoms.
// The lower section of the open light is darker than a glazed pane.
export function topWindows(m:Model,e:Bay,detail=true){
  const {w,outer:z,p,index}=e,box=panel(m,e,detail)
  const n=Math.max(4,Math.round((w-.5)/.976)),span=(w-.463)/n,left=.43
  for(let j=0;j<=n;j++){
    const x=left+j*span
    box(x,10.089,z+.187,.051,2.328,.109,silver)
    if(j===n||(j+index*2)%4!==1)continue
    const right=x+span-.032,a=x+.033
    box((a+right)/2,9.731,z+.167,right-a,1.417,.026,0x231e1d)
    if(!detail)continue
    const shade=(x:number,t:number)=>p(x,10.46-.292*t,z+.261+.202*t)
    m.quad(shade(a,1),shade(right,1),shade(right,0),shade(a,0),0x61747e,'glass')
    m.beam(shade(a,1),shade(right,1),.048,.056,ink)
    for(const at of [a,right])m.beam(shade(at,0),shade(at,1),.039,.044,silver)
  }
  box(w/2,10.458,z+.204,w,.065,.104,silver)
  box(w/2,11.176,z+.215,w,.116,.147,ink)
  box(w/2,9.011,z+.159,w,.075,.176,ink)
  box(w/2,8.116,z+.143,w,.147,.251,0x816f62)
  box(.22,11.878,z+.168,.567,.343,.637,porcelain,'plaster')
  box(.219,11.623,z+.192,.476,.168,.612,0xc7b7aa,'plaster')
}

// The first bend on the opposite side has a bright frieze with a circular
// inset and little blocks of coloured tile, unlike the recessed studio bay.
export function southFrieze(m:Model,e:Bay){
  const {w,outer:z,p,index}=e,box=panel(m,e)
  const x=w/2,b=index===18
  box(x,4.572,z+.054,w-.079,.864,.106,b?0x68c5cd:0xedb14a)
  box(w*.815,4.572,z+.116,w*.267,.859,.044,b?0xf0b451:0x6bc3c9)
  const centre=w*.811
  const circle=(j:number)=>{
    const t=(j+.5)*Math.PI/8
    return p(centre+.326*Math.sin(t),4.57+.326*Math.cos(t),z+.154)
  }
  for(let i=0;i<7;i++)
    m.quad(circle(15-i),circle(14-i),circle(1+i),circle(i),0xf6f2db,'plaster')
  for(const s of [1,-1])box(centre+s*.052,4.59,z+.162,.053,.343,.033,b?0xcc8c42:0x348484)
  for(let j=0;j<5;j++)box(w*(.188+j*.093),4.607,z+.124,w*.067,.125,.024,porcelain)
  box(w*.368,4.398,z+.124,w*.373,.046,.023,0xffedce)
  if(!b)return
  box(x,3.882,z+.026,w,.534,.245,0xe6e1d2,'plaster')
  const colours=[0x2768a4,0xe7ae2f,0x277a51,0xaa3143]
  for(let j=0;j<4;j++){
    for(let k=0;k<6+j;k++)box(.92+.437*k+.125*j,3.686+.131*j,z+.18,.41,.114,.083,colours[j])
  }
}
