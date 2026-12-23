import type { Matrix4 } from 'three'

// Pixel centres in these shifted coordinates are integers from 1 to size.
// Zero means "too close to a centre to decide". The two unbounded gaps
// before and after the viewport also cover off-screen triangles.
function gap(v:number,size:number,guard:number){
  if(v<1-guard)return 1
  if(v>size+guard)return size+1
  const lower=Math.floor(v-guard)
  return lower===Math.floor(v+guard)?lower+1:0
}

// A second pass for triangles whose *rectangle* touches just a few
// centres. Pack two positions into one word at 1/32 of a pixel. Zero
// means keep. Three units cover the projection guard plus rounding.
function pack(u:number,v:number,guard:number){
  if(!(guard<=.077))return 0
  const x=Math.round(32*u),y=Math.round(32*v)
  if(!(x>0&&x<=65535&&y>0&&y<=65535))return 0
  return x|(y<<16)
}

function misses(a:number,b:number,c:number){
  if(!a||!b||!c)return false
  const ax=a&65535,ay=a>>>16,bx=b&65535,by=b>>>16,cx=c&65535,cy=c>>>16
  const left=(Math.min(ax,bx,cx)+28)>>5,right=(Math.max(ax,bx,cx)+3)>>5
  const low=(Math.min(ay,by,cy)+28)>>5,high=(Math.max(ay,by,cy)+3)>>5
  if((right-left+1)*(high-low+1)>20)return false

  // If a sample was covered before rounding, the same barycentric
  // combination of packed vertices stays inside a 3-unit square around
  // that sample. The support of this square on (dy,-dx) is 3*(|dx|+|dy|).
  // Reject a sample only when it lies strictly on opposite sides of two
  // oriented edges, beyond that margin. Either winding is allowed.
  const dx=bx-ax,dy=by-ay,ex=cx-bx,ey=cy-by,fx=ax-cx,fy=ay-cy
  const de=3*(Math.abs(dx)+Math.abs(dy))
  const ee=3*(Math.abs(ex)+Math.abs(ey))
  const fe=3*(Math.abs(fx)+Math.abs(fy))
  for(let j=low;j<=high;j++){
    const y=j*32
    for(let i=left;i<=right;i++){
      const x=i*32
      const d=dx*(y-ay)-dy*(x-ax),e=ex*(y-by)-ey*(x-bx),f=fx*(y-cy)-fy*(x-cx)
      if(d>=-de&&e>=-ee&&f>=-fe||d<=de&&e<=ee&&f<=fe)return false
    }
  }
  return true
}

/** Only for the single-sample software motion target. For a triangle in
 * front of the eye, projected coordinates are bounded by its vertices.
 * Skip it if all three land strictly in the same gap on either axis.
 * For tiny rectangles, also check centres against the three edges.
 * Never applied to a shadow, reflection, or geometry displaced by GLSL. */
export class SampleCoverage {
  constructor(private readonly edges=true){}
  private packed=new Uint32Array(0)
  private codes=new Uint32Array(0)
  private stamps=new Uint32Array(0)
  private pass=0
  private m!:number[]
  private width=0
  private height=0
  private error=0

  prepare(vp:Matrix4,width:number,height:number,projectionY:number){
    this.m=vp.elements
    this.width=width
    this.height=height
    this.error=.0015*height*projectionY
    return this
  }

  private project(i:number,p:Float32Array){
    if(this.stamps[i]===this.pass)return this.codes[i]
    this.stamps[i]=this.pass
    const m=this.m,k=i*3,x=p[k],y=p[k+1],z=p[k+2]
    const w=m[3]*x+m[7]*y+m[11]*z+m[15]
    if(!(w>=2)){
      if(this.edges)this.packed[i]=0
      return this.codes[i]=0
    }
    // Allow for raster subpixel rounding and Float32 transforms of
    // campus coordinates. Preserve any face touching a sample's margin.
    const inv=1/w,guard=.04+this.error*inv
    const u=(1+(m[0]*x+m[4]*y+m[8]*z+m[12])*inv)*(.5*this.width)+.5
    const v=(1+(m[1]*x+m[5]*y+m[9]*z+m[13])*inv)*(.5*this.height)+.5
    if(this.edges)this.packed[i]=pack(u,v,guard)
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

  compact(indices:Uint16Array|Uint32Array,length:number,p:Float32Array){
    if(!length||this.width>=65535||this.height>=65535)return length
    if(p.length>3*this.codes.length){
      const count=2**Math.ceil(Math.log2(p.length/3))
      this.codes=new Uint32Array(count)
      this.stamps=new Uint32Array(count)
    }
    if(this.edges&&this.packed.length<this.codes.length)this.packed=new Uint32Array(this.codes.length)
    if(++this.pass>0xffffffff){this.stamps.fill(0);this.pass=1}
    let out=0
    for(let i=0;i<length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      const u=this.project(a,p),v=this.project(b,p),w=this.project(c,p)
      const d=(u^v)|(u^w)
      if(((u&65535)&&!(d&65535))||((u>>>16)&&!(d>>>16)))continue
      if(this.edges&&misses(this.packed[a],this.packed[b],this.packed[c]))continue
      if(out!==i){indices[out]=a;indices[out+1]=b;indices[out+2]=c}
      out+=3
    }
    return out
  }
}
