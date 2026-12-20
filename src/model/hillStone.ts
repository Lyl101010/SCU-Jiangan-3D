import type {Point,Vec} from '../core/types'
import {at,type Pass,type Site} from './placeFrame'
import {hillFrame,hillSpec,hillSlope,hillYaw} from './hillPlan'
import {hillLetters} from './hillLetters'

// Local X across the carved face, -Z into the stone. Keep an unbroken
// flat area between the ridge at the left and the chipped right edge.
// y, left and right limits, front offset, depth, tilt of the break line
const breaks=[
  [-.33,-.946,.838,.023,1.15,.023],
  [.042,-.99,.875,.026,1.196,.066],
  [.38,-.961,.865,.019,1.254,.121],
  [.694,-.915,.976,0,1.311,.045],
  [1.436,-.867,.925,0,1.32,-.042],
  [1.568,-.846,.876,0,1.309,-.016],
  [2.18,-.826,.968,0,1.272,.041],
  [3.145,-.718,.889,0,1.147,-.035],
  [3.584,-.687,.664,0,.993,-.062],
  [3.834,-.609,.431,-.084,.849,-.148],
  [4.097,-.538,.147,-.231,.535,-.159],
  [4.273,-.215,-.086,-.412,.193,-.043],
]
function upright(i:number):Vec[]{
  const [y,a,b,front,d,tilt]=breaks[i]
  const h=(b-a)*.5,c=a+h
  const w=Math.min(1,h*1.5),cut=i===5?.072:0
  const row:Vec[]=[
    [-.87,.009,-.004],[-.731,.014,.092],[-.56,-.015,0],
    [.506,-.005,0],[.79,.009,-cut],[.93,-.02,-.132-cut],
    [1,.02,-.357],[.962,.033,-.698],[.746,.013,-.896],
    [.346,-.04,-1],[-.241,-.02,-.952],[-.711,.01,-.874],
    [-.929,-.026,-.639],[-1,.012,-.186],
  ]
  return row.map(([r,j,k],n)=>{
    const split=n>4||n<2
    const t=Math.sin(4.67*i+n*13.9)*Math.cos(n+i*3.6)*w
    const x=c+h*r+(split?.046*t:0)
    return [x,y+tilt*(r*.5+.43)+j*w+(split?.054*t:0),front+k*d+(split?.042*t:0)]
  })
}

// The sunlit left end is higher. The cleft on the front edge is also
// visible from below, when climbing the slope from the sidewalk.
function recumbent(i:number):Vec[]{
  const [y,w,d,x,z,slope]=[
    [-.32,.82,.44,-.02,-.09,0],
    [.05,.986,.581,.04,-.031,-.03],
    [.386,1.238,.683,-.01,-.043,-.21],
    [.539,1.186,.638,-.078,-.004,-.243],
    [.71,.91,.478,-.163,-.082,-.207],
    [.873,.318,.224,-.722,-.071,-.074],
  ][i]
  const edge:Point[]=[[-.77,.624],[-.424,.942],[-.109,.81],[.45,.9],[.862,.58],
    [1,-.025],[.787,-.737],[.31,-.904],[-.219,-1],[-.531,-.891],[-.887,-.624],[-1,.093]]
  return edge.map(([a,b],j)=>{
    const t=Math.cos(i*7.82-j*2.93)
    return [x+a*w+.041*t,y+a*slope+.036*Math.sin(j*2.2+i),z+b*d+.039*t]
  })
}

function boulder(pass:Pass,f:Site,y:number,levels:number[],layer:(i:number)=>Vec[]){
  const ring=layer(1).map(([a,,b])=>f.q(a,b))
  pass.obstacles?.push([ring])
  const {m}=pass
  if(!m)return
  const rows=levels.map(i=>layer(i).map(([a,h,b])=>f.p(a,y+h,b)))
  const colours=[0xe2c999,0xe0c598,0xe6cf9f,0xe5cf9f,0xdac08f,0xdabd92,0xd8bd91,0xdac091]
  const n=ring.length
  for(let k=1;k<rows.length;k++){
    const a=rows[k-1],b=rows[k]
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      m.quad(a[i],a[j],b[j],b[i],colours[i<4?i:(i+k)%4+4],'plaster')
    }
  }
  const last=rows.at(-1)!
  const mid=last.reduce((a,b)=>a.map((v,j)=>v+b[j]/n) as Vec,[0,0,0] as Vec)
  mid[1]+=.034
  for(let i=0;i<n;i+=2)m.quad(mid,last[i],last[i+1],last[(i+2)%n],0xe9d6b1,'plaster')
}

export function stones(pass:Pass){
  const {stem,slab}=hillSpec
  const stone=([u,v,r]:number[])=>at(pass,hillFrame.q(u,v),hillYaw+r)
  const level=([u,v]:number[])=>hillSlope(u,v)
  const full=pass.detail
  boulder(pass,stone(stem),level(stem),full?[0,1,2,3,4,5,6,7,8,9,10,11]:[0,3,6,8,10,11],upright)
  boulder(pass,stone(slab),level(slab),full?[0,1,2,3,4,5]:[0,2,4,5],recumbent)
  if(pass.m)hillLetters(pass.m,stone(stem),level(stem),full)
}
