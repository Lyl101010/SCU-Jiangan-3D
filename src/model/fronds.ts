import * as T from 'three'
import type {Vec} from '../core/types'
import {Triangles,seeded} from '../core/geometry'

/** Local +Z is the radius of the crown. A fan and its stem have a
 * combined reach of about one unit. UV.y measures flex along the rib. */
class Blade extends Triangles{
  add(p:Vec,u:number,v:number,shade:number,tint=0xffffff){
    const i=this.positions.length/3
    this.vertex(...p,u,v,tint,shade)
    return i
  }
  join(a:number[],b:number[]){
    if(a.length===1){
      for(let i=1;i<b.length;i++)this.indices.push(a[0],b[i-1],b[i])
      return
    }
    if(b.length===1){
      for(let i=1;i<a.length;i++)this.indices.push(a[i-1],b[0],a[i])
      return
    }
    if(a.length===3&&b.length===2){
      this.indices.push(a[0],b[0],a[1],a[1],b[0],b[1],a[1],b[1],a[2])
      return
    }
    for(let i=1;i<a.length;i++)this.indices.push(a[i-1],b[i-1],b[i],a[i-1],b[i],a[i])
  }
  shaft(curve:(t:number)=>Vec,r:number,top:number,n:number,end:number){
    let prev:number[]=[]
    for(let k=0;k<=n;k++){
      const row:number[]=[],t=k/n
      const [x,h,z]=curve(t),w=r+(top-r)*t
      for(let j=0;j<4;j++){
        const a=(j+.5)*Math.PI*.5
        row.push(this.add([x+Math.sin(a)*w,h+Math.cos(a)*w,z],j*.25,t*end,.68+.6*t,0xffffda))
      }
      row.push(row[0])
      if(k)this.join(prev,row)
      prev=row
    }
  }
}

// Split ends bend down under their own weight. Adjacent ribs meet up
// to the first nick, then each end has its own length and curl.
export function fanLeaf(variant:number){
  const g=new Blade(),rand=seeded(9155+variant*629)
  const neck=.408+.049*rand(),base=.066+.05*rand()
  g.shaft(t=>[0,(1.6*t-.6*t*t)*base,neck*t],.018,.008,3,neck)
  const n=16+variant*2,arc=1.131+.151*variant
  for(let j=0;j<n;j++){
    const mid=arc*((2*j+1)/n-1),width=arc/n
    const len=.599+.159*(rand()-.5),droop=.336+.316*rand(),roll=.236*(rand()-.5)
    const light=.626+rand()*.612,edge=1.-Math.abs(mid/arc)
    let prev=[g.add([0,base,neck],.5,neck,light*.75)]
    for(const [t,w,fall] of [[.417,1,0],[.641,.792,.056],[.853,.441,.342],[1,.03,1]]){
      const row:number[]=[]
      const r=t<.5?.59*t:len*(t-.23*fall)
      for(const side of t===1?[0]:t>.8?[-1,1]:[-1,0,1]){
        const a=mid+width*side*w+roll*fall
        const crease=side===0?.017*Math.sin(t*2.9):0
        const x=r*Math.sin(a),z=neck+r*Math.cos(a)
        const y=base+t*(.264-.116*a*a)-fall*droop+crease
        const hue=fall>.97&&rand()<.54?0xffdc86:0xfffffb
        row.push(g.add([x,y,z],(side+1)*.5,neck+t*(1-neck),light*(side===0?1.14:.848)*(.89+.19*edge),hue))
      }
      if(prev.length)g.join(prev,row)
      prev=row
    }
  }
  return g.bake()
}

// Broader leaflets retain the silhouette in a shaded group of low
// plants. Keep the finer profile for the tall palms and isolated pots.
export function featherLeaf(broad=false){
  const g=new Blade(),rand=seeded(750)
  const axis=(t:number):Vec=>[.023*Math.sin(t*4),t*(1.27-1.351*t),.969*t]
  g.shaft(axis,.014,.0026,broad?6:8,1)
  const count=broad?17:23
  for(let i=0;i<count;i++)for(const sign of [-1,1]){
    const t=.113+i*(broad?.051:.0372)+rand()*.007
    const [x,y,z]=axis(t)
    const size=.092+.086*Math.sin(Math.PI*t)+.026*rand()-.126*t**7
    const light=.766+.397*rand()
    const curl=.056+.136*rand()
    let last:number[]=[]
    for(const [k,w] of [[0,broad?.022:.0122],[.51,broad?.026:.0136],[1,0]]){
      const row:number[]=[]
      for(const s of w?[-w,w]:[0]){
        const f=k*size
        const along=f*(.44+.73*t)
        const h=y+(along+s)*(1.27-2.702*t)+f*(.46-k*(.606+curl))
        const p:Vec=[x+sign*f,h,z+along+s]
        row.push(g.add(p,s>0?1:0,t+.09*k,light*(.78+.235*k+(s>0?.153:0))))
      }
      if(sign>0)row.reverse()
      if(last.length)g.join(last,row)
      last=row
    }
  }
  return g.bake()
}

export type Spray={mat:T.Matrix4;color:number}
export function spray(origin:Vec,azimuth:number,pitch:number,twist:number,radius:number,width:number,color:number):Spray{
  const mat=new T.Matrix4().makeRotationFromEuler(new T.Euler(-pitch,azimuth,twist,'YXZ'))
  mat.scale(new T.Vector3(radius*width,radius,radius))
  mat.setPosition(...origin)
  return {mat,color}
}

/** The moving view keeps separate drooping tips and the open spaces
 * between the pinnae. One shared mesh for each of the two silhouettes. */
export function distantFrond(feather:boolean){
  const g=new Blade()
  if(feather){
    let prev:number[]=[]
    for(let j=0;j<=8;j++){
      const t=j/8,z=t*.98,h=t*(1.23-1.29*t)
      const size=.094+.045*Math.sin(t*3.1)-.11*t**4
      const row=[-1,1].map(s=>g.add([s*size,h,z],.5+s*.5,t,.782+.362*t))
      if(j)g.join(prev,row)
      if(j&&j<8)for(let i=0;i<2;i++){
        const sign=i*2-1
        const tip=g.add([sign*size*1.77,h-.08,z+.043],i,t,.943)
        g.indices.push(prev[i],i?row[i]:tip,i?tip:row[i])
      }
      prev=row
    }
  }else{
    const l=g.add([-.017,0,0],0,0,.525),r=g.add([.017,0,0],1,0,.648)
    const a=g.add([-.037,.12,.445],0,.43,.721),b=g.add([.037,.12,.445],1,.43,.791)
    g.join([l,r],[a,b])
    const core=g.add([0,.116,.415],.5,.4,.731)
    for(let i=0;i<9;i++){
      const mid=(i-4)*.276
      const fold=(k:number)=>{
        const x=mid+k*.142
        return g.add([.379*Math.sin(x),.21-.09*x*x,.424+.367*Math.cos(x)],k*.5+.5,.7,k<0?.718:1.23)
      }
      const left=fold(-1),right=fold(1)
      const t=g.add([.502*Math.sin(mid),-.08-.165*Math.cos(3*i)-.124*mid*mid,
        .412+.483*Math.cos(mid)],.5,1,1.11)
      g.indices.push(core,left,right,left,t,right)
    }
  }
  return g.bake()
}
