import type {Point} from '../core/types'
import type {Model} from './api'
import {spur} from './artLawnPlan'
import {shapes,metrics} from '../../data/passage-letters.json'

// West face. Normalised outlines from the OFL fonts Ma Shan Zheng and
// Noto Serif CJK SC. The approximate writing and spacing follow
// the SCU GIS image.
const profiles:Record<string,number[][][][]>=shapes
const advances:Record<string,number[]>=metrics
const title='四川大学艺术学院'
const centres=[191.82,193.28,194.79,196.17,197.56,199.10,200.46,201.96]
const widths=[1.42,1.14,1.16,1.09,1.09,1.18,1.06,1.20]
const heights=[.78,1.13,1.06,1.28,1.23,1.12,1.24,1.19]
const english='Arts College of Sichuan University'
const factor=10.58/Array.from(english).reduce((sum,ch)=>sum+advances[ch][0],0)

export function artTitle(m:Model,detail:boolean){
  function letter(ch:string,z:number,y:number,w:number,h:number,d:number){
    for(const part of profiles[ch]){
      const shape=part.map(r=>r.map(([u,v]):Point=>[z+w*u*.001,y+h*v*.001]))
      m.upright?.(shape,spur-d-.034,detail?d:0,0x77757a,0x484747,undefined,true)
    }
  }
  for(let i=0;i<title.length;i++){
    const w=widths[i],h=heights[i]
    letter(title[i],centres[i]-w/2,5.98-h/2,w,h,.104)
  }
  let start=191.72
  for(const ch of english){
    const [step,left,bottom,right,top]=advances[ch]
    if(ch!==' ')letter(ch,start+left*factor,4.637+bottom*factor,(right-left)*factor,(top-bottom)*factor,.052)
    start+=step*factor
  }
}
