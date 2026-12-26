import {seeded} from '../src/core/geometry'
import type {Vec} from '../src/core/types'
import {bridgeFrame} from '../src/model/axialPlan'
import type {Model} from '../src/model/api'

const shade=(c:number,f:number)=>{
  const ch=(i:number)=>Math.min(255,Math.round(((c>>i)&255)*f))<<i
  return ch(16)|ch(8)|ch(0)
}

/** Each section runs from the soil, across the crown to the other side.
 * Carry the same texture under the shoulder, up the face and over the top.
 * Use fewer sections where several hedges grow almost against one another. */
export function cutHedge(m:Pick<Model,'quad'>,u:number,v:number,width:number,length:number,top:number,
                         colour:number,seed:number,mode:'bed'|'band'|'far'|'row',p=bridgeFrame.p){
  const rnd=seeded(seed),bed=mode==='bed',far=mode==='far'
  const row=mode==='row'
  const n=bed?32:far?1:row?Math.max(6,Math.ceil(length/.34)):10
  const half=width*.5
  const face=bed?[[half-.082,.177],[half-.027,.295],[half,.51],[half-.005,top-.136],
    [half-.039,top-.059],[half-.114,top-.012],[half-.291,top]]:
    far?[[half,.177],[half,top-.09],[half-.137,top]]:
    [[half-.044,.177],[half,top-.14],[half-.053,top-.044],[half-.16,top]]
  const profile=[...face.map(([r,y])=>[-r,y]),...face.slice().reverse()]
  const s=profile.length-1,uv=[rnd()]
  for(let i=1;i<=s;i++){
    const [x,y]=profile[i-1],[r,h]=profile[i]
    uv.push(uv[i-1]+Math.hypot(r-x,h-y))
  }
  const offset=rnd()
  const section=(k:number)=>{
    const z=length*(k/n-.5)
    const end=far?0:Math.min(k,n-k)===0?.087:0
    const common=(rnd()-.5)*(bed?.026:.031)
    return profile.map(([r,y],i):Vec=>{
      const jitter=far?0:.022*(rnd()-.5)
      const tip=i===0||i===s||far?y:y+common+(end?0:(rnd()-.5)*.02)-end*Math.max(0,(y-top+.24)/.24)
      const x=r-Math.sign(r)*end+jitter
      return p(u+x,tip,v+z+(far||end?0:(rnd()-.5)*.026))
    })
  }
  const cap=(row:Vec[])=>{
    for(let i=0;i<face.length-1;i++){
      const [r,y]=face[i],h=face[i+1][1]
      m.quad(row[i],row[i+1],row[s-1-i],row[s-i],shade(colour,.72+.23*(y-.17)/.6),'foliage',
        [y,offset-r,h,offset+r])
    }
  }
  let a=section(0)
  cap(a)
  for(let k=1;k<=n;k++){
    const b=section(k)
    for(let i=0;i<s;i++){
      const y=(profile[i][1]+profile[i+1][1])*.5
      const brightness=far?1:.61+.43*Math.min(1,(y-.2)/.56)+.052*(rnd()-.5)
      m.quad(a[i],b[i],b[i+1],a[i+1],shade(colour,brightness),'foliage',
        [offset+(k-1)*length/n,uv[i],offset+k*length/n,uv[i+1]])
    }
    if(bed||row)for(const side of [-1,1]){
      // Uncut tips grow from the actual section edges. Individual blades
      // interrupt the straight skyline without a transparent draw pass.
      for(let j=0;j<(row?2:3);j++){
        const edge=row?1+Math.floor(rnd()*3):3+Math.floor(rnd()*4),i=side<0?edge:s-edge
        const t=rnd(),[x,y,z]=a[i].map((val,d)=>val+(b[i][d]-val)*t)
        const angle=rnd()*Math.PI*2,dx=Math.cos(angle),dz=Math.sin(angle)
        const reach=.018+.018*rnd(),h=.017+.021*rnd()
        const tip=(along:number,across:number):Vec=>[x+dx*reach*along-dz*across,
          y+h*along,z+dz*reach*along+dx*across]
        m.quad(tip(-.28,0),tip(.43,.014),tip(1,0),tip(.43,-.014),
          shade(colour,.94+.34*rnd()),'foliage',[t,y,t+.03,y+.03])
      }
    }
    a=b
  }
  cap(a.slice().reverse())
}
