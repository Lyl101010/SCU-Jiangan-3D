import type {Point} from '../core/types'
import type {Ground} from './ground'
import {separation,type Itinerary,type Landing} from './router'
import {clearLine} from './walkGrid'

export function formatLength(metres:number){
  return metres>=1000?(metres/1000).toFixed(2)+' 公里':Math.max(0,Math.round(metres))+' 米'
}
const bearing=(a:Point,b:Point)=>Math.atan2(b[0]-a[0],a[1]-b[1])
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const interpolate=(a:Point,b:Point,k:number):Point=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]

/** Measure turns over several metres. The small zigzags in a two-metre
 * grid should not generate a sequence of alternate left and right turns. */
export class Guidance {
  private metres=[0]
  private along=0
  private turns:{at:number,angle:number}[]=[]
  private points:Point[]
  constructor(readonly path:Itinerary,readonly end:Landing){
    const p=this.points=path.points
    for(let i=1;i<p.length;i++)this.metres[i]=this.metres[i-1]+separation(p[i-1],p[i])
    for(let i=1;i<p.length-1;i++){
      const at=this.metres[i]
      const angle=wrap(bearing(p[i],this.sample(at+7))-bearing(this.sample(at-7),p[i]))
      if(Math.abs(angle)<.62||at>path.length-1.6)continue
      const prior=this.turns[this.turns.length-1]
      if(prior&&at-prior.at<5){
        if(Math.abs(prior.angle)>Math.abs(angle))continue
        this.turns.pop()
      }
      this.turns.push({at,angle})
    }
  }
  private sample(at:number):Point{
    const p=this.points
    if(at<=0)return p[0]
    if(at>=this.path.length)return p[p.length-1]
    let lo=0,hi=p.length-1
    while(hi-lo>1){
      const mid=(lo+hi)>>1
      if(this.metres[mid]<at)lo=mid
      else hi=mid
    }
    return interpolate(p[lo],p[hi],(at-this.metres[lo])/(this.metres[hi]-this.metres[lo]))
  }
  get first(){return this.sample(Math.min(4,this.metres[1]>.55?this.metres[1]:4))}
  update(ground:Ground,here:Landing,heading:number){
    const a=here.point,b=this.end.point
    // At the foot of a building or a bridge, being close in plan does
    // not necessarily mean we can reach the same floor.
    if(separation(a,b)<2.45&&clearLine(ground,...a,here.floor,...b,this.end.floor))return null
    let gap=Infinity,along=this.along
    const p=this.points
    for(let i=1;i<p.length;i++){
      // A self-crossing or stacked route can revisit the same (x,z).
      // Require continuity. Large departures cause a new search instead.
      if(this.metres[i-1]>this.along+22)break
      if(this.metres[i]<this.along-22)continue
      const start=p[i-1],dx=p[i][0]-start[0],dz=p[i][1]-start[1]
      const q=((a[0]-start[0])*dx+(a[1]-start[1])*dz)/(dx*dx+dz*dz)
      const k=Math.max(0,Math.min(1,q))
      const dist=separation(a,interpolate(start,p[i],k))
      const offset=this.metres[i-1]+k*(this.metres[i]-this.metres[i-1])
      if(dist<gap&&Math.abs(offset-this.along)<=22){along=offset;gap=dist}
    }
    this.along=along
    const remaining=this.path.length-along
    const turn=this.turns.find(t=>t.at>along+.9)
    const target=this.sample(along+Math.max(1.5,Math.min(5,(turn?.at??Infinity)-along)))
    const angle=wrap(bearing(a,target)-heading)
    const side=angle>0?'右':'左'
    let prompt=turn?formatLength(turn.at-along)+'后'+(turn.angle>0?'右转':'左转'):
      remaining<12?'前方到达终点':'沿箭头前进'
    if(Math.abs(angle)>2.47)prompt='请转身'
    else if(Math.abs(angle)>.8)prompt='向'+side+'转'
    else if(gap>2.6)prompt='靠'+side+'回到路线'
    let off=gap>7
    if(gap>1.1&&!off){
      const near=this.sample(along),floor=ground.at(...near,here.floor)
      off=floor===null||!clearLine(ground,...a,here.floor,...near,floor)
    }
    return {angle,prompt,off,remaining:remaining+(Number.isFinite(gap)?gap:separation(a,target))}
  }
}
