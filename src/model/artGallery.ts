import type {Point} from '../core/types'
import type {Model,Surface} from './api'
import {doorL,doorR,exhibitEnd,front,lights,recess,right,sill,west} from './artGalleryPlan'
import {gallery,geometry} from '../../data/art-gallery.json'
import outlines from '../../data/gallery-letters.json'

const {lintel,rails}=geometry
const {base,height}=gallery
const back=front-recess,matte=0xfffef6,rail=0xc4d1d5,rubber=0x5a6471
const glyphs:Record<string,number[][][][]>=outlines

/** South-facing metal sign. Letter faces use Noto Serif CJK SC Regular
 * under the SIL OFL. See public/licenses/font.txt and art_letters.py. */
function nameplate(m:Model,detail:boolean){
  const letter=(ch:string,x:number,y:number,w:number,h:number,d:number)=>{
    for(const outline of glyphs[ch]){
      const rings=outline.map(r=>r.map(([u,v]):Point=>[west+x+w*(u*.001-.5),y+h*(v*.001-.5)]))
      m.upright?.(rings,front+.024+d,detail?d+.004:0,0x7b7e83,0x5a5a5a)
    }
  }
  for(const [i,ch] of Array.from('美术馆').entries())letter(ch,[2.166,3.78,5.362][i],7.247,.784,.805,.016)
  let x=6.386
  const spans=[.32,.29,.28,.17,.32,.32,.265,.265,.264,.3,.3]
  for(const [i,ch] of Array.from('ART GALLERY').entries()){
    if(ch!==' ')letter(ch,x+spans[i]/2,7.191,spans[i],.406,.012)
    x+=spans[i]+.02
  }
}

/** Two screened galleries, a walk-in recess and doors. The wall and
 * window axes are shared across detail levels. The rear of the recess,
 * second grid and fixtures are inferred, not surveyed. */
export function artGallery(m:Model,detail:boolean,soffit:number){
  const box=(a:number,b:number,u:number,v:number,y:number,h:number,c:number,s:Surface='metal')=>
    m.box([(a+b)*.5,(y+h)*.5,(u+v)*.5],[b-a,h-y,v-u],c,0,s)
  // The small ceramic squares are about a third the size of those
  // used by the earlier generic treatment. Align across the joints.
  const tile=(a:number,b:number,y:number,h:number)=>{
    const z=front+.024
    const light=(t:number)=>1.035+.27*t/height
    m.quad([a,y,z],[b,y,z],[b,h,z],[a,h,z],matte,'artTile',
      [(a-west)*2.7,y*2.7,(b-west)*2.7,h*2.7],[light(y),light(y),light(h),light(h)])
  }
  const side=(a:number,b:number,top:number)=>{
    m.quad([west-.009,.088,a],[west-.009,.088,b],[west-.009,top,b],[west-.009,top,a],
      0xe1e6e8,'artTile',[a*2.7,.1,b*2.7,top*2.7],[.805,.805,.863,.863])
  }
  box(west,right,149.14,back-.04,.076,soffit+.015,0xe6dfd2,'mosaic')
  // Continue the building up to the soffit over both bays and the recess.
  box(west,right,back-.05,front,lintel,soffit+.016,matte,'plaster')
  tile(west,right,lintel,height)
  tile(right,gallery.entryX,soffit,height)
  side(exhibitEnd,front+.024,height)
  side(149.14,exhibitEnd,height)
  for(const [i,[a,b,n]] of lights.entries()){
    const start=i===0?west:doorR,end=i===0?doorL:right
    box(start,end,back-.042,front-.148,.076,lintel,0xe0dfdb,'plaster')
    for(const [l,r] of [[start,a],[b,end]]){
      box(l,r,front-.15,front+.019,.076,lintel,matte,'plaster')
      tile(l,r,.076,lintel)
    }
    box(a,b,front-.151,front+.028,.076,sill,0xb4afad,'stone')
    const z=front-.059
    m.quad([a,sill,z],[b,sill,z],[b,lintel,z],[a,lintel,z],0x78899e,'artGlass')
    for(let j=0;j<=n;j++){
      const x=a+(b-a)*j/n,edge=j===0||j===n
      const w=edge?.042:.022
      if(detail)box(x-w-.014,x+w+.014,z-.029,z+.019,sill,lintel,rubber)
      box(x-w,x+w,z-.032,z+.051,sill,lintel,edge?rubber:rail)
    }
    for(const y of [sill+.03,...rails,lintel-.028]){
      if(detail)box(a,b,z-.029,z+.015,y-.039,y+.039,rubber)
      box(a,b,z-.029,z+.043,y-.024,y+.024,rail)
    }
  }
  // Interior returns become substantially darker toward the closed door.
  for(const sign of [-1,1]){
    const x=sign===1?doorL+.004:doorR-.004
    const f=front+.022,b=back+.038,u=sign===1?f:b,v=sign===1?b:f
    const shade=(a:number)=>a===f?.77:.18
    m.quad([x,.076,u],[x,.076,v],[x,lintel,v],[x,lintel,u],matte,'mosaic',
      [u*2.7,0,v*2.7,lintel*2.7],[shade(u),shade(v),shade(v)*.72,shade(u)*.81])
  }
  box(doorL,doorR,back-.042,front+.057,.045,base+.029,0xc7c4bd,'paving')
  box(doorL,doorR,back-.045,back+.038,.085,lintel,0x273845,'darkGlass')
  const middle=(doorL+doorR)*.5
  for(const x of [doorL+.028,middle-.961,middle,middle+.961,doorR-.028])
    box(x-.036,x+.036,back+.037,back+.123,base,lintel,0x797771)
  for(const y of [base+.085,2.48,3.11,4.85,lintel-.048])
    box(doorL,doorR,back+.023,back+.112,y-.047,y+.047,0x74706a)
  if(detail)for(const x of [middle-.124,middle+.124]){
    for(const y of [.88,1.45])box(x-.018,x+.018,back+.074,back+.228,y-.019,y+.019,rail)
    box(x-.018,x+.018,back+.22,back+.261,.79,1.54,0xd9d8cc)
  }
  nameplate(m,detail)
}
