import type {BufferGeometry} from 'three'

/** Match the vertical edges of the long tile piers to the short strips
 * above and below each opening. An unsplit edge and several short edges
 * can round to different subpixels after the perspective divide.
 *
 * Each source triangle has at most one vertical edge. Fan that edge from
 * its opposite vertex. The neighbouring corners already have the correct
 * position, UV and wall normal. No new vertex arrays or draw calls. */
export function joinEastTiles(g:BufferGeometry){
  const {position:p,normal:n,color,uv}=g.attributes
  const rows=new Map<string,Map<number,number>>()
  const key=(i:number)=>[p.getX(i),p.getZ(i),uv.getX(i),Math.round(n.getX(i)*10),
    Math.round(n.getZ(i)*10),+(color.getX(i)>1.5*color.getY(i))].join('/')
  for(let i=0;i<p.count;i++){
    // Only the upright gallery tiles use absolute height in V.
    if(p.getY(i)!==uv.getY(i)||Math.abs(n.getY(i))>.001)continue
    const k=key(i)
    let row=rows.get(k)
    if(!row)rows.set(k,row=new Map())
    row.set(p.getY(i),i)
  }
  const idx=g.index!,out:number[]=[]
  for(let i=0;i<idx.count;i+=3){
    const tri=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)]
    let split=false
    for(let j=0;j<3;j++){
      const a=tri[j],b=tri[(j+1)%3],tip=tri[(j+2)%3]
      const y=p.getY(a),h=p.getY(b)
      if(y===h||p.getX(a)!==p.getX(b)||p.getZ(a)!==p.getZ(b)||
          y!==uv.getY(a)||h!==uv.getY(b)||uv.getX(a)!==uv.getX(b))continue
      const row=rows.get(key(a))
      if(!row||row.size<3)break
      const cuts:number[]=[]
      for(const [t,v] of row)if(t>Math.min(y,h)&&t<Math.max(y,h))cuts.push(v)
      if(!cuts.length)break
      cuts.sort((l,r)=>(p.getY(l)-p.getY(r))*(h-y))
      let start=a
      for(const v of cuts){
        out.push(start,v,tip)
        start=v
      }
      out.push(start,b,tip)
      split=true
      break
    }
    if(!split)out.push(...tri)
  }
  if(idx.count!==out.length)g.setIndex(out)
}
