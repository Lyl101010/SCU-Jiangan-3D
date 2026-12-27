import type {Model} from './api'
import type {Point,Vec} from '../core/types'
import {seeded} from '../core/geometry'
import {college,crestBed,east,green,level,lowBed,rail,toe,top,west} from './artLawnPlan'

export function artPlanting(m:Model,detail:boolean){
  const rnd=seeded(320632)
  // Lay out the lawn in strips along the gradient. The approaching ground
  // and the rear edge of each bed receive less skylight than exposed turf.
  const rows=detail?36:15,cols=detail?15:8
  const at=(j:number,i:number):Vec=>{
    const z=top+(toe-top)*j/rows
    return [west+(east-west)*i/cols,level(z),z]
  }
  const values=Array.from({length:(rows+1)*(cols+1)},(_,n)=>{
    const i=n%(cols+1),j=Math.floor(n/(cols+1))
    const u=top+(toe-top)*j/rows
    const base=detail?1+.66*Math.max(0,Math.min(1,(u-241.8)/1.35)):1
    return base*(detail?.91+.41*rnd():.85+.68*rnd())*(i===0||i===cols?.63:1)*(j===0?.52:1)*
      (1-.21*Math.max(0,1-Math.abs(u-242.12)*.96))
  })
  const value=(j:number,i:number)=>values[(cols+1)*j+i]
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    m.quad(at(j+1,i),at(j+1,i+1),at(j,i+1),at(j,i),detail?0xb4d15e:0xb6d765,'grass',undefined,
      [value(j+1,i),value(j+1,i+1),value(j,i+1),value(j,i)])
  }
  const hedge=(a:Point,b:Point,high:boolean)=>{
    const n=detail?Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.4):12
    const width=high?.73:.55
    const height=high?1.90:.49
    const color=detail?(high?0x70a146:0x9eba52):(high?0x91ba6a:0xbcc96e)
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
  const turf=[0x8cb442,0x669348,0x96bf62,0xb7c561,0x86af47,0x81ae49,0xa4bd59]
  const foliage=[0x73a14a,0x9cb651,0x6c903e,0x749547,0x8ea452,0x8aab4d]
  const frontLine=(x:number)=>{
    const i=x<lowBed[1][0]?0:1
    const [u,a]=lowBed[i],[v,b]=lowBed[i+1]
    return a+(b-a)*(x-u)/(v-u)
  }
  for(let i=0;i<1950;i++){
    const x=west+.48+(rail-west-.62)*rnd(),z=top+.31+(toe-top-.52)*rnd()
    const tall=z<239.86&&z>220.14
    const theta=(rnd()-.5)*2.8
    // Keep the edges of the panels and the two lower rows trimmed.
    const clipped=z>238.22&&z<239.62 || x> -529.41&&z>234.48&&z<235.91 ||
      x> -527.86&&x< -526.21&&z>225.2&&z<226.43
    const h=clipped?.078+rnd()*.091:(tall?.139:.111)+rnd()*(tall?.157:.126)
    const w=(.63+rnd()*.52)*(tall?1:.94)
    const shade=turf[Math.floor(turf.length*rnd())]
    // Use short turf below the hedge. At this angle one clump would
    // otherwise shrink into a broad stripe across the approaching lawn.
    // Draw the flip bit for every site so later plantings stay fixed.
    if(z>frontLine(x)-.09){rnd();continue}
    spray(x,level(z)-.013,z,theta,w,h,shade,i%2,true)
  }
  // On the west the high grass reaches into the two round letters.
  for(const [ch,a,b,z] of college){
    if(ch!=='O'&&ch!=='C')continue
    const n=Math.ceil((b-a)*14)
    for(let j=0;j<n;j++){
      const x=a+(b-a)*(j+rnd())/n,u=z+.046+rnd()*.47
      const h=(ch==='C'?.216:.265)+rnd()*.228
      spray(x,level(u)-.012,u,(rnd()-.5)*2,.44+rnd()*.41,h,
        turf[Math.floor(rnd()*turf.length)],j%2,true)
    }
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
      const h=.19+rnd()*.24
      spray(a,level(b)+.58-h+.13*(rnd()-.5),b+.1+rnd()*.29,(rnd()-.5)*2.71,
        .21+rnd()*.22,h,foliage[Math.floor(rnd()*foliage.length)],2+(j%2))
    }
  }
}
