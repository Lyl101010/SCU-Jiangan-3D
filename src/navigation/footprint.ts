import type {Point,Polygon} from '../core/types'
import {nearSegment} from '../core/geometry'

type Edge={prev:Point,next:Point}
type Group={hole:boolean,edges:Edge[]}
const step=8

/** Polygon test for long paths, water, courtyards and the campus boundary.
 * A horizontal ray can only meet edges in its Z band. Expand both ends of
 * each band by the same radial clearance as Ground, including horizontal
 * segments. Edge order is unchanged at the strip and hole boundaries. */
export class Footprint {
  private bands:Group[][]=[]
  private start=Infinity
  constructor(plan:Polygon,private pad=0){
    for(const ring of plan)for(const p of ring)this.start=Math.min(this.start,p[1]-pad)
    for(const [index,ring] of plan.entries()){
      const groups:Group[]=[]
      for(let i=0,j=ring.length-1;i<ring.length;j=i++){
        const prev=ring[j],next=ring[i]
        const first=this.row(Math.min(prev[1],next[1])-pad)
        const last=this.row(Math.max(prev[1],next[1])+pad)
        const edge={prev,next}
        for(let k=first;k<=last;k++){
          if(!groups[k]){
            groups[k]={hole:index>0,edges:[]}
            const band=this.bands[k]??=[]
            band.push(groups[k])
          }
          groups[k].edges.push(edge)
        }
      }
    }
  }
  private row(z:number){return Math.floor((z-this.start)/step)}
  hit(x:number,z:number){
    const groups=this.bands[this.row(z)]
    if(!groups)return false
    let inside=false
    for(let r=0;r<groups.length;r++){
      const {edges,hole}=groups[r]
      let cross=false
      for(let i=0;i<edges.length;i++){
        const {prev:a,next:b}=edges[i]
        if(this.pad&&nearSegment(x,z,a,b,this.pad))return true
        if((b[1]>z)!==(a[1]>z)&&x<(a[0]-b[0])*(z-b[1])/(a[1]-b[1])+b[0])cross=!cross
      }
      // The exterior comes first. Being in *any* hole excludes a point
      // unless it falls within the clearance of a wall.
      if(cross)inside=!hole
    }
    return inside
  }
}
