import type {Model,frame} from './api'
import {seeded} from '../core/geometry'
import type {Vec} from '../core/types'
import type {Shoot} from './bedShoots'

/** Solid parts of the centre planting on the island and west causeway.
 * Sight lines in SCU 1700 and 35705 put the tallest patch on the island.
 * The other two strips are substantially lower in the same photographs. */
export const medians=[
  {mid:-305,span:19,tall:false},
  {mid:-272,span:19,tall:false},
  {mid:-133.55,span:22,tall:true}
]

type Crown={x:number,z:number,rx:number,rz:number,top:number,seed:number,tone:number}
const swatches=[0x5b843e,0x779643,0x6b9547,0x8e9f4c,0x567635,0x6d883e]
const soil=.564
function planting({mid,span,tall}:typeof medians[number]){
  const rand=seeded(170013+Math.round(mid*10))
  const list:Crown[]=[]
  const rows=tall?9:10
  for(let i=0;i<rows;i++)for(const side of [-1,1]){
    const x=mid+(i/(rows-1)-.5)*(span-(tall?3.2:2.54))+(rand()-.5)*.41
    const z=side*(.98+.205*rand())
    const rx=(tall?1.45:1.127)+rand()*.253
    const rz=1.236+rand()*.203
    const h=tall?3.57+rand()*.99+.28*Math.cos(x*.52):.862+rand()*.508
    list.push({x,z,rx,rz,top:h,seed:rand()*6.28,tone:Math.floor(rand()*swatches.length)})
  }
  return list
}
export const medianCrowns=medians.map(planting)

// Elliptical crowns are broadest midway up, rougher near their tops.
// Keep the same envelope for the solid and matching leaf layer.
function surface(c:Crown,t:number,angle:number):Vec{
  const height=c.top-soil
  const k=Math.sin(t*2.89+.187)
  const arc=Math.sqrt(Math.max(0,k))*(.98+.079*Math.sin(angle*4+c.seed)+.046*Math.cos(angle*7+7*t))
  const tip=.097*Math.sin(angle*3+c.seed*2)*Math.sin(Math.PI*t)
  const x=c.x+c.rx*arc*Math.cos(angle)+.126*t*Math.cos(c.seed)
  const z=c.z+c.rz*arc*Math.sin(angle)+.105*t*Math.sin(c.seed)
  return [x,soil+t*height+tip*Math.min(1,height),z]
}

export function medianCore(m:Model,basis:ReturnType<typeof frame>,detail:boolean){
  for(const [i,patch] of medianCrowns.entries()){
    const tall=medians[i].tall
    const n=detail?(tall?9:7):6
    const levels=detail&&tall?[0,.16,.45,.714,.914,1]:[0,.43,.845,1]
    for(const crown of patch){
      const tone=swatches[crown.tone]
      const point=(t:number,k:number)=>{
        const [x,y,z]=surface(crown,t,k/n*Math.PI*2+crown.seed)
        // Keep the opaque core behind the moving leaf tips. The tapered
        // shoulder retains its silhouette beyond the detail range.
        const fraction=tall?.872:.91
        return basis.p(crown.x+(x-crown.x)*fraction,y-.04*t,crown.z+(z-crown.z)*fraction)
      }
      for(let j=1;j<levels.length;j++){
        const low=levels[j-1],high=levels[j]
        for(let k=0;k<n;k++){
          const a=point(low,k),b=point(high,k),c=point(high,k+1),d=point(low,k+1)
          m.quad(a,b,c,d,j===1?0x30451e:tall&&high<1?0x4c6c33:tone,'foliage')
        }
      }
      const cap=Array.from({length:n},(_,k)=>point(1,k))
      const polygon=cap.map(([x,,z]):[number,number]=>[x,z])
      m.prism([polygon],crown.top-.08,.04,tone,'foliage')
    }
  }
}

export function medianShoots(i:number,emit:Shoot){
  const tall=medians[i].tall
  const rand=seeded(3570519+i)
  for(const c of medianCrowns[i]){
    const n=tall?421:114
    for(let j=0;j<n;j++){
      const cap=rand()<.187
      const t=cap?.793+rand()*.207:.058+.895*rand()
      const angle=j*2.399963+rand()*.46
      const [x,y,z]=surface(c,t,angle)
      const bright=t*.51+.79
      const pow=bright*(.56+rand()*.813)
      const width=tall?.603+.234*rand():.388+.26*rand()
      const tilt=cap?.79+rand()*.74:.032+rand()*.62
      emit(x,y,z,width,angle-Math.PI/2+(rand()-.5)*1.56,tilt,swatches[c.tone],pow,Math.floor(rand()*3))
    }
  }
}
