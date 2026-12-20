import type {Vec} from '../core/types'
import type {Model} from './api'
import type {Site} from './placeFrame'

// Hand-built centrelines in a 100 by 100 box. Third value is the pen
// diameter. Each stroke starts and ends with a separately tapered cut.
type Stroke=Vec[]
const bu:Stroke[]=[
  [[9,24,1],[20,23,13],[47,11,19],[64,7,19],[74,13,8],[60,24,13],[40,53,22],[20,85,22],[6,94,4]],
  [[41,40,3],[51,48,16],[53,68,20],[50,95,14],[43,87,1]],
  [[56,57,2],[71,53,13],[89,60,19],[95,73,11],[92,79,2]],
]
const gao:Stroke[]=[
  [[44,3,1],[56,7,10],[64,11,6],[57,14,2],[24,32,1]],
  [[12,32,2],[20,35,6],[54,29,6],[81,25,4],[85,27,1]],
  [[36,43,1],[38,52,6],[37,68,5],[33,64,1]],
  [[37,51,1],[54,40,6],[62,34,6],[65,40,8],[62,62,8],[58,65,1]],
  [[37,63,1],[53,56,6],[60,51,2]],
  [[7,68,1],[15,73,15],[12,89,21],[4,97,5]],
  [[15,75,1],[44,69,7],[66,65,6],[88,65,9],[94,68,8],[94,86,9],[90,96,9],[80,92,6],[66,88,1]],
  [[35,81,2],[43,88,9],[44,98,7],[40,97,2]],
  [[40,86,1],[59,80,5],[64,80,6],[61,94,7],[56,95,2]],
  [[42,96,1],[55,92,7],[62,90,2]],
]
const shan:Stroke[]=[
  [[62,11,1],[55,4,11],[46,22,15],[48,48,15],[61,50,13],[72,30,10],[66,11,5],[60,9,1]],
  [[16,10,1],[21,32,14],[3,76,14],[5,94,6],[25,94,4],[63,55,6],[69,44,1]],
  [[77,25,1],[87,31,14],[86,57,17],[94,80,9],[99,86,1]],
]

function soften(stroke:Stroke){
  const result=[stroke[0]]
  for(let i=1;i<stroke.length;i++){
    const a=stroke[i-1],b=stroke[i]
    for(const t of [.22,.78])result.push(a.map((v,k)=>v+(b[k]-v)*t) as Vec)
  }
  result.push(stroke.at(-1)!)
  return result
}

/** A dark, slightly lower rim frames the painted surface. At a distance
 * keep just the red strokes, with a little more clearance for depth. */
export function hillLetters(m:Model,f:Site,y:number,detail:boolean){
  const write=(strokes:Stroke[],x:number,top:number,w:number,h:number)=>{
    for(const [index,stroke] of strokes.entries()){
      const path=detail?soften(stroke):stroke
      const points=path.map(([u,v,r]):Vec=>[x+(u/100-.5)*w,y+top-v/100*h,w*r/200])
      const z=(detail?.009:.022)+index*.00033
      for(const rim of detail?[true,false]:[false]){
        let last:Vec[]=[]
        for(const [i,[u,v,r]] of points.entries()){
          const [a,b]=points[Math.max(0,i-1)],[c,d]=points[Math.min(i+1,points.length-1)]
          const k=(r+(rim?.006:detail?0:.004))/Math.max(.0001,Math.hypot(c-a,d-b))
          const ends=[-1,1].map(t=>f.p(u-t*k*(d-b),v+t*k*(c-a)-(rim?.006:0),rim?.004:z))
          if(i)m.quad(last[0],ends[0],ends[1],last[1],rim?0x822520:0xd51e19,'plaster')
          last=ends
        }
      }
    }
  }
  write(bu,.035,3.393,.602,.556)
  write(gao,.031,2.435,.548,.846)
  write(shan,.008,1.228,.568,.384)
}
