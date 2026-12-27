import type {Point} from '../core/types'
import type {Model} from './api'
import {chinese,college,english,letterDepth,level,lift,type Letter} from './artLawnPlan'
import contours from '../../data/art-letters.json'

// Outlines for the 24 glyphs on the lawn. Noto Sans CJK SC Bold 2.004,
// SIL OFL 1.1. See public/licenses/font.txt and scripts/geo/art_letters.py.
const shapes:Record<string,number[][][][]>=contours
const white=0xf8fbff, silver=0xc4d0d4

export function artDisplay(m:Model,detail:boolean){
  const letter=([ch,a,b,z,h]:Letter)=>{
    const y=level(z)+lift,d=letterDepth(h)
    for(const shape of shapes[ch]){
      const profile=shape.map(r=>r.map(([u,v]):Point=>[a+(b-a)*u*.001,y+v*h*.001]))
      // The painted faces are much brighter than their support frames.
      // Local daylight approximation. All lighting and fog still apply.
      m.upright?.(profile,z,detail?d:0,white,silver,[2.19,2.93,3.12])
      if(!detail)continue
      // Stand each detached part on an actual stroke, including Chinese
      // dots and the disconnected bars of 川. Recess the fixing behind it.
      const ring=profile[0]
      const bottom=Math.min(...ring.map(v=>v[1]))
      const low=ring.filter(v=>v[1]<bottom+h*.055)
      const x0=Math.min(...low.map(v=>v[0])),x1=Math.max(...low.map(v=>v[0]))
      const depth=z-d*.78,r=h>1?.046:.023
      const base=level(depth)-.016
      for(const x of x1-x0>h*.37?[x0+r,x1-r]:[(x0+x1)*.5]){
        m.box([x,(base+bottom+.032)*.5,depth],[r,bottom+.032-base,r],0x717c72,0,'metal')
      }
    }
  }
  for(const row of [college,english,chinese])row.forEach(letter)
  if(!detail)return
  for(const row of [english,chinese]){
    const [,a,,z]=row[0],[,,b,v]=row[row.length-1]
    m.beam([a,level(z)+.064,z-.06],[b,level(v)+.064,v-.06],.108,.025,0xbec6bf,'metal')
  }

  // Shallow baffles under the sign follow the changes of alignment
  // visible in the original, before tapering into the grass at the ends.
  const strips:Point[][]=[
    [[-534.98,222.49],[-528.34,222.53],[-525.7,221.06],[-521.68,221.13]],
    [[-535,226.15],[-530.46,226.15],[-527.6,224.22],[-521.66,224.19]],
    [[-535.05,229.08],[-530.44,228.83],[-526.92,228.97],[-521.82,229.12]],
    [[-535.12,233.1],[-529.32,232.83],[-526.72,231.30],[-521.74,231.44]],
    [[-535.11,236.7],[-532.36,236.71],[-529.78,235.29],[-521.79,235.48]],
    [[-535.19,238.78],[-532.26,239],[-528.1,239.03],[-523.63,237.99],[-521.72,238.05]],
  ]
  for(const line of strips)for(let j=1;j<line.length;j++){
    const [a,u]=line[j-1],[b,v]=line[j]
    const y=level(u),t=level(v)
    m.quad([a,y-.019,u],[b,t-.019,v],[b,t+.137,v],[a,y+.137,u],0x8eaea6,'metal',
      undefined,[.81,.81,1.1,1.1])
    m.beam([a,y+.14,u],[b,t+.14,v],.093,.046,0xe0e6df,'plaster')
  }
}
