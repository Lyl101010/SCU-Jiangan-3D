import {Triangles} from '../core/geometry'
import {hillFrame,hillSlope,hillSpec,hillWalk,lawnEdge,rearDepth,startU,endU,streetKerb} from './hillPlan'

const {p}=hillFrame

export function hillLawn(){
  const [start,end]=hillSpec.slope
  const g=new Triangles()
  const n=62,m=42
  for(let i=0;i<=n;i++){
    const u=start+(end-start)*i/n
    const back=rearDepth(u),edge=-lawnEdge(u)-.015
    for(let j=0;j<=m;j++){
      const v=-(edge+(back-edge)*j/m)
      const y=hillSlope(u,v)
      const [x,,z]=p(u,y,v)
      g.vertex(x,y,z,x,z,0x84ab6c,1+Math.max(0,y)*(.074+.061*Math.cos(.32*u-.79*v)))
      if(!i||!j)continue
      const b=i*(m+1)+j,a=b-(m+1)
      g.indices.push(a-1,b-1,b,a-1,b,a)
    }
  }
  return g
}

/** Tile beds butt up against the pebble bands. Real holes in the pale
 * pavement expose the two turf beds, traced from the tree centres. */
export function hillPavers(){
  const floor=new Triangles(),beds=new Triangles()
  const grey=0xd3c0ac,brick=0xca6759,dark=0x615958,edge=0xa29482
  const ribbon=(g:Triangles,u:number,v:number,s:number,t:number,k:number,c:number,y=hillWalk)=>{
    const h=k||.001
    g.quad(p(u,y,v+h),p(s,y,t+h),p(s,y,t),p(u,y,v),c,1,[u,v+h,s,v])
  }
  const stations=[startU,startU+3.52,endU-3.41,endU,
    ...hillSpec.wells.flatMap(([u])=>[u-.874,u-.677,u+.677,u+.874])].sort((a,b)=>a-b)
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i],mid=(a+b)/2
    const d=Math.min(...hillSpec.wells.map(([u])=>Math.abs(u-mid)))
    const pit=d<.677,trim=d<.874
    const l=lawnEdge(a),r=lawnEdge(b)
    ribbon(floor,a,l,b,r,.077,edge)
    ribbon(floor,a,l+.077,b,r+.077,.287,dark)
    ribbon(floor,a,l+.364,b,r+.364,.254,brick)
    // The central surface narrows only at the junction with the bridge.
    const high=trim?-7.781:streetKerb-.558
    floor.quad(p(a,hillWalk,high),p(b,hillWalk,high),p(b,hillWalk,r+.618),p(a,hillWalk,l+.618),
      grey,1,[a,high,b,l+.618])
    if(trim){
      if(pit){
        ribbon(floor,a,high,b,high,.192,brick)
        ribbon(beds,a,high+.192,b,high+.192,streetKerb-.122-high-.192,0x7e9b4c,.084)
      }else ribbon(floor,a,high,b,high,streetKerb-.122-high,brick)
    }else ribbon(floor,a,streetKerb-.558,b,streetKerb-.558,.436,dark)
    ribbon(floor,a,streetKerb-.122,b,streetKerb-.122,.122,edge)
    floor.quad(p(a,-.017,l),p(b,-.017,r),p(b,hillWalk,r),p(a,hillWalk,l),edge)
    floor.quad(p(b,-.017,streetKerb),p(a,-.017,streetKerb),p(a,hillWalk,streetKerb),p(b,hillWalk,streetKerb),edge)
  }
  return {floor,beds}
}
