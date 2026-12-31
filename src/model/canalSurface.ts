import {Triangles} from '../core/geometry'
import {insideRing} from '../core/polygon'
import type {Area,Campus,Point,Polygon,Vec} from '../core/types'
import {canalWater} from '../core/elevation'
import {avenue,history} from './canalGardenPlan'
import {canalAxis,canalSite,seatZ,blocks,run,rise,deckTop} from './canalPlan'

type Pool=ReturnType<typeof canalSite>[number]
const height=([x,z]:Point,y:number):Vec=>[x,y,z]
const pavement=0xd9c6ac
const channelFloor=canalWater-.08

// Use one draw for horizontal faces, risers and wet stone. Metric UVs are
// separated into 128 m bands for the different stone finishes.
function tile(g:Triangles,plan:Polygon,y:number,col:number,kind:number,local:(p:Point)=>Point){
  const start=g.uvs.length
  g.face(plan,y,col)
  for(let i=start;i<g.uvs.length;i+=2){
    const [u,v]=local([g.uvs[i],g.uvs[i+1]])
    g.uvs[i]=u
    g.uvs[i+1]=v+128*kind
  }
}

function wall(g:Triangles,a:Point,b:Point,top:number,foot:number,color:number){
  const length=Math.hypot(a[0]-b[0],a[1]-b[1])
  g.quad(height(a,foot),height(b,foot),height(b,top),height(a,top),color,.61,
    [0,384+foot,length,384+top])
}

function stair(g:Triangles,pool:Pool){
  for(const {shore,limits,side} of pool.sides){
    const row=(d:number)=>limits(d).map(u=>shore(u,d))
    for(const i of [0,1,2]){
      const depth=i*run,near=row(depth),far=row(depth+run)
      const y=deckTop-i*rise
      for(const j of [0,2]){
        const l=near[j],r=near[j+1]
        wall(g,side>0?r:l,side>0?l:r,y,i<2?y-rise:channelFloor,0xbda98e)
        if(i<2)tile(g,[[l,r,far[j+1],far[j]]],y-rise,0xceba9c,2,p=>{
          const [u,v]=canalAxis.local(p)
          return [u,side*(pool.sides[side>0?1:0].v(u)-v)]
        })
      }
    }
  }
  const [a,b,c,d]=pool.plan[0]
  wall(g,a,d,deckTop,channelFloor,0xc6b299)
  wall(g,c,b,deckTop,channelFloor,0xc6b299)
  const [left,right]=pool.sides.map(s=>s.limits(0).map(u=>s.shore(u)))
  wall(g,right[0],left[0],deckTop,channelFloor,0xac9c89)
  wall(g,left[3],right[3],deckTop,channelFloor,0xac9c89)
  for(const u of pool.weirs){
    // The narrow transverse strips are visible in the aerial, but we
    // have no level survey or evidence for a path. Keep them impassable.
    const [a,b]=pool.sides.map(s=>s.shore(u,2*run))
    const h=canalWater+.052
    const plan:Polygon=[[a,b,pool.sides[1].shore(u+.222,2*run),pool.sides[0].shore(u+.222,2*run)]]
    tile(g,plan,h,0x8c8070,2,canalAxis.local)
    wall(g,a,b,h,channelFloor,0x645647)
    wall(g,plan[0][2],plan[0][3],h,channelFloor,0x645647)
  }
}

function seats(g:Triangles,pool:Pool){
  const colours=[0xf0e6d7,0xede1cf,0xe9e0cd,0xede4d7]
  blocks.forEach((x,i)=>{
    const colour=colours[i%colours.length]
    const row=(w:number,d:number)=>[pool.point(x-w,seatZ-d),pool.point(x+w,seatZ-d),
      pool.point(x+w,seatZ+d),pool.point(x-w,seatZ+d)]
    const edge=row(.241,.234),top=row(.233,.226),base=row(.235,.228)
    const f=deckTop,k=f+.017,h=f+.333
    tile(g,[top],h+.008,colour,4,pool.local)
    // Narrow chamfers, a dark contact strip, slightly warmer sidewalls.
    for(let j=0;j<4;j++){
      const next=(j+1)%4
      const a=pool.sign>0?next:j,b=pool.sign>0?j:next
      const course=(lo:Point[],hi:Point[],y0:number,y1:number,c:number,shade:number)=>
        g.quad(height(lo[a],y0),height(lo[b],y0),height(hi[b],y1),height(hi[a],y1),
          c,shade,[x,512+y0,x+.48,512+y1])
      course(base,edge,f,k,0xa89681,.46)
      course(edge,edge,k,h,colour,.79)
      course(edge,top,h,h+.008,colour,1)
    }
  })
}

export function canalSurfaces(data:Campus){
  const stone=new Triangles(),benches=new Triangles(),aprons=new Set<Area>()
  for(const pool of canalSite(data)){
    // Replace only the surrounding paved face. Close the original 16 mm
    // general-purpose buffer gap exactly at this staircase's top edge.
    const area=data.areas.find(a=>a.id==='square'&&a.plan.slice(1).some(r=>insideRing(pool.origin,r)))!
    const water=data.areas.find(a=>a.id===pool.id)!
    aprons.add(area)
    tile(stone,area.plan.map((r,i)=>i&&insideRing(pool.origin,r)?water.plan[0]:r),
      deckTop,pavement,1,canalAxis.local)
    tile(stone,pool.plan,deckTop,0xdbc7ad,0,pool.local)
    stair(stone,pool)
    seats(benches,pool)
  }
  const lawns=new Triangles()
  for(const a of data.areas){
    if(a.id==='canal-grove'||a.id==='canal-mouth'){
      const opening=a.id==='canal-mouth'
      tile(stone,a.plan,deckTop,opening?0xb6b1ab:0x8d7d68,5,canalAxis.local)
      if(opening){
        const outer=a.plan[0]
        for(let j=0;j<outer.length;j++)wall(stone,outer[j],outer[(j+1)%outer.length],deckTop,-.025,0x8b867e)
      }
      aprons.add(a)
      for(const pit of a.plan.slice(1)){
        const size=pit.length
        if(size!==4)continue
        const x=pit.reduce((n,p)=>n+p[0]/size,0),z=pit.reduce((n,p)=>n+p[1]/size,0)
        const inner=pit.map(([u,v]):Point=>[x+.927*(u-x),z+.927*(v-z)])
        for(const [i,p] of pit.entries()){
          const j=(i+1)%size
          tile(stone,[[p,pit[j],inner[j],inner[i]]],deckTop,0xada28c,5,canalAxis.local)
          wall(stone,inner[i],inner[j],deckTop,-.02,0x766b59)
        }
        lawns.face([inner],.037,0x779740)
      }
    }
    if(a.id==='canal-shoulder'){
      tile(stone,a.plan,.125,0xd8c8af,6,avenue.local)
      const r=a.plan[0]
      for(let i=0;i<r.length;i++)wall(stone,r[i],r[(i+1)%r.length],.125,-.04,0xb99b80)
    }
    if(a.deck?.way===history.road)for(const p of a.deck.stone)
      tile(stone,p,.125,0xd8c8af,6,avenue.local)
  }
  return {stone,benches,aprons,lawns}
}
