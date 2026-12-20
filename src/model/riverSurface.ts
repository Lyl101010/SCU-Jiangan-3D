import type {Campus,Vec} from '../core/types'
import {Triangles} from '../core/geometry'
import {firstPost,riverSite} from './riverPlan'

const grass=[0x84ab6c,0x88ae63,0x8ab455,0x8ab249,0x83a642,
  0x839037,0x798336,0x757139,0x746438,0x4f4731]
const path=[0xbaac9d,0x8b7869,0x63584a,0xe1d1af,0xae9d78]
const pathEdge=[0xb19f91,0x786358,0x493e32,0xd7c69f,0x786341]
const distance=(a:Vec,b:Vec)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])

/** Reuse continuous grass normals along each bend. Split the hard faces
 * of the coping at their common edge. In both buffers, the first and
 * third corners always form the same diagonal as the walking surface. */
export function riverMeshes(data:Campus){
  const lawn=new Triangles(),stone=new Triangles()
  for(const {rows,north,walk} of riverSite(data).banks){
    // Both banks run downstream. They face in opposite directions, even
    // at a taper where the first triangle has zero projected area.
    const strip=(g:Triangles,u:number,v:number,w:number,r:number)=>{
      if(north)g.indices.push(u,w,v,u,r,w)
      else g.indices.push(u,v,w,u,w,r)
    }
    const start=lawn.positions.length/3
    // One U per interval with zero at the first post. Encode path, cap,
    // exposed wall, perforated block and damp toe in separate V bands.
    const origin=rows.indexOf(walk.lane[0])
    const u=(i:number)=>(walk.marks[i-origin]-firstPost)/walk.pitch
    for(const [i,b] of rows.entries()){
      let width=0
      for(let j=0;j<grass.length;j++){
        const v=b.points[j]
        if(j>0)width+=distance(b.points[j-1],v)
        const light=j===0?1:.984+.066*Math.cos(.29*b.t+.771*width)+.044*Math.sin(.489*b.t-width*.437)
        lawn.vertex(...v,v[0],v[2],grass[j],light)
        if(!i||!j)continue
        const a=rows[i-1]
        if(a.paved&&b.paved&&j>4){
          const h=j-5,size=stone.positions.length/3
          stone.vertex(...a.points[j-1],u(i-1),2*h,path[h])
          stone.vertex(...b.points[j-1],u(i),2*h,path[h])
          stone.vertex(...v,u(i),2*h+1,pathEdge[h])
          stone.vertex(...a.points[j],u(i-1),2*h+1,pathEdge[h])
          strip(stone,size,size+1,size+2,size+3)
        }else{
          const c=start+i*grass.length+j
          strip(lawn,c-grass.length-1,c-1,c,c-grass.length)
        }
      }
    }
  }
  return {lawn,stone}
}
