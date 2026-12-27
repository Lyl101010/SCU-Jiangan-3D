import type {Point,Polygon} from '../core/types'
import {gallery} from '../../data/art-gallery.json'
import {site,model,lift} from '../../data/art-slope.json'

// Roof and toe are estimates in campus metres. Retain the OSM outer
// footprint. The inner slope and its six light positions are photo fits.
export const {west,east,toe,green,foot,setback}=site
export const {head,tail,end,rail,lamp,top,count,stations}=model
export {lift}
export const join=209, spur=-541.75, knee=220.9, lip=228.28
export const stair=-521.37,edge=-519.02
export const rise=(green-foot)/count,run=(toe-top)/count
const unit=(x:number)=>Math.max(0,Math.min(1,x))
export const level=(z:number)=>green-(green-foot)*unit((z-top)/(toe-top))
export const terrace=(z:number)=>green-(green-7.115)*unit((z-knee)/(lip-knee))
export const capX=(z:number)=>west+setback-(setback-.105)*unit((z-top)/(end-top))
export const capY=(z:number)=>level(z)+head+(tail-head)*unit((z-top)/(end-top))-
  (tail-.16)*unit((z-end)/(toe-end))

export function lawnHeight(x:number,z:number){
  if(x<spur||x>east||z<gallery.roofLimit||z>toe+.78)return
  if(z<=top)return green
  if(x<west)return z<=lip?terrace(z):undefined
  if(z>toe)return foot-(foot-.08)*(z-toe)/.78
  const t=x>=stair&&x<=edge ? rise*.53*unit(Math.min(z-top,toe-z)/run):0
  return level(z)+t
}

export type Letter=[glyph:string,left:number,right:number,z:number,height:number]
export const college:Letter[]=[
  ['C',-535.34,-534.22,234.46,1.41], ['O',-534.89,-533.42,231.43,1.42],
  // Grass hides the feet of both Ls. Use the height of the adjacent O.
  ['L',-533.14,-532.31,231.01,1.42], ['L',-532.15,-531.34,229.73,1.42],
  ['E',-531.13,-530.24,227.26,1.42], ['G',-530.38,-529.05,225.75,1.47],
  ['E',-528.86,-528.01,223.95,1.42], ['o',-527.57,-527.01,225.50,.55],
  ['f',-526.91,-526.51,225.28,.75], ['A',-526.39,-524.97,219.91,1.48],
  ['R',-525.02,-523.74,221.70,1.50], ['T',-523.68,-522.46,222.58,1.45],
  ['S',-522.64,-521.55,225.20,1.48],
]
const line=(word:string,bounds:number[][],z:number,dz:number,h:number):Letter[] =>
  Array.from(word,(s,i)=>[s,bounds[i][0],bounds[i][1],z+dz*i,h])
export const chinese=line('四川大学艺术学院',[
  [-532.66,-532.11],[-532.03,-531.49],[-531.45,-530.86],[-530.81,-530.23],
  [-530.20,-529.59],[-529.56,-528.99],[-528.96,-528.37],[-528.32,-527.73]
],238.31,-.032,.516)
export const english=line('SICHUANUNIVERSITY',[
  [-529.11,-528.74],[-528.71,-528.58],[-528.53,-528.12],[-528.10,-527.62],
  [-527.58,-527.11],[-527.07,-526.65],[-526.61,-526.09],
  [-525.88,-525.40],[-525.35,-524.84],[-524.81,-524.67],[-524.64,-524.16],
  [-524.14,-523.81],[-523.79,-523.39],[-523.35,-522.95],[-522.93,-522.78],
  [-522.75,-522.32],[-522.30,-521.86]
],234.62,0,.525)
export const letterDepth=(h:number)=>h>1?.186:.107

export const crestBed:Point[]=[[-535.53,215.42],[-521.48,215.42]]
export const lowBed:Point[]=[[-535.91,242.09],[-531.1,241.81],[-521.59,240.95]]
// The photograph shows a pierced white screen beside the hedge. Leave
// the two halves ajar to preserve the simulated walk onto the roof.
export const leaves:[Point,Point][]=[
  [[-521.44,215.58],[-521.10,216.69]],
  [[-518.98,215.58],[-519.30,216.69]]
]

const box=(a:number,b:number,z0:number,z1:number):Polygon=>[[[a,z0],[b,z0],[b,z1],[a,z1]]]
export function strip(a:Point,b:Point,half:number):Polygon{
  const u=b[0]-a[0],v=b[1]-a[1],k=half/Math.hypot(u,v)
  const p=([x,z]:Point,s:number):Point=>[x+s*v*k,z-s*u*k]
  return [[p(a,1),p(b,1),p(b,-1),p(a,-1)]]
}
type Rank=[shape:Polygon,low:number,high:number]
function fixtures():Rank[]{
  const list:Rank[]=[]
  for(const [a,b] of leaves)list.push([strip(a,b,.062),green-.24,green+2.04])
  list.push([strip(crestBed[0],crestBed[1],.43),green,green+2.1])
  for(let i=1;i<lowBed.length;i++){
    const a=lowBed[i-1],b=lowBed[i]
    list.push([strip(a,b,.32),level(a[1])-.12,level(b[1])+.61])
  }
  for(const [,a,b,z,h] of college)
    list.push([box(a,b,z-letterDepth(h),z),level(z),level(z)+lift+h])
  for(const row of [chinese,english]){
    const [,a,,z,h]=row[0],[,,b,v]=row[row.length-1]
    list.push([box(a,b,v-letterDepth(h),z),level(z),level(v)+lift+h])
  }
  for(const z of stations)
    list.push([box(rail-.09,rail+.09,z-.09,z+.09),level(z),level(z)+lamp])
  return list
}
export function lawnBarriers():Polygon[]{
  return [
    box(spur,spur+.37,gallery.portal.south,lip),
    box(spur,west,lip-.16,lip),
    box(-539.56,-538.99,lip-.27,lip),
    [[ [west-.09,top],[capX(top)+.125,top],[capX(end)+.125,end],
       [west+.23,toe+.39],[west-.09,toe+.39] ]],
    box(east-.21,east,gallery.portal.south,toe+.39),
    ...fixtures().map(([rect])=>rect),
  ]
}

export function lawnVolumes(add:(p:Polygon,bottom:number,top:number)=>void){
  add(box(spur,east,join,top),0,green)
  add(box(spur,west,top,knee),0,green)
  add(box(east-.21,east,212.11,215.58),green,green+2.04)
  for(let i=0;i<4;i++){
    const a=knee+(lip-knee)*i/4
    add(box(spur,west,a,a+(lip-knee)/4),0,terrace(a)+.14)
  }
  for(let i=0;i<16;i++){
    const a=top+(toe-top)*i/16,b=top+(toe-top)*(i+1)/16
    add(box(west,east,a,b),0,level(a)+.08)
    add(box(west-.09,capX(a)+.13,a,b),level(b),capY(a))
    add(box(east-.21,east,a,b),level(b),capY(a))
  }
  for(const item of fixtures())add(...item)
}
