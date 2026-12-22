import {unzlibSync} from 'fflate'
import type {Point} from '../core/types'
import type {Ground} from './ground'
import {cell,clearLine,cols,count,neighbor,node,nodeX,nodeZ,pitch,rows,type WalkData} from './walkGrid'

export type Landing={point:Point,floor:number}
export type Itinerary={points:Point[],length:number}
type Crossing={next:number,metres:number}

export class Network {
  grid:Uint8Array
  extra=new Map<number,Crossing[]>()
  constructor(data:WalkData){
    if(data.version!==1||data.cols!==cols||data.rows!==rows)throw new Error('路线数据版本不匹配')
    const encoded=atob(data.bytes)
    const bytes=new Uint8Array(encoded.length)
    for(let i=0;i<encoded.length;i++)bytes[i]=encoded.charCodeAt(i)
    this.grid=unzlibSync(bytes,{out:new Uint8Array(count+1)})
    if(this.grid.length!==count)throw new Error('路线数据不完整')
    for(const [i,j] of data.links){
      if(!this.grid[i]||!this.grid[j])throw new Error('人行天桥数据不完整')
      const metres=Math.hypot(nodeX(i)-nodeX(j),nodeZ(i)-nodeZ(j))
      this.extra.set(i,[...this.extra.get(i)||[],{next:j,metres}])
      this.extra.set(j,[...this.extra.get(j)||[],{next:i,metres}])
    }
  }
}

/** Store only the active search frontier. Stale entries for a cheaper
 * arrival are discarded when popped, without a full reverse index. */
class Frontier {
  size=0
  ids:number[]=[]
  priority:number[]=[]
  add(id:number,value:number){
    let k=this.size++
    while(k>0){
      const p=(k-1)>>1
      if(this.priority[p]<=value)break
      this.priority[k]=this.priority[p]
      this.ids[k]=this.ids[p]
      k=p
    }
    this.priority[k]=value
    this.ids[k]=id
  }
  take(){
    const id=this.ids[0],n=--this.size
    if(n===0)return id
    const value=this.priority[n]
    let i=0
    for(let k=1;k<n;k=i*2+1){
      if(k+1<n&&this.priority[k+1]<this.priority[k])k++
      if(value<=this.priority[k])break
      this.priority[i]=this.priority[k]
      this.ids[i]=this.ids[k]
      i=k
    }
    this.priority[i]=value
    this.ids[i]=this.ids[n]
    return id
  }
}

// A few different initial directions keep an entrance between two grid
// points from snapping to a dead end. A person beneath the pedestrian
// deck may need to reach further than a normal 2 m cell to join the road.
function attachments(grid:Uint8Array,ground:Ground,spot:Landing,reverse:boolean){
  const {point:[x,z],floor}=spot
  const targets=new Map<number,number>()
  const center=cell(x,z)
  let inner=-1
  for(const radius of [1,3,6,9]){
    for(let r=-radius;r<=radius;r++)for(let c=-radius;c<=radius;c++){
      if(Math.max(Math.abs(c),Math.abs(r))<=inner)continue
      const i=center+r*cols+c
      if(!grid[i])continue
      const u=nodeX(i),v=nodeZ(i),h=ground.at(u,v)
      if(h===null||Math.abs(x-u)>2*radius+1.01)continue
      const ok=reverse?clearLine(ground,u,v,h,x,z,floor):clearLine(ground,x,z,floor,u,v,h)
      if(ok)targets.set(i,Math.hypot(x-u,z-v)*(grid[i]>>4))
    }
    if(targets.size)break
    inner=radius
  }
  return targets
}

const headingCost=[1,Math.SQRT2,1,Math.SQRT2,1,Math.SQRT2,1,Math.SQRT2]
const pause=()=>new Promise<void>(resolve=>setTimeout(resolve,0))
function check(signal?:AbortSignal){
  if(signal?.aborted)throw signal.reason
}

// Costs are in weighted metres. No path is cheaper than four per metre,
// even the lower road beneath the pedestrian overpass.
async function search(graph:Network,from:Map<number,number>,to:Map<number,number>,end:Point,signal?:AbortSignal){
  const {grid,extra}=graph
  const open=new Frontier(),dist=new Float32Array(count+1),prev=new Int32Array(count+1)
  const [x,z]=end
  const offer=(i:number,via:number,score:number)=>{
    const old=dist[i]
    // Negative = final. Rounding before comparing avoids queuing the
    // same single-precision value twice on long diagonal stretches.
    score=Math.fround(score)
    if(old!==0&&old<=score)return
    dist[i]=score
    prev[i]=via
    const dx=x-nodeX(i),dz=z-nodeZ(i)
    open.add(i,score+(i===count?0:4*Math.sqrt(dx*dx+dz*dz)))
  }
  for(const [i,price] of from)offer(i,-1,1+price)
  let until=performance.now()+7,turn=0
  while(open.size){
    if((++turn&1023)===0&&performance.now()>until){
      await pause()
      check(signal)
      until=performance.now()+7
    }
    const i=open.take()
    if(i===count){
      const result:number[]=[]
      for(let k=prev[i];k>=0;k=prev[k])result.push(k)
      return result.reverse()
    }
    const v=dist[i]
    if(v<0)continue
    dist[i]=-v
    const exit=to.get(i)
    if(exit!==undefined)offer(count,i,v+exit)
    const w=grid[i]>>4
    for(let d=0;d<8;d++){
      const j=neighbor(grid,i,d)
      if(j<0||dist[j]<0)continue
      offer(j,i,v+headingCost[d]*pitch*.5*(w+(grid[j]>>4)))
    }
    const cross=extra.get(i)
    if(cross)for(const {next:j,metres} of cross)offer(j,i,v+metres*.5*(w+(grid[j]>>4)))
  }
  return null
}

export function separation(a:Point,b:Point){return Math.hypot(a[0]-b[0],a[1]-b[1])}
function leg(ground:Ground,a:Landing,b:Landing,room=.19){
  return clearLine(ground,...a.point,a.floor,...b.point,b.floor,room)
}

/** Remove grid zigzags without cutting through a wall, a bend in a road or
 * the side of an elevated walkway. Check even a two-point segment against
 * the active model, so an outdated graph cannot route through new walls. */
async function straighten(ground:Ground,raw:Landing[],signal?:AbortSignal):Promise<Itinerary|null>{
  const points:Point[]=[raw[0].point]
  let length=0,until=performance.now()+7
  const pending=[raw.length-1]
  let i=0
  while(pending.length){
    if(performance.now()>until){
      await pause()
      check(signal)
      until=performance.now()+7
    }
    const j=pending.pop()!,a=raw[i],b=raw[j]
    const [x,z]=a.point,dx=b.point[0]-x,dz=b.point[1]-z
    const sq=dx*dx+dz*dz
    let error=0,split=0
    for(let k=i+1;k<j;k++){
      const u=raw[k].point[0]-x,v=raw[k].point[1]-z
      const s=sq?Math.max(0,Math.min(1,(u*dx+v*dz)/sq)):0
      const d=(u-dx*s)**2+(v-dz*s)**2
      if(d>error){split=k;error=d}
    }
    // Adjacent grid edges were checked with a wider berth offline. A
    // player can also start closer to a wall than the preferred margin.
    const room=j>i+1 ? .19 : i>0&&j<raw.length-1 ? .24 : 0
    if(error<=1.35**2&&leg(ground,a,b,room)){
      if(sq>0){points.push(b.point);length+=Math.sqrt(sq)}
      i=j
    }else{
      if(i+1===j)return null
      pending.push(j,split||((i+j)>>1))
    }
  }
  return {points,length}
}

export async function plan(graph:Network,ground:Ground,start:Landing,end:Landing,signal?:AbortSignal){
  check(signal)
  for(const {point,floor} of [start,end]){
    const h=ground.at(...point,floor)
    if(h===null||Math.abs(h-floor)>.001)return null
  }
  const length=separation(start.point,end.point)
  if(length<=12&&leg(ground,start,end))return {points:[start.point,end.point],length}
  const from=attachments(graph.grid,ground,start,false)
  const to=attachments(graph.grid,ground,end,true)
  if(!from.size||!to.size)return null
  const found=await search(graph,from,to,end.point,signal)
  if(!found)return null
  const raw=[start]
  for(const i of found){
    const point=node(i),floor=ground.at(...point)
    if(floor===null)return null
    raw.push({point,floor})
  }
  raw.push(end)
  return straighten(ground,raw,signal)
}
