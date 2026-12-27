import type {Model} from './api'
import type {Point,Vec} from '../core/types'
import {seeded} from '../core/geometry'
import {crestBed,east,green,level,lowBed,rail,toe,top,west} from './artLawnPlan'

export function artPlanting(m:Model,detail:boolean){
  const rnd=seeded(320632)
  // Lay out the lawn in strips along the gradient. The approaching ground
  // and the rear edge of each bed receive less skylight than exposed turf.
  const rows=detail?36:5,cols=detail?15:3
  const at=(j:number,i:number):Vec=>{
    const z=top+(toe-top)*j/rows
    return [west+(east-west)*i/cols,level(z),z]
  }
  const values=Array.from({length:(rows+1)*(cols+1)},(_,n)=>{
    const i=n%(cols+1),j=Math.floor(n/(cols+1))
    const u=top+(toe-top)*j/rows
    return (.78+.45*rnd())*(i===0||i===cols?.52:1)*(j===0?.52:1)*
      (1-.37*Math.max(0,1-Math.abs(u-242.12)*.96))
  })
  const value=(j:number,i:number)=>values[(cols+1)*j+i]
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    m.quad(at(j+1,i),at(j+1,i+1),at(j,i+1),at(j,i),0xadce56,'grass',undefined,
      [value(j+1,i),value(j+1,i+1),value(j,i+1),value(j,i)])
  }
  const hedge=(a:Point,b:Point,high:boolean)=>{
    const n=detail?Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.4):5
    const width=high?.73:.55
    const height=high?1.90:.49
    const color=high?0x70a146:0x9eba52
    const post=(i:number)=>{
      const t=i/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
      const y=level(z),delta=(rnd()-.5)*.093
      const p=(v:number,h:number):Vec=>[x,y+(high&&detail?.87+h*.48:h),z+width*v+delta]
      return [p(-.42,.02),p(-.49,height*.83),p(-.3,height+delta),
        p(.28,height+delta),p(.49,height*.84),p(.42,.02)]
    }
    const darkness=[.29,.79,1,1.13,.84,.36]
    let last=post(0)
    for(let i=1;i<=n;i++){
      const current=post(i)
      for(let j=0;j<5;j++){
        const u=darkness[j],v=darkness[j+1]
        m.quad(last[j+1],current[j+1],current[j],last[j],color,'foliage',
          [i*.39,j*.64,(i+1)*.39,j*.64,(i+1)*.39,(j+1)*.64,i*.39,(j+1)*.64],[v,v,u,u])
      }
      if(i===1||i===n){
        const p=i===1?last:current
        m.quad(p[0],p[5],p[4],p[1],color,'foliage')
        m.quad(p[1],p[4],p[3],p[2],color,'foliage')
      }
      last=current
    }
  }
  hedge(crestBed[0],crestBed[1],true)
  for(let i=1;i<lowBed.length;i++)hedge(lowBed[i-1],lowBed[i],false)
  if(!detail)return
  const spray=(x:number,y:number,z:number,theta:number,w:number,h:number,tint:number,
      index:number,ground=false)=>{
    const dx=w*.5*Math.cos(theta),dz=w*.5*Math.sin(theta)
    const dy=ground?(level(z+dz)-level(z-dz))*.5:0
    const u=(index%2)*.5,v=index<2?.5:0
    const flip=rnd()>.5
    m.quad([x-dx,y-dy,z-dz],[x+dx,y+dy,z+dz],[x+dx,y+dy+h,z+dz],
      [x-dx,y-dy+h,z-dz],tint,'artLeaf',[u+(flip?.497:.003),v+.003,u+(flip?.003:.497),v+.497],
      [.63,.59,1.14,1.21])
  }

  // Use sparse cut-outs at foot height. Tilt the base of each clump to
  // intersect the slope along its width, including across the fall line.
  const turf=[0x99cc45,0x739b43,0xb3cb68,0xc4cb67,0x80af46,0x89b943,0xa6d056]
  const foliage=[0x76ab49,0x9bc362,0x6c983c,0x699650,0x8aa854,0x90bb45]
  for(let i=0;i<1950;i++){
    const x=west+.48+(rail-west-.62)*rnd(),z=top+.31+(toe-top-.52)*rnd()
    const tall=z<239.86&&z>220.14
    const theta=(rnd()-.5)*2.8
    const h=(tall?.135:.089)+rnd()*(tall?.197:.123)
    const w=(.45+rnd()*.51)*(tall?1:.88)
    spray(x,level(z)-.022,z,theta,w,h,turf[Math.floor(turf.length*rnd())],i%2,true)
  }
  // The hedge in the picture is carried by several slim horizontal
  // wires. Keep the lower half porous so daylight shows through.
  for(const y of [.28,1.06,1.70]){
    m.beam([crestBed[0][0],green+y,215.72],[crestBed[1][0],green+y,215.72],
      .021,.023,0x596252,'metal')
  }
  for(let i=0;i<=44;i++){
    const x=crestBed[0][0]+.066+i*.313,z=215.46+(rnd()-.5)*.4
    if(i%4===0)m.cylinder([x,green+.93,z],.022,1.86,0x68715f,'metal',.021,5)
    const height=1.85+rnd()*.21
    for(let j=0;j<3;j++){
      const a=x+(rnd()-.5)*.35
      m.beam([x,green,z],[a,green+height*.85,z-.12+rnd()*.22],.023,.028,0x5d5539,'wood')
      for(let k=0;k<3;k++){
        const w=.39+rnd()*.47,h=.48+.5*rnd(),v=(k/2)*.91+.12*rnd()
        const y=k===2?height-h:v
        spray(a,green+y,z+(rnd()-.5)*.63,(rnd()-.5)*3,w,h,
          k===2?foliage[Math.floor(rnd()*foliage.length)]:k===1?0x4d763d:0x3b562c,2+(j+k)%2)
      }
    }
  }
  for(let i=1;i<lowBed.length;i++){
    const [x,z]=lowBed[i-1],[u,v]=lowBed[i]
    const n=Math.round((u-x)*16)
    for(let j=0;j<n;j++){
      const s=(j+rnd())/n,a=x+s*(u-x),b=z+s*(v-z)
      const h=.26+rnd()*.32
      spray(a,level(b)+.58-h+.13*(rnd()-.5),b+.1+rnd()*.29,(rnd()-.5)*2.71,
        .36+rnd()*.37,h,foliage[Math.floor(rnd()*foliage.length)],2+(j%2))
    }
  }
}
