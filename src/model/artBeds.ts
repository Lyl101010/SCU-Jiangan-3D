import type {Model} from './api'
import type {Point,Ring,Vec} from '../core/types'
import {insideRing,seeded} from '../core/geometry'
import {model} from '../../data/art-skylights.json'
import {spur,green} from './artLawnPlan'
import {garden,hedge,screenAt} from './artCourtPlan'

type Random=()=>number
type LeafWriter=Pick<Model,'quad'>

// Draw a small leafy crown using the same two branch masks as the
// south lawn. Keep the bottom in the bed and vary the upward tilt.
function leaves(m:LeafWriter,random:Random,x:number,y:number,z:number,w:number,h:number,color:number,a:number,light=1){
  const dx=w*.5*Math.cos(a),dz=w*.5*Math.sin(a)
  const u=random()>.5?.5:0,side=h*(random()-.5)*.47
  const l=x-dz*side/w,r=z+dx*side/w
  m.quad([x-dx,y,z-dz],[x+dx,y,z+dz],[l+dx,y+h,r+dz],[l-dx,y+h,r-dz],
    color,'artLeaf',[u+.003,.003,u+.497,.497],[.48*light,.51*light,1.18*light,1.21*light])
}

export function artHedge(m:LeafWriter,detail:boolean){
  const random=seeded(740261)
  // Match the turning points of the two kerbs. With index-based
  // pairing the corner would connect to a point 13 m down the bed.
  const mid=([x,z]:Point,[a,b]:Point,t:number):Point=>[x+(a-x)*t,z+(b-z)*t]
  const back=garden[0].slice(hedge.length,-1).reverse()
  const front=[...hedge]
  front.splice(8,0,mid(hedge[7],hedge[8],.51))
  const rear:Ring=[back[0],back[1],mid(back[1],back[2],.59),back[2],
    back[3],mid(back[3],back[4],.35),back[4],mid(back[4],back[5],.13),
    back[5],back[6],back[7]]
  // One uninterrupted field of leaves across the crown. Rotate the
  // tile off the axes of the brickwork. Use arc length on the sides.
  const uv=([x,,z]:Vec):Point=>{
    const u=x+552,v=z-188
    return [u*2.05+v*.98,v*2.05-u*.98]
  }
  const onFace=(a:Vec,b:Vec,c:Vec,d:Vec,t:number,f:number,i:number)=>
    (a[i]*(1-t)+b[i]*t)*(1-f)+(d[i]*(1-t)+c[i]*t)*f
  const along=[0,0],sideScale=1.87
  const wall=(a:Vec,b:Vec,u:number,end=false)=>{
    const v=u+sideScale*Math.hypot(a[0]-b[0],a[2]-b[2])
    m.quad([a[0],.293,a[2]],[b[0],.293,b[2]],b,a,end?0x879940:0x96ad4d,'foliage',
      [u,0,v,0,v,(b[1]-.293)*sideScale,u,(a[1]-.293)*sideScale],
      end?[.64,.66,1.37,1.31]:[.74,.81,1.95,1.86])
    return v
  }
  const fill=seeded(73822)
  const dark=[0x8a983e,0x6c893c,0x879844,0x728149,0xc6b769]
  const across=detail?9:5
  const crossSection=(row:number,u:number)=>{
    const point=(line:Ring):Point=>{
      const [x,z]=line[row],[a,b]=line[row+1]
      return [x+(a-x)*u,z+(b-z)*u]
    }
    const [a,b]=point(front),[c,d]=point(rear)
    return Array.from({length:across+1},(_,i):Vec=>{
      const t=i/across,x=a+(c-a)*t,z=b+(d-b)*t
      const belly=.335*Math.pow(Math.sin(t*Math.PI),.61)
      const y=.626+belly+.036*Math.sin(z*1.5)+.078*random()
      return [x,y,z]
    })
  }
  const colors=[0xe2da6a,0xeee273,0xb3c64c,0xf3d668,0xfbb362,0xf9be5e,0xf5a965]
  // The coarse version has fewer cells and shoots. Use a
  // blend of the tip and underlying leaf colour to avoid broad bands.
  const clipped=[0xf3d975,0xf2dd72,0xe6df69,0xf2d86d,0xf3d06a,0xf7cd71,0xfaca62]
  const tip=[0xd0d658,0xf7d468,0xf8b974,0xe4cd5a,0xc9df53,0xf3e974,0xf4cf50,0xfad357,0xd5c56d,0xe3d460]
  let prev=crossSection(0,0)
  const start=prev
  for(let i=0;i<front.length-1;i++){
    const span=(r:Ring)=>Math.hypot(r[i+1][0]-r[i][0],r[i+1][1]-r[i][1])
    // Spend the close-range geometry at the path. Space rows farther
    // apart on the long return along the lawn.
    const step=detail?(i<4?.17:i<7?.27:.56):i<5?.48:.94
    const n=Math.ceil(Math.max(span(front),span(rear))/step)
    for(let j=1;j<=n;j++){
      const row=crossSection(i,j/n)
      for(let k=0;k<across;k++){
        const a=prev[k],b=row[k],c=row[k+1],d=prev[k+1]
        const s=k/across
        const col=(detail?colors:clipped)[Math.min(6,Math.floor(s*2+random()*5.34))]
        const lu=(detail?2.85:2.99)+.22*s
        m.quad(d,c,b,a,col,'foliage',[...uv(d),...uv(c),...uv(b),...uv(a)],[lu,lu+.04,lu-.03,lu-.04])
        if(detail||i<5){
          const count=detail?(i<5&&k<=4?3:1):k===0?4:k===1?3:1
          for(let leaf=0;leaf<count;leaf++){
            const t=random(),f=(leaf+random())/count
            const at=(j:number)=>onFace(a,b,c,d,t,f,j)
            const h=.136+.067*random()
            leaves(m,random,at(0),at(1)-.074,at(2),(detail?.159:.255)+.078*random(),h,
              tip[Math.floor(random()*tip.length)],random()*3.14,2.48)
          }
        }
      }
      for(const k of [0,across]){
        const [x,y,z]=prev[k],[a,h,b]=row[k]
        const side=k?1:0
        along[side]=wall(prev[k],row[k],along[side])
        if(detail||(!k&&i<5)){
          for(let q=0;q<(detail?i<7?4:2:3);q++){
            const t=random()
            leaves(m,random,x+(a-x)*t,y+(h-y)*t-.22,z+(b-z)*t,.245,.23+random()*.12,
              tip[Math.floor(random()*tip.length)],random()*3,1.33)
            if(!k&&q<2&&i<7){
              const f=fill()
              leaves(m,fill,x+(a-x)*f,.312,z+(b-z)*f,.262,.232+.112*fill(),
                dark[Math.floor(fill()*dark.length)],fill()*3,1.2)
            }
          }
        }
      }
      prev=row
    }
  }
  // Finish the far end down to the soil. Keep the sides free of
  // a duplicate, coplanar lower prism.
  let tail=0
  for(let i=1;i<=across;i++)tail=wall(prev[i-1],prev[i],tail,true)
  // Close the short rounded end at the junction with the path.
  const lifted=(p:Vec,q:Vec)=>sideScale*(p[1]-.293+Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]))
  const cap=start.map(([x,,z],i):Vec=>{
    const f=Math.sin(Math.PI*i/across)
    return [x-.23*f,.54+.09*f,z-.095*f]
  })
  let head=0
  for(let i=1;i<=across;i++){
    const a=cap[i-1],b=cap[i],c=start[i],d=start[i-1]
    const next=wall(a,b,head,true)
    m.quad(d,a,b,c,0xc5ce53,'foliage',
      [head,lifted(a,d),head,(a[1]-.293)*sideScale,next,(b[1]-.293)*sideScale,next,lifted(b,c)],[2.46,1.12,1.21,2.51])
    head=next
    for(let j=0;j<(detail?9:5);j++){
      const t=random(),s=random()
      const at=(k:number)=>onFace(a,b,c,d,t,s,k)
      leaves(m,random,at(0),at(1)-.101,at(2),.203,.216+random()*.072,
        tip[Math.floor(random()*tip.length)],random()*3,1.88)
    }
  }
  if(detail)for(let j=0;j<57;j++){
    const x=-557.94+2*random(),z=184.82+2.45*random()
    if(insideRing([x,z],garden[0]))
      leaves(m,random,x,.405,z,.25,.303+random()*.15,0xa3b653,random()*3)
  }
}

function spikes(m:Model,x:number,y:number,z:number,h:number,detail:boolean,random:Random){
  const n=detail?36:13
  m.cylinder([x,y-.41,z],.027,.84,0x635e39,'wood',.042,6)
  for(let i=0;i<n;i++){
    const a=i*2.3999,t=i/n
    const r=h*(.088+t*.78)*(.75+.31*random())
    const dx=Math.cos(a),dz=Math.sin(a),w=h*.049
    const at=(u:number,v:number,s:number):Vec=>[x+dx*u*r+dz*w*s,y+v*h,z+dz*u*r-dx*w*s]
    const b=.46*(1-.5*t)
    const col=[0x293f22,0x4d702e,0x223817,0x6c833b][i%4]
    m.quad(at(0,0,-.1),at(.36,b,-1),at(1,1-1.16*t,.04),at(.36,b,1),
      col,'foliage',undefined,[.54,.6,1.32,.85])
  }
}

export function artBeds(m:Model,detail:boolean){
  artHedge(m,detail)
  const random=seeded(924610)
  const leavesTint=[0x767044,0x789456,0x698451,0x4e6c43,0x8d9f57,0x4b754d]
  const flower=[0xcc3681,0xae226d,0xc02a82,0x983b78,0xdf62ae]
  // Plants are behind the panels. The two high, stiff rosettes are
  // prominent over the lower punctuation of brightly coloured bracts.
  const n=detail?133:33
  for(let i=0;i<n;i++){
    const t=random()*.925
    const {x,z,nx,nz,h}=screenAt(t)
    const peak=Math.exp(-(((t-.26)*4.8)**2))
    const v=h+.044+peak*.36+.116*random()
    const w=.463+random()*.31
    const y=detail?v-.34:v-.23
    const u=x+nx*w,b=z+nz*w
    const col=leavesTint[i%leavesTint.length]
    if(i%3===0||!detail)m.cylinder([u,(y+.37)*.5,b],.214,y-.37,col,'foliage',.35,7)
    for(let k=0;k<(detail?4:1);k++){
      leaves(m,random,u,y-.31,b,.40+random()*.28,.61+random()*.22,col,random()*3.14)
    }
    if(t>.088&&t<.53&&(i%3||!detail)){
      leaves(m,random,u-nx*.13,v-.218,b-nz*.13,.32,.41+random()*.23,flower[i%5],random()*2.85)
    }
  }
  spikes(m,-553.67,2.87,179.37,.94,detail,random)
  spikes(m,-552.61,2.85,180.42,.65,detail,random)
  roofline(m,detail)
}

// Crown silhouettes seen against the cloudy sky. Keep the upper row
// by the existing parapet and the circle plantings north of the rail.
function roofline(m:Model,detail:boolean){
  const rnd=seeded(945022)
  const colors=[0x95904e,0x797742,0x6d7738,0x859650,0x687438]
  const crown=(x:number,z:number,h:number,w:number,t:number,side=false)=>{
    const col=colors[Math.floor(rnd()*colors.length)]

    const base=green+.038
    if(detail)m.beam([x,base,z],[x-.035,base+h*.66,z],.018,.022,0x514b32,'wood')
    for(let k=0;k<(detail?7:3);k++){
      const a=(side?0:1.57)+(rnd()-.5)*.86
      const u=x+(side?.36:.126)*w*(rnd()-.5)
      const v=z+(side?.19:.44)*w*(rnd()-.5)
      leaves(m,rnd,u,base+h*(k?.088+.16*rnd():-.024),v,w*(.78+.37*rnd()),h*(.61+.37*rnd()),col,a)
    }
    if(t%4===0)leaves(m,rnd,x,base-.12,z,w*.89,h*.69,0x6a7b34,side?.09:1.54)
  }
  const n=detail?101:63
  for(let i=0;i<n;i++){
    const z=179.3+29.6*(i+.2*rnd())/n
    const h=.16+1.56*Math.exp(-(((z-191)/4.25)**2))+.38*rnd()+.29*Math.sin(z*1.3)**2
    crown(spur+.116,z,h,.66+rnd()*.37,i)
  }
  for(let i=0;i<(detail?52:13);i++){
    const x=-555.1+13.13*rnd()
    const h=.34+rnd()*.44+.56*Math.sin(x*1.6)**4
    crown(x,177.91,h,.63,i,true)
  }
  for(const [x,r] of [[model.west.at(-1)!,model.rw.at(-1)!],[model.east.at(-1)!,model.re.at(-1)!]]){
    for(let i=0;i<(detail?32:9);i++){
      const a=3.61+rnd()*2.42
      crown(x+(r+.15)*Math.cos(a),model.z.at(-1)!+(r+.15)*Math.sin(a),.52+rnd()*.48,.7,i,true)
    }
  }
}
