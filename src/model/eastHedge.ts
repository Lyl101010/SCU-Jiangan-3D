import {seeded} from '../core/geometry'
import type {Point,Vec} from '../core/types'
import type {Model} from './api'
import {courtWall} from './eastCourtPlan'
import {supports} from './eastStakes'

type Bed=Pick<Model,'quad'>
type Colours=number|{left:number;split:number;right:number}
const shade=(colour:number,f:number)=>{
  const channel=(k:number)=>Math.min(255,Math.round((colour>>k&255)*f))<<k
  return channel(16)|channel(8)|channel(0)
}

/** Follow the existing row limits. Round the ends back from the centre
 * and give short runs near the doors a few more samples per metre. */
export function eastHedge(m:Bed,p:typeof courtWall.p,a:number,b:number,width:number,top:number,
                          colours:Colours,seed:number){
  const rnd=seeded(seed),n=Math.max(6,Math.ceil((b-a)/(b-a<7?.326:.365)))
  const r=width/2,step=(b-a)/n,offset=rnd()
  const tone=(u:number)=>typeof colours==='number'?colours:u<colours.split?colours.left:colours.right
  // Snap the nearest interior section to the colour change without
  // splitting the row, adding end caps or restarting the texture.
  const along=(k:number)=>{
    const u=a+k*step
    return k>0&&k<n&&typeof colours!=='number'&&Math.abs(u-colours.split)<step/2?colours.split:u
  }
  const rows=[[r-.094,.177],[r-.023,.374],[r-.011,top-.092],[r-.126,top]]
  const profile=[...rows.map(([x,y])=>[-x,y]),...rows.slice().reverse()]
  const v=[rnd()]
  for(let i=1;i<profile.length;i++){
    const [x,y]=profile[i],[u,w]=profile[i-1]
    v.push(v[i-1]+Math.hypot(x-u,y-w))
  }
  const section=(k:number)=>{
    const end=k===0?1:k===n?-1:0
    const crest=.06*(rnd()-.5)-Math.abs(end)*.061
    return profile.map(([x,y],i)=>{
      const foot=i===0||i===7
      const reach=Math.abs(x)-Math.abs(end)*.071+(rnd()-.5)*.074
      const height=foot?y:y+crest+.044*(rnd()-.5)
      const u=along(k)+(end?end*(.084+.049*rnd()):.104*(rnd()-.5))
      return p(Math.sign(x)*reach,height,u)
    })
  }
  const cap=(ring:Vec[],u:number,end:number)=>{
    // Three interior points round each end. The rim still has eight
    // edges, so every side meets the next face at the same vertices.
    const centre=rows.slice(0,3).map((_,i)=>{
      const pt=p(.045*(rnd()-.5),0,u+end*.019*rnd())
      pt[1]=(ring[i][1]+ring[6-i][1])*.5
      return pt
    })
    const uv=([x,y,z]:Vec):Point=>[y,courtWall.local([x,z])[1]]
    const face=(a:Vec,b:Vec,c:Vec,d:Vec,light:number)=>
      m.quad(a,b,c,d,shade(tone(u),light),'foliage',[...uv(a),...uv(b),...uv(c),...uv(d)])
    face(ring[7],ring[0],centre[0],ring[6],.61)
    for(let i=0;i<2;i++){
      face(ring[i],ring[i+1],centre[i+1],centre[i],.72+.2*i)
      face(centre[i],centre[i+1],ring[5-i],ring[6-i],.72+.2*i)
    }
    face(ring[3],ring[4],centre[2],ring[2],1.02)
  }
  const [ox,,oz]=courtWall.p(0,0,0)
  let prev=section(0)
  cap(prev,a,1)
  for(let k=1;k<=n;k++){
    const next=section(k),u=offset+along(k-1)-a,end=offset+along(k)-a
    const light=.91+.17*rnd(),colour=tone((along(k-1)+along(k))*.5)
    for(let i=0;i<7;i++){
      const tint=shade(colour,light*[.65,.9,1.02,1.08,1.02,.9,.65][i])
      m.quad(prev[i],next[i],next[i+1],prev[i+1],tint,'foliage',[u,v[i],end,v[i+1]])
    }
    // Keep the shoots attached to a real edge. A few turn down over the
    // side, others grow up through the crown. No extra transparent layer.
    for(let j=0;j<3;j++){
      const side=j===0?-1:j===1?1:rnd()<.5?-1:1
      const level=j===2?1:rnd()<.74?2:3,i=side<0?level:7-level
      const f=(j+.05+.9*rnd())/3
      const [x,y,z]=prev[i].map((d,l)=>d+(next[i][l]-d)*f)
      const reach=.033+.029*rnd(),spread=.017+.015*rnd(),turn=.09*(rnd()-.5)
      const rise=level===1?-.041+.070*rnd():.026+.039*rnd()
      const tip=(t:number,s:number):Vec=>{
        const [dx,dy,dz]=courtWall.p(turn*t+spread*s,rise*t,-side*reach*t)
        return [x+dx-ox,y+dy,z+dz-oz]
      }
      m.quad(tip(-.2,0),tip(.4,1),tip(1,0),tip(.44,-1),shade(colour,.88+.51*rnd()),
        'foliage',[u,v[i],u+.058,v[i]+.061])
    }
    prev=next
  }
  cap(prev.slice().reverse(),b,-1)
}

/** Slightly raised dark soil tapers through the bed around the roots
 * and the actual points where the three supports reach the surface. */
export function rootSoil(m:Bed){
  const rnd=seeded(12556)
  for(const {u,v,h,soil,feet,r} of supports()){
    function earth(x:number,z:number,trunk:boolean){
      const n=trunk?8:6
      const ring=(radius:number,height:number)=>Array.from({length:n},(_,j)=>{
        const angle=(j+.36*rnd())*2*Math.PI/n,d=radius*(.84+.32*rnd())
        return courtWall.p(x+d*Math.cos(angle),soil+height,z-d*Math.sin(angle))
      })
      const centre=courtWall.p(x,soil+(trunk?.024:.014),z)
      const inner=ring(trunk?r+.048:.089,trunk?.016:-.002)
      for(let i=0;i<n;i+=2)
        m.quad(centre,inner[i],inner[i+1],inner[(i+2)%n],0x423721,'foliage')
      if(!trunk)return
      const edge=ring(.247,-.003)
      for(let i=0;i<n;i++)
        m.quad(inner[i],edge[i],edge[(i+1)%n],inner[(i+1)%n],0x584c2e,'foliage')
    }
    earth(u,v,true)
    for(const [du,dv] of feet){
      const t=1-.041/(h-soil+.041)*(1-(r+.009)/Math.hypot(du,dv))
      earth(u+t*du,v+t*dv,false)
    }
  }
}
