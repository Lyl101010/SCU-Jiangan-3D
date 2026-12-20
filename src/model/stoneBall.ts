import type {Vec} from '../core/types'
import type {Model} from './api'

/** Turned granite on a low, splayed base. Its exact footprint also
 * supplies a decagonal collision boundary in the plaza and at the gate. */
export function stoneBall(m:Model,[x,y,z]:Vec,detail:boolean){
  const count=detail?16:8,bands=detail?9:4,radius=.299
  m.cylinder([x,y+.053,z],.316,.106,0x998677,'stone',.215,count)
  if(detail){
    m.cylinder([x,y+.014,z],.326,.027,0x756354,'stone',.322,count)
    m.cylinder([x,y+.101,z],.226,.025,0x8b7664,'stone',.223,count)
  }
  const ring=(i:number)=>{
    const a=-.802+i*((Math.PI/2-.138)+.802)/bands,r=radius*Math.cos(a)
    return Array.from({length:count},(_,j):Vec=>{
      const b=j*Math.PI*2/count
      return [x+r*Math.cos(b),y+.315+radius*Math.sin(a),z-r*Math.sin(b)]
    })
  }
  let points=ring(0)
  for(let i=1;i<=bands;i++){
    const above=ring(i)
    for(let j=0;j<count;j++){
      const k=(j+1)%count
      m.quad(points[j],points[k],above[k],above[j],i===1?0xa48e7c:0xc4b09c,'stone')
    }
    points=above
  }
  for(let j=1;j+2<count;j+=2)
    m.quad(points[0],points[j],points[j+1],points[j+2],0xc4b09c,'stone')
}
