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
    for(let i=1;i<a.length;i++)this.indices.push(a[i-1],b[i-1],b[i],a[i-1],b[i],a[i])
  }
  shaft(curve:(t:number)=>Vec,r:number,top:number,n:number,end:number){
    let prev:number[]=[]
    for(let k=0;k<=n;k++){
      const row:number[]=[],t=k/n
      const [x,h,z]=curve(t),w=r+(top-r)*t
      for(let j=0;j<5;j++){
        const a=j*Math.PI*.4
        row.push(this.add([x+Math.sin(a)*w,h+Math.cos(a)*w,z],j*.2,t*end,.68+.6*t,0xffffda))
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
  const n=17+variant*2,arc=1.126+.13*variant
  for(let j=0;j<n;j++){
    const mid=arc*((2*j+1)/n-1),width=arc/n
    const len=.583+.134*(rand()-.5),droop=.379+.188*rand(),roll=.136*(rand()-.5)
    const light=.78+rand()*.421,edge=1.-Math.abs(mid/arc)
    let prev:number[]=[]
    for(const [t,w,fall] of [[.013,1,0],[.461,1,0],[.677,.882,.057],[.859,.406,.376],[1,.043,1]]){
      const row:number[]=[]
      const r=t<.5?.59*t:len*(t-.23*fall)
      for(const side of [-1,0,1]){
        const a=mid+width*side*w+roll*fall
        const crease=side===0?.024*Math.sin(t*2.9):0
        const x=r*Math.sin(a),z=neck+r*Math.cos(a)
        const y=base+t*(.227-.134*a*a)-fall*droop+crease
        const hue=fall>.97&&rand()<.54?0xffdc86:0xfffffb
        row.push(g.add([x,y,z],(side+1)*.5,neck+t*(1-neck),light*(side===0?1.14:.848)*(.89+.19*edge),hue))
      }
      if(prev.length)g.join(prev,row)
      prev=row
    }
  }
  return g.bake()
}

export function featherLeaf(){
  const g=new Blade(),rand=seeded(750)
  const axis=(t:number):Vec=>[.023*Math.sin(t*4),t*(1.27-1.351*t),.969*t]
  g.shaft(axis,.014,.0026,12,1)
  for(let i=0;i<27;i++)for(const sign of [-1,1]){
    const t=.11+i*.0316+rand()*.007
    const [x,y,z]=axis(t)
    const size=.071+.077*Math.sin(Math.PI*t)+.026*rand()-.098*t**7
    const light=.766+.397*rand()
    const curl=.056+.136*rand()
    let last:number[]=[]
    for(const [k,w] of [[0,.0093],[.51,.0113],[1,.0006]]){
      const row:number[]=[]
      for(const s of [-w,w]){
        const f=k*size
        const along=f*(.44+.73*t)
        const h=y+(along+s)*(1.27-2.702*t)+f*(.46-k*(.606+curl))
        const p:Vec=[x+sign*f,h,z+along+s]
        row.push(g.add(p,s>0?1:0,t+.09*k,light*(.78+.235*k+(s>0?.153:0))))
      }
      if(last.length)g.join(last,sign>0?row.slice().reverse():row)
      last=sign>0?row.slice().reverse():row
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
