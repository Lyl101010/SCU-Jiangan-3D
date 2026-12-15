import type { Vector3 } from 'three'
import type { Campus, Polygon } from '../core/types'
import { touches } from '../core/geometry'
import { arenaBarriers,drum,gymRow,parkedBikes } from '../model/arenaPlan'
import { piers,swimBarriers,terrace } from '../model/swimPlan'
import { tennisVolumes } from '../model/services'
import { qimingBarriers } from '../model/qimingArcade'
import { hanyaVolumes } from '../model/hanya'
import { hydraulicsBarriers } from '../model/hydraulics'
import { recreationBarriers } from '../model/recreation'
import { wenxiangBarriers } from '../model/wenxiang'
import { diningBarriers } from '../model/youthPlan'
import { marketVolumes } from '../model/market'

type Wall={shape:Polygon;left:number;right:number;rear:number;front:number;low:number;high:number}
const gap=.52

function contains(w:Wall,x:number,y:number,z:number){
  return y>=w.low&&y<=w.high&&x>=w.left&&x<=w.right&&z>=w.rear&&z<=w.front&&touches([x,z],w.shape,gap)
}

/** Manual orbit, dolly and pan are allowed off the footpaths, over water
 * and above roofs. Keep only structural volumes, independent of mesh LOD.
 * The lower walls of a portico need not match its upper storeys. */
export class OrbitWalls {
  private walls:Wall[]=[]
  private highest=0
  constructor({buildings}:Campus){
    const add=(shape:Polygon,bottom:number,top:number)=>{
      const x=shape[0].map(p=>p[0]),z=shape[0].map(p=>p[1])
      this.walls.push({shape,left:Math.min(...x)-gap,right:Math.max(...x)+gap,
        rear:Math.min(...z)-gap,front:Math.max(...z)+gap,low:bottom-gap,high:top+gap})
      this.highest=Math.max(this.highest,top+gap)
    }
    for(const b of buildings){
      const {id,kind,height,plan}=b
      const lower=(parts:Polygon[],ceiling:number)=>{
        for(const p of parts)add(p,0,ceiling)
        add(plan,ceiling,height)
      }
      if(id==='w599562724')tennisVolumes(b,add)
      else if(kind==='arena'){
        const [hall,annex,,...rest]=arenaBarriers()
        add(hall,0,gymRow.lintel)
        add(annex,0,height)
        for(const post of rest.slice(parkedBikes.length))add(post,0,gymRow.lintel)
        add([drum(.04,.04,6)],gymRow.lintel,gymRow.ledge)
        add([drum(0,-3.25,6)],gymRow.ledge,gymRow.head)
        add([drum(.28,.28,6)],gymRow.head,gymRow.cap)
      }else if(kind==='aquatic')lower(swimBarriers().slice(0,1+piers.length),terrace.base)
      else if(kind==='qiming')lower(qimingBarriers(b),3.87)
      else if(kind==='art')hanyaVolumes(add)
      else if(id==='w599652565')add(hydraulicsBarriers([b])[0],0,height)
      else if(id==='w599640332')lower(recreationBarriers([b]),3.79)
      else if(id==='w604433537'){
        const [main,...piers]=wenxiangBarriers([b]).slice(2)
        add(main,0,height)
        for(const p of piers)add(p,0,10.49)
        add(plan,4.02,10.49)
      }else{
        add(plan,0,height)
        if(id==='w599571305'){
          const [rotunda,...doors]=diningBarriers()
          add(rotunda,0,height)
          for(const p of doors)add(p,0,4)
        }
      }
    }
    marketVolumes(buildings,add)
  }
  clear([x,y,z]:readonly number[]){
    return y>this.highest||!this.walls.some(w=>contains(w,x,y,z))
  }
  /** Return the safe fraction of the entire pending move. Controls can
   * dispatch several updates between rendered frames on slower devices. */
  limit(from:Vector3,to:Vector3){
    const bottom=Math.min(from.y,to.y)
    if(bottom>this.highest||from.equals(to))return 1
    const top=Math.max(from.y,to.y)
    const left=Math.min(from.x,to.x),right=Math.max(from.x,to.x)
    const rear=Math.min(from.z,to.z),front=Math.max(from.z,to.z)
    const size=Math.max(right-left,front-rear,top-bottom)
    const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z
    let end=1
    for(const w of this.walls){
      if(bottom>w.high||top<w.low||left>w.right||right<w.left||front<w.rear||rear>w.front)continue
      const hit=(t:number)=>contains(w,from.x+t*dx,from.y+t*dy,from.z+t*dz)
      // Interrupting a cinematic transition can start inside the margin.
      // Allow escape from that volume without disabling neighbouring ones.
      if(hit(0))continue
      const steps=Math.max(1,Math.ceil(size*end/.18))
      for(let i=1;i<=steps;i++){
        let high=end*i/steps
        if(!hit(high))continue
        let low=end*(i-1)/steps
        for(let j=0;j<10;j++){
          const mid=(high+low)/2
          if(hit(mid))high=mid
          else low=mid
        }
        end=low
        if(end===0)return 0
        break
      }
    }
    return end
  }
}
