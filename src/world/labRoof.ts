import * as T from 'three'
import {frame} from '../model/api'
import {seeded} from '../core/geometry'
import type {Point,Polygon} from '../core/types'
import wings from '../../data/shuiming-wing-roofs.json'
import {painted} from './painted'

// The whole roof fits once, including both courts, in 192 x 96 m.
// Keep metre UVs intact for the normal map and for the moving pass.
export function roofLayout(plan:Polygon){
  const r=plan[0], origin=r[19]
  const yaw=Math.atan2(origin[1]-r[18][1],r[18][0]-origin[0])
  const {local}=frame(origin,yaw)
  const offset=local([0,0])
  const box=(left:number,top:number,w:number,d:number):Point[]=>[
    [left,top],[left+w,top],[left+w,top+d],[left,top+d]
  ]
  const rooms=[
    box(14.52,33,5.8,20.41),box(76.21,28.49,5.8,12.05),box(170.39,43.08,5.8,9.61),
    ...wings.rooms.map(({edge,x,z,w,d})=>{
      if(edge===19)return box(x,z,w,d)
      const [u,v]=r[edge],[a,b]=r[edge+1]
      const {q}=frame([u,v],Math.atan2(v-b,a-u))
      const start=x<0?Math.hypot(a-u,b-v)+x:x
      return box(start,z,w,d).map(([i,j])=>local(q(i,j)))
    })
  ]
  const edges=plan.map(ring=>ring.map(local))
  return {rooms,edges,offset,yaw}
}

// Small grey and brown patches vary over both wings, with narrower pale
// streaks crossing them. No lighting direction is painted into the map.
export function labWeather(ctx:CanvasRenderingContext2D,n:number){
  const rand=seeded(9454823),rows=n/2
  const im=ctx.createImageData(n,rows)
  const seed=Float32Array.from({length:128*128},()=>rand()-.5)
  const noise=(x:number,y:number)=>{
    const i=Math.floor(x),j=Math.floor(y)
    const dx=x-i,dy=y-j
    const a=((j&127)<<7), b=(((j+1)&127)<<7),p=i&127,q=(i+1)&127
    return ((1-dx)*seed[a+p]+dx*seed[a+q])*(1-dy)+
      ((1-dx)*seed[b+p]+dx*seed[b+q])*dy
  }
  let k=0
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
    const x=192*(i+.5)/n-4,z=192*(j+.5)/n-4
    const broad=noise(.094*x+20,.126*z+5)
    const wash=noise(.27*x-broad,.43*z+.08*x)
    const grain=noise(.77*x+.15*z,1.23*z+wash*.49)
    const fine=rand()-.5
    const stripe=z*.39+.31+broad*.044
    const row=Math.floor(stripe)
    const along=x*.161+seed[66+(row&63)]*.72
    const patch=seed[((row&127)<<7)+(Math.floor(along)&127)]
    const line=seed[34+(row&31)]
    const joint=Math.max(0,1-Math.abs(stripe-Math.round(stripe))*10)
    const end=Math.max(0,1-Math.abs(along-Math.round(along))*24)
    const wear=Math.max(0,.62*broad+wash+.67*grain+.41*fine-.23)
    const lum=213+29*broad+46*wash+50*grain+46*fine+54*wear+42*patch+11*line-27*joint-14*end
    im.data[k++]=lum+9*wash
    im.data[k++]=lum-3*wash
    im.data[k++]=lum-9*wash-19*wear
    im.data[k++]=255
  }
  ctx.putImageData(im,0,0)
}

export function labRoof(plan:Polygon){
  const {rooms,edges,offset,yaw}=roofLayout(plan)
  const texture=painted(512,(ctx,n)=>{
    labWeather(ctx,n)
    ctx.scale(n/192,n/192)
    ctx.translate(4,4)
    ctx.lineJoin='round'
    function trace(ring:Point[]){
      const [[x,z],...points]=ring
      ctx.moveTo(x,z)
      for(const [u,v] of points)ctx.lineTo(u,v)
      ctx.closePath()
    }
    function stroke(w:number,colour:string){
      ctx.lineWidth=w
      ctx.strokeStyle=colour
      ctx.stroke()
    }
    // A dark line runs along the inside of the roof edge. Surround
    // the rooms separately so the contacts stay in place at sunset.
    ctx.beginPath()
    edges.forEach(trace)
    stroke(3.4,'#3623131a')
    stroke(1.32,'#2b231a3d')
    stroke(.38,'#ecdcc5d7')
    ctx.beginPath()
    rooms.forEach(trace)
    stroke(3.4,'#36271c29')
    stroke(1.75,'#372d2630')
    stroke(.77,'#23222661')
  },256)
  texture.flipY=false
  texture.colorSpace=T.SRGBColorSpace
  texture.rotation=-yaw
  texture.repeat.set(1/192,1/96)
  texture.offset.set((offset[0]+4)/192,(offset[1]+4)/96)
  return texture
}
