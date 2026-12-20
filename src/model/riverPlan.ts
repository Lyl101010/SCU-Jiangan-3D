import type {Campus,Point,Ring,Vec} from '../core/types'
import {addGrade,type Grades} from '../core/grades'
import {lakeLevel} from '../core/elevation'

export type Section={t:number,width:number,points:Vec[],paved:boolean}
export type Reach={north:boolean,rows:Section[]}
export type Margin={banks:Reach[],walkable:Grades}
const cache=new WeakMap<Campus,Margin>()
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const lerp=(a:Point,b:Point,t:number):Point=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])

// Perpendicular slice from old field edge (0) to exposed water (9).
// Close to the bridge a level walk lies between 4 and 5, below the lawn.
// Its stone cap, low vertical face and sloping revetment occupy 5 to 9.
function section(a:Point,b:Point,t:number,start:number,end:number):Section{
  const width=distance(a,b)
  const gap=Math.max(0,start-t,t-end)
  const blend=Math.max(0,1-gap/9)
  const wave=Math.sin(t*.261)+.56*Math.cos(t*.447)
  const ground=(s:number,y:number):Vec=>[mix(a[0],b[0],s),y,mix(a[1],b[1],s)]
  const edge=(s:number,y:number,inland:number,h:number)=>{
    const frac=1-inland/Math.max(7,width)
    return ground(mix(s,frac,blend),mix(y,h,blend))
  }
  return {t,width,paved:gap<.0001,points:[
    ground(0,0),
    ground(.127,(.057+wave*.042)*Math.min(1,width/4)),
    ground(.281,-.09+wave*.052),
    ground(.419,-.339+wave*.077),
    edge(.575,-.715+.068*wave,4.26,-.809),
    edge(.711,-1.123+.046*wave,1.993,-.821),
    edge(.776,-1.396+.038*wave,1.731,-.821),
    edge(.837,-1.587+.027*wave,1.694,-1.291),
    edge(.946,-1.936+.021*wave,.289,lakeLevel+.14),
    ground(1,lakeLevel)
  ]}
}

function reach(land:Ring,water:Ring,north:boolean):Reach{
  const first=north?49:69,last=north?2:111,d=north?-1:1
  // Distance along the toe is zero at 23 (north) or 94 (south).
  const origin=north?23:94,start=north?4.5:29.3,end=north?137:159
  let t=0
  for(let i=first;i!==origin;i+=d)t-=distance(water[i],water[i+d])
  const rows:Section[]=[]
  for(let i=first;i!==last;i+=d){
    const a=water[i],b=water[i+d],length=distance(a,b)
    const n=Math.ceil(Math.max(length,distance(land[i],land[i+d]))/5.4)
    const stops=Array.from({length:n},(_,j)=>j/n)
    for(const key of [start,end]){
      const k=(key-t)/length
      if(k>0&&k<1)stops.push(k)
    }
    for(const k of stops.sort((a,b)=>a-b)){
      rows.push(section(lerp(land[i],land[i+d],k),lerp(a,b,k),t+length*k,start,end))
    }
    t+=length
  }
  rows.push(section(land[last],water[last],t,start,end))
  return {north,rows}
}

export function riverSite(data:Campus):Margin{
  const known=cache.get(data)
  if(known)return known
  const a=data.areas.find(a=>a.id==='w291753949')
  const banks=a?.channel?[reach(a.plan[0],a.channel,true),reach(a.plan[0],a.channel,false)]:[]
  const walkable:Grades=new Map()
  for(const {rows} of banks)for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],width=Math.min(a.width,b.width)
    // Do not walk down the steep, narrow triangles where a bank tapers out.
    const end=width>5?5:width>3?3:width>1.5?2:0
    for(let j=0;j<end;j++){
      addGrade(walkable,[a.points[j],b.points[j],b.points[j+1],a.points[j+1]])
    }
  }
  const result={banks,walkable}
  cache.set(data,result)
  return result
}
