import type {Point} from '../core/types'
import {frame,type Model} from './api'
import {fins,roof,swimFrame,swimYaw} from './swimPlan'
import lawn from '../../data/art-letters.json'
import extensions from '../../data/swim-letters.json'

// Noto Sans CJK SC Bold 2.004. Only the eight missing shapes are
// added to the lawn alphabet. SIL OFL 1.1, public/licenses/font.txt.
const outlines:Record<string,number[][][][]>={...lawn,...extensions}
const name='未来游泳馆',subtitle='FUTURE SWIMMING CENTER'
const widths:Record<string,number>={
  F:.456,U:.573,T:.565,R:.568,E:.465,S:.542,W:.876,I:.148,
  M:.672,N:.566,G:.596,C:.575,' ':.25
}
const span=8.77
const aspect=span/(Array.from(subtitle).reduce((n,ch)=>n+widths[ch],0)+.066*(subtitle.length-1))
const yaw=swimYaw-Math.PI/2,centre=roof.z-6.5,outset=.9
const {p}=frame(swimFrame.q(-roof.x-outset,centre),yaw)

export function swimName(m:Model,detail:boolean){
  for(const [text,y,h,d] of [[name,14.476,1.384,.098],[subtitle,13.273,.398,.064]] as const){
    const back=-d-.067
    // Two rails, each supported on four of the western blade axes.
    m.box(p(0,y,back),[8.78,.119,.14],0x3a2425,yaw,'metal')
    for(const i of [48,51,54,56]){
      const v=-roof.z+2*roof.z*(i+.65)/fins.returnCount
      m.box(p(v-centre,y,(back-outset)/2),[.082,.093,back+outset],0x453d39,yaw,'metal')
    }
    let a=-span/2
    for(const ch of Array.from(text)){
      const chinese=text===name
      const gap=chinese ? .082 : .066*aspect
      const width=chinese?(span-4*gap)/5:widths[ch]*aspect
      if(ch!==' ')for(const part of outlines[ch]){
        const rings=part.map(r=>r.map(([u,v]):Point=>[a+u*width*.001,y+(v*.001-.5)*h]))
        m.upright?.(rings,0,detail?d:0,0xf5faff,0xc5ccd5,undefined,p)
        if(!detail)continue
        const heights=rings[0].map(v=>v[1]-y)
        if(Math.min(...heights)<.052&&Math.max(...heights)>-.052)continue
        // Rivet disconnected strokes back to the rail. Pick the
        // closest outline vertex so that the pad engages the stroke.
        const [x,t]=rings[0].reduce((a,b)=>Math.abs(a[1]-y)<Math.abs(b[1]-y)?a:b)
        m.box(p(x,(t+y)*.5,-d-.016),[.045,Math.abs(t-y)+.041,.048],0x403235,yaw,'metal')
      }
      a+=width+gap
    }
  }
}
