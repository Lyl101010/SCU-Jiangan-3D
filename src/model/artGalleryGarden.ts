import type {Model} from './api'
import type {Point,Ring,Vec} from '../core/types'
import {seeded} from '../core/geometry'
import {figure,ground,saplings,shrubs} from './artGalleryGardenPlan'
import {stoneFigure} from './artFigure'

type Random=()=>number
type Sapling=typeof saplings[number]

// Two leaf clusters on the lower half of the gallery's shared atlas.
// The base follows a twig while the lighter tip leans out of the crown.
function shoot(m:Model,random:Random,[x,y,z]:Vec,w:number,h:number,a:number,tilt:number,tint:number,sparse=false){
  const dx=Math.cos(a),dz=Math.sin(a),u=random()<.5?.003:.503
  const pt=(r:number,t:number):Vec=>[x+dx*r*w+dz*t*tilt,y+t*h,z+dz*r*w-dx*t*tilt]
  const uv=sparse?1.003:u,v=sparse&&u>.5?.504:.004
  m.quad(pt(-.5,0),pt(.5,0),pt(.5,1),pt(-.5,1),tint,'artLeaf',[uv,v,uv+.494,v+.492],
    [.57,.51,1.43,1.48])
}

function sapling(m:Model,detail:boolean,tree:Sapling){
  const {x,z,h,i,south,staked,angle,radius}=tree
  const random=seeded(832116+i*969)
  const trunk=south?.049:.024
  const bark=south?0x756044:0x715840
  const height=h-ground
  const brace=(south?.315:.386)*height+ground
  const paint=i<3?.75:.67
  const wood=(a:Vec,b:Vec,t:number,c=bark)=>m.beam(a,b,t,t,c,'wood')
  const point=(y:number,r=0,a=0):Vec=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r]
  const twig=(a:number,y:number,r:number):Vec=>point(y,r,a)
  if(staked){
    for(let k=0;k<3;k++){
      const a=angle+2*Math.PI*k/3
      const top=point(brace+.16,-.08,a)
      wood(point(ground-.021,radius,a),top,south?.028:.0165,k?0xb5a17c:0x9a805d)
    }
    if(detail){
      m.cylinder(point(brace),.048,.056,0x695b43,'wood',.043,7)
      m.cylinder(point(brace+.024),.051,.018,0x8b825a,'wood',.047,7)
    }
  }
  // Slightly bleached trunk bases in the close photograph.
  wood(point(.095),point(paint),trunk*1.62,i<3?0xe2e0c7:0x9c9277)
  wood(point(paint),point(brace+.03),trunk*1.51)
  const split=brace+(south?.15:.017)
  const bend=point(h-height*.33,.072,angle)
  const tip=point(h-.18,.125,angle+.81)
  wood(point(brace),bend,trunk)
  wood(bend,tip,trunk*.58)
  const count=detail?(south?17:13):(south?8:6)
  const palette=[0x91a952,0x70903e,0xa5ba5c,0x9db64b,0xb8c951,0x6f8b45]
  for(let k=0;k<count;k++){
    const t=(k+.56*random())/count,a=angle+2.39996*k
    const b=(h-split)*t,base=split+.76*b
    const extent=(south?.55:i===0?.81:.69)*(.52+.49*Math.sin(Math.PI*(.41+.58*t)))*(.73+.32*random())
    const y=Math.min(h-.29,base+(.18+.26*random())*(h-base))
    const branch=twig(a,y,extent)
    const low=base<=bend[1]?point(brace):bend,hi=base<=bend[1]?bend:tip
    const main=low.map((p,j)=>p+(hi[j]-p)*(base-low[1])/(hi[1]-low[1])) as Vec
    const joint=twig(a,base+(y-base)*.46,extent*.51)
    const diameter=trunk*(.392-.208*t)
    if(detail){
      wood(main,joint,diameter)
      wood(joint,branch,diameter*.59)
    }else wood(main,branch,diameter)
    const span=south?.84:.485
    const group=(p:Vec,axis:number,w:number)=>{
      const size=Math.min(h-p[1],span*(.76+.41*random())*(detail?1:1.18))
      const color=palette[Math.floor(random()*palette.length)]
      shoot(m,random,p,w,size,axis,.152,color,true)
      if(!detail||k%3)shoot(m,random,p,w*.89,size*.87,axis+1.34,.078,color,true)
    }
    group(branch,a+.97,span*(.78+.36*random())*(detail?1:1.49))
    if(detail){
      const v=twig(a+.48,y-.025,extent*.82)
      wood(joint,v,diameter*.56)
      group(v,a+.25,span*.86)
      if(k%2===0)group(joint,a+1.57,span*.67)
    }
  }
  for(let k=0;k<3;k++)shoot(m,random,tip,.39,.19,angle+1.18*k,.058,0xadc251,true)
}

// The two screens have low, dim centres and individually breaking
// tips. Follow the observed outer edge, with a notch at the main door.
function hedge(m:Model,detail:boolean,outline:Ring,seed:number){
  const random=seeded(seed)
  const [start,end,...edge]=outline
  m.prism([outline],.092,.294,0x4a4d35,'foliage')
  const colors=[0x787f4d,0x8c975d,0x6b7e47,0x9d885c,0x7e9764,0x8a8355,0x909959]
  // Ring starts at the two rear corners and returns along the path.
  const along=[...edge].reverse()
  const v=(s:Point,t:Point,f:number):Point=>[s[0]+(t[0]-s[0])*f,s[1]+(t[1]-s[1])*f]
  const profile=([x,z]:Point):Vec[]=>{
    const a=Math.min(1,Math.max(0,(x-along[0][0])/(along.at(-1)![0]-along[0][0])))
    const back=v(start,end,a)
    const mid=.668+.065*Math.sin(x*3.1)+.076*random()
    return [0,.19,.36,.78,1].map((s,k)=>{
      const [u,w]=v([x,z],back,s)
      return [u,mid+[ -.225,.081,.039,.018,-.117 ][k]+random()*.089,w]
    })
  }
  const cap=(row:Vec[])=>{
    for(let j=1;j<row.length;j++){
      const [x,,z]=row[j-1],[a,,b]=row[j]
      m.quad([x,.247,z],[a,.247,b],row[j],row[j-1],0x596b35,'foliage')
    }
  }
  let prev=profile(along[0])
  cap(prev)
  for(let j=1;j<along.length;j++){
    const a=along[j-1],b=along[j]
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(detail?.344:.776))
    for(let k=1;k<=n;k++){
      const next=profile(v(a,b,k/n))
      const tint=colors[Math.floor(random()*colors.length)]
      for(let r=1;r<next.length;r++){
        const p=prev[r-1],q=next[r-1],s=next[r],t=prev[r]
        m.quad(p,q,s,t,r>2?0x667e3a:tint,'foliage',[k*.37,r*.54,(k+1)*.37,(r+1)*.54],
          r===1?[.45,.43,1.14,1.08]:[.92,.98,.94,.89])
        for(let l=0;l<(detail?(r<3?4:1):1);l++){
          const f=random(),g=random()
          const pt=p.map((_,d)=>((1-f)*p[d]+f*q[d])*(1-g)+g*(f*s[d]+(1-f)*t[d])) as Vec
          pt[1]-=.143
          shoot(m,random,pt,.29+.18*random(),.233+random()*.15,random()*3.1416,.22*random(),
            colors[Math.floor(random()*colors.length)])
        }
      }
      for(const r of [0,4]){
        const [x,,z]=prev[r],[u,,w]=next[r]
        m.quad([x,.257,z],[u,.257,w],next[r],prev[r],0x64613c,'foliage',
          [k*.57,0,(k+1)*.57,.53],[.42,.42,.99,.88])
      }
      const [x,y,z]=prev[0],[u,,w]=next[0]
      for(let q=0;q<(detail?5:1);q++){
        const f=random(),l=random()
        shoot(m,random,[x+(u-x)*f,.18+l*(y-.19),z+(w-z)*f+.08],
          .321+random()*.19,.287+random()*.17,random()*2.33-.93,random()*.26,
          l>.42?tint:0x656342)
      }
      prev=next
    }
  }
  cap(prev)
}

// The close view has an overhanging bough above the stone figure.
// The roots and upper crown are outside the image. Keep the root in
// the existing planter, not on the public path to the west.
function shadeTree(m:Model,detail:boolean){
  const random=seeded(560214)
  const bark=0x584a39
  const arm=(a:Vec,b:Vec,t:number)=>m.beam(a,b,t,t,bark,'wood')
  const root:Vec=[-588.79,.106,181.03]
  const fork:Vec=[-588.86,1.825,181.46]
  const head:Vec=[-588.39,3.45,181.89]
  arm(root,fork,.18)
  arm(fork,head,.141)
  const limbs:Vec[]=[
    [-588.55,2.32,182.41],[-588.17,3.334,183.57],[-587.73,3.42,184.39],
    [-587.13,3.8,184.46],[-588.48,3.86,184.12],[-589.81,3.56,183.6],
    [-589.6,4.14,182.55],[-590.16,4.68,180.85],[-589.29,5.65,180.49],
    [-587.26,4.4,179.92],[-587.67,4.63,181.87],[-587.37,4.78,182.47],
    [-588.29,5.64,182.59],[-588.65,6.01,181.22],[-588.63,2.53,181.62],[-588.81,1.98,181.86],[-588.76,3.39,182.81],[-588.04,3.35,183.17]
  ]
  for(const [i,p] of limbs.entries()){
    const hangs=i<5||i>13
    const b=i<3||i===5||i>13?fork:head
    const u=(p[0]+b[0])*.5,y=(p[1]+b[1])*.5,z=(p[2]+b[2])*.5
    const elbow:Vec=[u-.16,y+.25,z-.017]
    if(detail){
      arm(b,elbow,.048)
      arm(elbow,p,.032)
    }else arm(b,p,.047)
    for(let j=0;j<(detail?8:4);j++){
      const a=2.39996*j+i
      const r=(.19+.63*random())*(hangs?.62:1)
      const q:Vec=[p[0]+r*Math.cos(a),p[1]+.31*(random()-.59),p[2]+r*Math.sin(a)]
      if(detail)arm(p,q,.016)
      const tint=hangs?[0x2a381b,0x384925,0x263320,0x24341b]:[0x375329,0x597835,0x4d6a21,0x536637]
      const col=tint[j%4]
      const w=(detail?.825:1.17)*(.835+.49*random())
      shoot(m,random,q,w,w*.892,a,r*.49,col)
      shoot(m,random,q,w*.887,w*.95,a+.87,-.21,col)
      if(detail&&(hangs||i===5))shoot(m,random,q,.62,.52,a+1.96,.41,0x2f431c)
    }
  }
}

function contact(m:Model,x:number,z:number,width:number,depth:number,level:number){
  const n=10
  const radial=(t:number,k:number):Vec=>{
    const a=k*Math.PI*2/n
    return [x+width*t*Math.cos(a),level,z+depth*t*Math.sin(a)]
  }
  for(let i=0;i<n;i++){
    const t=.26
    m.quad(radial(t,i),radial(t,i+1),radial(1,i+1),radial(1,i),0x749547,'grass',
      undefined,[.26,.26,.996,.996])
    if(i%2===0)m.quad([x,level,z],radial(t,i+2),radial(t,i+1),radial(t,i),0x749547,
      'grass',undefined,[.14,.26,.26,.26])
  }
}

export function galleryGarden(m:Model,detail:boolean){
  shrubs.forEach(([ring],i)=>hedge(m,detail,ring,915291+i))
  for(const tree of saplings){
    sapling(m,detail,tree)
    if(tree.staked)contact(m,tree.x,tree.z,.547,.61,.131)
  }
  if(detail){
    // Thin blades visible just below the cut edge of the western bed.
    const random=seeded(940443)
    for(let i=0;i<680;i++){
      const x=-589.5+10.73*random()
      const z=182.12+(random()-.19)*(x < -581.1?2.31:1.34)
      const u=random()<.5?.003:.503
      const a=random()*2.77,w=.059+random()*.091,h=.043+.068*random()
      const dx=w*Math.cos(a),dz=w*Math.sin(a),l=.105
      const colour=x < -582.1?0x638433:0xb4bd63
      m.quad([x-dx,l,z-dz],[x+dx,l,z+dz],[x+dx,l+h,z+dz],[x-dx,l+h,z-dz],
        colour,'artLeaf',[u,.504,u+.494,.997],[.51,.51,1.14,1.23])
    }
  }
  shadeTree(m,detail)
  contact(m,figure[0],figure[1],1.09,.64,.138)
  stoneFigure(m,detail)
}
