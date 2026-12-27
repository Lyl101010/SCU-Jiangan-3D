import {deflateSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
import type {Campus,Layer,Point} from '../../src/core/types'
import {Ground,overpass} from '../../src/navigation/ground'
import {gallerySurface} from '../../src/model/artCourtPlan'
import {Footprint} from '../../src/navigation/footprint'
import {catalog,walkPoint} from '../../src/navigation/places'
import {cell,clearLine,cols,count,neighbor,node,nodeX,nodeZ,north,offsets,pitch,rows,west,
  type Link,type WalkData} from '../../src/navigation/walkGrid'

// A quiet path has the lowest cost. Unmarked dry land is a last resort.
// Retain planting and playing fields as places to visit, not shortcuts.
const cost:Partial<Record<Layer,number>>={
  bridge:4,path:4,plaza:4,paving:5,road:5,curb:7,sport:14,wood:14
}

function surfaces(data:Campus){
  const weights=new Uint8Array(count)
  for(const {layer,plan} of data.areas){
    const w=cost[layer]
    if(!w)continue
    const poly=new Footprint(plan),xs=plan[0].map(p=>p[0]),zs=plan[0].map(p=>p[1])
    const x0=Math.max(0,Math.ceil((Math.min(...xs)-west)/pitch))
    const x1=Math.min(cols-1,Math.floor((Math.max(...xs)-west)/pitch))
    const z0=Math.max(0,Math.ceil((Math.min(...zs)-north)/pitch))
    const z1=Math.min(rows-1,Math.floor((Math.max(...zs)-north)/pitch))
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      const i=z*cols+x
      if((!weights[i]||w<weights[i])&&poly.hit(west+x*pitch,north+z*pitch))weights[i]=w
    }
  }
  return weights
}

export function createGrid(data:Campus,trees:[number,number,number,number][]):WalkData{
  const start=performance.now()
  const elapsed=()=>((performance.now()-start)/1000).toFixed(2)+'s'
  const ground=new Ground(data,[trees])
  const weights=surfaces(data)
  const grid=new Uint8Array(count),height=new Float64Array(count).fill(NaN)
  let cells=0,edges=0
  for(let i=0;i<count;i++){
    const x=nodeX(i),z=nodeZ(i),y=ground.at(x,z)
    if(y===null)continue
    assert.ok(i>=cols&&i<count-cols&&i%cols>0&&i%cols<cols-1,'grid border must be empty')
    cells++
    height[i]=y
    const art=gallerySurface(x,z)
    const w=y<0?15:art==='grass'?11:weights[i]||(art==='paving'?cost.paving!:y>.025&&y<1?6:11)
    grid[i]=w<<4
  }
  console.log('Cells',cells,'of',count,elapsed())
  const pass=(i:number,j:number)=>clearLine(ground,nodeX(i),nodeZ(i),height[i],nodeX(j),nodeZ(j),height[j],.24)
  for(let i=0;i<count;i++){
    if(i%(cols*100)===0)console.log('Row',i/cols,edges,'edges',elapsed())
    if(!grid[i])continue
    const separateDeck=Math.abs(nodeX(i)-738.5)<42&&Math.abs(nodeZ(i)-94.5)<42||
      Math.abs(nodeX(i)+572)<6&&Math.abs(nodeZ(i)-119)<6||
      Math.abs(nodeX(i)+530)<16&&Math.abs(nodeZ(i)-184)<9
    for(let d=0;d<4;d++){
      const j=i+offsets[d]
      if(!grid[j]||!pass(i,j)||separateDeck&&!pass(j,i))continue
      grid[i]|=1<<d
      edges++
    }
  }
  // The regular grid follows the upper deck. Add short transverse crossings
  // beneath it, starting on the road and testing both directions at grade.
  const links:Link[]=[],extra=new Map<number,number[]>()
  const below=(u:number,v:number)=>cell(...overpass.q(u,v))
  const connect=(a:number,b:number)=>extra.set(a,[...extra.get(a)||[],b])
  const crossing=(i:number,j:number)=>{
    if(!grid[i]||!grid[j]||height[i]>=1.2||height[j]>=1.2||!pass(i,j)||!pass(j,i))return false
    links.push([i,j])
    connect(i,j)
    connect(j,i)
    return true
  }
  for(let u=-26;u<=26;u+=2)crossing(below(u,-5.5),below(u,5.5))
  assert.ok(links.length>0)
  // The upper path on the Arts College stair shares three rows with
  // an open ground-level passage. Do not route through the end piers.
  for(const z of [116,118,120])assert.ok(crossing(cell(-576,z),cell(-568,z)), 'Art gallery crossing '+z)
  // The roof above the passage belongs to the long lawn steps. Enter
  // on the paving outside either end, never through the north wing.
  for(let z=180;z<=188;z+=2)assert.ok(crossing(cell(-544,z),cell(-516,z)), 'Art passage '+z)
  // Find the continuous walkable surface from the Long Bridge. Eliminating
  // isolated scraps avoids snapping a doorway to the far side of a railing.
  const places=catalog(data)
  const seed=cell(...walkPoint(places.find(p=>p.id==='long')!))
  assert.ok(grid[seed])
  const seen=new Uint8Array(count),queue=new Uint32Array(count)
  let reached=0
  function visit(i:number){
    if(i>=0&&!seen[i]){
      assert.ok(grid[i])
      seen[i]=1
      queue[reached++]=i
    }
  }
  visit(seed)
  for(let k=0;k<reached;k++){
    const i=queue[k]
    let exits=0,road=false
    for(let d=0;d<8;d++){
      const j=neighbor(grid,i,d)
      if(j<0)continue
      if(weights[j]&&weights[j]<=5)road=true
      exits++
      visit(j)
    }
    for(const j of extra.get(i)||[])visit(j)
    let w=grid[i]>>4
    if(w===11&&road)w=8
    // A mild preference for paths with room to turn, especially beside walls.
    if(exits<7)w=Math.min(15,w+(exits<5?2:1))
    grid[i]=(grid[i]&15)|(w<<4)
  }
  for(let i=0;i<count;i++)if(!seen[i])grid[i]=0
  console.log('Connected',reached,'unreachable',cells-reached,'lower crossings',links.length,elapsed())
  const landing=([x,z]:Point)=>{
    const y=ground.at(x,z)
    assert.ok(y!==null)
    let best=Infinity
    for(let r=-6;r<=6;r++)for(let c=-6;c<=6;c++){
      const i=cell(x,z)+r*cols+c
      if(!grid[i])continue
      const [u,v]=node(i),dist=Math.hypot(x-u,z-v)
      if(dist>=best)continue
      if(clearLine(ground,x,z,y,u,v,height[i])&&clearLine(ground,u,v,height[i],x,z,y))best=dist
    }
    return best
  }
  const misses=places.filter(p=>!Number.isFinite(landing(walkPoint(p))))
  for(const p of misses)console.warn('Isolated',p.id,p.name,walkPoint(p))
  console.log('Reachable',places.length-misses.length,'of',places.length,elapsed())
  if(misses.length&&process.argv.includes('--write'))throw new Error('Cannot publish with unreachable landings')
  const bytes=deflateSync(grid,{level:9}).toString('base64')
  return {version:1,cols,rows,links:links.filter(([i])=>seen[i]),bytes}
}
