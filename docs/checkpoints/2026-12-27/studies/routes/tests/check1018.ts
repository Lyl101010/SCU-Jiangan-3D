import {readFileSync} from 'node:fs'
import {Ground} from '../src/navigation/ground'
import {Network,plan} from '../src/navigation/router'
import {gallerySurface} from '../src/model/artCourtPlan'
import {nodeX,nodeZ} from '../src/navigation/walkGrid'
import type {Point} from '../src/core/types'
const read=(f:string)=>JSON.parse(readFileSync(f,'utf8'))
const g=new Ground(read('public/data/layout.json'),[read('public/data/canopy.json')])
function inspect(graph:Network){
  const stats:Record<string,number>={}
  for(let i=0;i<graph.grid.length;i++){
    const x=nodeX(i),z=nodeZ(i)
    if(!graph.grid[i]||x< -592||x> -540||z<178||z>222)continue
    const s=gallerySurface(x,z)
    if(!s)continue
    const key=s+(graph.grid[i]>>4)
    stats[key]=(stats[key]||0)+1
  }
  console.log(JSON.stringify(stats))
}
function distance(points:Point[]){
  let lawn=0
  for(let j=1;j<points.length;j++){
    const [x,z]=points[j-1],[u,v]=points[j],d=Math.hypot(x-u,z-v)
    const n=Math.ceil(d/.08)
    for(let k=0;k<n;k++){
      const t=(k+.5)/n
      if(gallerySurface(x+t*(u-x),z+t*(v-z))==='grass')lawn+=d/n
    }
  }
  return +lawn.toFixed(2)
}
const at=(point:Point)=>({point,floor:g.at(...point,0)!})
const a:Point=[-588,185.8],b:Point=[-582,185.3],c:Point=[-547.68,185.98],d:Point=[-530,184],e:Point=[-555.9,183.22]
for(const dir of process.argv.slice(2)){
  const graph=new Network(read(dir+'/public/data/walk.json'))
  console.log(dir)
  inspect(graph)
  for(const [p,q] of [[a,c],[b,c],[b,d],[a,e],[c,a],[c,b],[d,b],[e,a],[a,d],[d,a]]){
    const r=await plan(graph,g,at(p),at(q))
    if(!r)console.log('blocked',p,q)
    else console.log(r.length.toFixed(2),distance(r.points),r.points.map(pt=>pt.join(',')).join(' '))
  }
}
