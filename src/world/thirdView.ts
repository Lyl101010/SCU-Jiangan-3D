import * as T from 'three'
import {thirdBays,thirdId,thirdPlan} from '../core/eastThirdPlan'
import type {Campus,Point} from '../core/types'
import type {Plant} from './planting'

// The facade starts at u=0. Keep trees beyond both ends for angled views.
// A column groups nearby candidates. The shader uses each tree's real
// position and height, never the bin centre, to place the reflected image.
export const streetBins=40,binStep=4,binStart=-28,perRow=3
export const streetRows=[13,23.5,39]
export const facingEdges=[
  ['w914373394',0],['w914373394',1],['w914373394',3], // East dining
  ['w923118807',7],['w923118807',0],['w923118807',1],['w923118807',2],
  ['w923118700',3],['w923118700',4]
] as const

/** The final two rows hold the endpoints, heights and storey counts of
 * nearby walls. Coordinates use the same frame as the rendered front. */
export function thirdView(data:Campus,plants:Plant[]){
  const buildings=new Map(data.buildings.map(b=>[b.id,b]))
  const wing=thirdPlan(buildings.get(thirdId)!.plan[0])
  const [x,z]=wing.q(0),[xx,zz]=wing.q(1),dx=xx-x,dz=zz-z
  const local=([a,b]:Point):Point=>[(a-x)*dx+(b-z)*dz,(a-x)*dz-(b-z)*dx]
  const pitch=wing.width/thirdBays(wing.width)
  const layers=perRow*streetRows.length
  const field=new Float32Array(streetBins*(layers+2)*4)
  const rows:Plant[][]=streetRows.map(()=>[])
  for(const [a,b,h,k] of plants){
    if(k>=6||Math.abs(a-x)>160||Math.abs(b-z)>160)continue
    const [u,v]=local([a,b])
    if(u<binStart||u>binStart+binStep*streetBins)continue
    const strip=v>=6&&v<17?0:v>18.2&&v<26?1:v>35&&v<43?2:-1
    if(strip>=0)rows[strip].push([u,v,h,k])
  }
  for(const [j,row] of rows.entries()){
    for(let i=0;i<streetBins;i++){
      const base=binStart+(i+.5)*binStep
      const batch=row.slice().sort((a,b)=>Math.abs(a[0]-base)-Math.abs(b[0]-base))
        .slice(0,perRow).sort((a,b)=>a[1]-b[1])
      for(const [k,t] of batch.entries())field.set(t,4*(i+(j*perRow+k)*streetBins))
    }
  }
  for(const [slot,[id,edge]] of facingEdges.entries()){
    const b=buildings.get(id)!,r=b.plan[0]
    const a=local(r[edge]),c=local(r[(edge+1)%r.length])
    field.set([...a,c[0]-a[0],c[1]-a[1]],4*(slot+layers*streetBins))
    field.set([b.height,b.floors,+(id==='w914373394'),pitch],4*(slot+(layers+1)*streetBins))
  }
  const map=new T.DataTexture(field,streetBins,layers+2,T.RGBAFormat,T.FloatType)
  map.name='East Three street'
  map.needsUpdate=true
  return map
}
