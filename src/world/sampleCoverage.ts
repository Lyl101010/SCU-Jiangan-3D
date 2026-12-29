import type { BufferGeometry, Frustum, Matrix4, Sphere } from 'three'

// Pixel centres in these shifted coordinates are integers from 1 to size.
// Zero means "too close to a centre to decide". The two unbounded gaps
// before and after the viewport also cover off-screen triangles.
function gap(v:number,size:number,guard:number){
  if(v<1-guard)return 1
  if(v>size+guard)return size+1
  const lower=Math.floor(v-guard)
  return lower===Math.floor(v+guard)?lower+1:0
}

/** Only for the single-sample software motion target. For a triangle in
 * front of the eye, projected coordinates are bounded by its vertices.
 * Skip it if all three land strictly in the same gap on either axis.
 * Never applied to a shadow, reflection, or geometry displaced by GLSL. */
export class SampleCoverage {
  private codes=new Uint32Array(0)
  private stamps=new Uint32Array(0)
  private pass=0
  private m!:number[]
  private width=0
  private height=0
  private error=0
  private focal=0

  prepare(vp:Matrix4,width:number,height:number,projectionY:number){
    this.m=vp.elements
    this.width=width
    this.height=height
    this.focal=.5*height*projectionY
    this.error=.0015*height*projectionY
    return this
  }

  /** Cost hint only. At the front of the sphere, would a feature
   * parallel to the image plane span at least one pixel? This never
   * rejects geometry. The per-triangle gap test is still required. */
  spansPixel({center,radius}:Sphere,metres:number){
    const m=this.m,{x,y,z}=center
    const near=m[3]*x+m[7]*y+m[11]*z+m[15]-radius
    return near<=this.focal*metres
  }

  private project(i:number,p:Float32Array){
    if(this.stamps[i]===this.pass)return this.codes[i]
    this.stamps[i]=this.pass
    const m=this.m,k=i*3,x=p[k],y=p[k+1],z=p[k+2]
    const w=m[3]*x+m[7]*y+m[11]*z+m[15]
    if(!(w>=2))return this.codes[i]=0
    // Allow for raster subpixel rounding and Float32 transforms of
    // campus coordinates. Preserve any face touching a sample's margin.
    const inv=1/w,guard=.04+this.error*inv
    const u=(1+(m[0]*x+m[4]*y+m[8]*z+m[12])*inv)*(.5*this.width)+.5
    const v=(1+(m[1]*x+m[5]*y+m[9]*z+m[13])*inv)*(.5*this.height)+.5
    return this.codes[i]=gap(u,this.width,guard)|(gap(v,this.height,guard)<<16)
  }

  /** The affine image of the shared unit cube. For a projected centre
   * c = X/W, every corner offset is (dX-c*dW)/(W+dW). Bound the
   * numerator by the sum over the three oriented half axes, and divide
   * by the smallest possible W. No allocation or eight-corner loop. */
  emptyBox(p:Float32Array,i:number){
    const m=this.m,x=p[i+12],y=p[i+13],z=p[i+14]
    const w=m[3]*x+m[7]*y+m[11]*z+m[15]
    const a=m[3]*p[i]+m[7]*p[i+1]+m[11]*p[i+2]
    const b=m[3]*p[i+4]+m[7]*p[i+5]+m[11]*p[i+6]
    const c=m[3]*p[i+8]+m[7]*p[i+9]+m[11]*p[i+10]
    const near=w-.5*(Math.abs(a)+Math.abs(b)+Math.abs(c))
    if(!(near>=2))return false
    const guard=.04+this.error/near
    for(let j=0;j<2;j++){
      const size=j===0?this.width:this.height
      const centre=(m[j]*x+m[4+j]*y+m[8+j]*z+m[12+j])/w
      const dx=m[j]-centre*m[3],dy=m[4+j]-centre*m[7],dz=m[8+j]-centre*m[11]
      const extent=.25*size/near*(
        Math.abs(dx*p[i]+dy*p[i+1]+dz*p[i+2])+
        Math.abs(dx*p[i+4]+dy*p[i+5]+dz*p[i+6])+
        Math.abs(dx*p[i+8]+dy*p[i+9]+dz*p[i+10]))
      if(gap((1+centre)*(.5*size)+.5,size,guard+extent))return true
    }
    return false
  }

  // A long diagonal apron may straddle the eye plane in one corner.
  // Projection then has no finite bound. In world space, three vertices
  // outside one plane still rule out the whole triangle. Keep a 10 cm
  // margin, as for FrustumRuns. No change to the shared index buffer.
  touchesPatch(frustum:Frustum,g:BufferGeometry){
    const indices=g.index!.array as Uint16Array|Uint32Array
    const p=g.attributes.position.array as Float32Array
    if(!this.touches(indices,p))return false
    triangles: for(let i=0;i<indices.length;i+=3){
      const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2]
      for(const plane of frustum.planes){
        const {x,y,z}=plane.normal,d=-plane.constant-.1
        if(x*p[a]+y*p[a+1]+z*p[a+2]<d&&x*p[b]+y*p[b+1]+z*p[b+2]<d&&
           x*p[c]+y*p[c+1]+z*p[c+2]<d)continue triangles
      }
      return true
    }
    return false
  }

  // For a small, single-material surface it is enough to know whether
  // to issue a draw. In that case keep the original buffer untouched.
  touches(indices:Uint16Array|Uint32Array,p:Float32Array){
    return this.compact(indices,indices.length,p,true)>0
  }

  compact(indices:Uint16Array|Uint32Array,length:number,p:Float32Array,firstOnly=false){
    if(!length||this.width>=65535||this.height>=65535)return length
    if(p.length>3*this.codes.length){
      const count=2**Math.ceil(Math.log2(p.length/3))
      this.codes=new Uint32Array(count)
      this.stamps=new Uint32Array(count)
    }
    if(++this.pass>0xffffffff){this.stamps.fill(0);this.pass=1}
    let out=0
    for(let i=0;i<length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      const u=this.project(a,p),v=this.project(b,p),w=this.project(c,p)
      const d=(u^v)|(u^w)
      if(((u&65535)&&!(d&65535))||((u>>>16)&&!(d>>>16)))continue
      if(firstOnly)return 3
      if(out!==i){indices[out]=a;indices[out+1]=b;indices[out+2]=c}
      out+=3
    }
    return out
  }
}
