import type {Point} from '../core/types'
import {extent} from './atlas'
import type {MapPanel,Trail} from './map'

const red='#aa2338',green='#006956'
let serial=0

export function fitTrail(plan:MapPanel,points:Point[]){
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
  const l=Math.min(...xs),t=Math.min(...zs),r=Math.max(...xs),b=Math.max(...zs)
  const w=plan.canvas.clientWidth,h=plan.canvas.clientHeight
  if(!w||!h)return
  const full=Math.min(w/extent[0],h/extent[1])
  // Leave room for start and end pins, the scale and right-hand buttons.
  const k=Math.min(Math.max(60,w-130)/Math.max(48,r-l),Math.max(58,h-108)/Math.max(34,b-t))
  plan.zoom=Math.min(22,Math.max(.7,k/full))
  plan.center=[(l+r)/2+15/(plan.zoom*full),(t+b)/2-7/(plan.zoom*full)]
}

export class RouteTrail implements Trail {
  stamp=String(++serial)
  constructor(readonly points:Point[],readonly preview:boolean){}
  paint(c:CanvasRenderingContext2D,x:(a:number)=>number,y:(b:number)=>number,small:boolean){
    const path=this.points.map(([a,b])=>[x(a),y(b)])
    const [sx,sy]=path[0],[ex,ey]=path[path.length-1]
    c.save()
    c.lineCap='round'
    c.lineJoin='round'
    c.beginPath()
    c.moveTo(sx,sy)
    for(let i=1;i<path.length;i++)c.lineTo(path[i][0],path[i][1])
    c.lineWidth=small?5:8
    c.strokeStyle='#fffdf8'
    c.stroke()
    c.lineWidth=small?2.8:4.6
    c.strokeStyle=red
    c.stroke()
    if(!small){
      // Arrows measured in screen pixels stay legible across zoom levels.
      for(let i=1;i<path.length;i++){
        const [a,b]=path[i-1],u=path[i][0]-a,v=path[i][1]-b,len=Math.hypot(u,v)
        if(len<35)continue
        const count=Math.ceil(len/81)
        c.save()
        c.translate(a,b)
        c.rotate(Math.atan2(v,u))
        c.lineWidth=1.55;c.strokeStyle='white'
        c.beginPath()
        for(let j=0;j<count;j++){
          const mid=(.5+j)/count*len
          c.moveTo(mid-1.4,-2.1);c.lineTo(mid+1,0);c.lineTo(mid-1.4,2.1)
        }
        c.stroke()
        c.restore()
      }
    }
    const pin=(u:number,v:number,label:string,color:string,above:boolean)=>{
      c.save()
      c.translate(u,v)
      const h=small?0:above?-17:17
      c.shadowColor='#142b4040';c.shadowBlur=4;c.shadowOffsetY=1
      c.beginPath()
      if(!small){
        const gap=above?-7:7
        c.moveTo(0,0);c.lineTo(-4,gap);c.lineTo(4,gap);c.closePath()
      }
      c.moveTo(small?4.6:12,h)
      c.arc(0,h,small?4.6:12,0,Math.PI*2)
      c.lineWidth=small?1.8:3.5;c.strokeStyle='white';c.stroke()
      c.shadowColor='transparent'
      c.fillStyle=color;c.fill()
      if(!small){
        c.font='bold 13px system-ui,sans-serif';c.textBaseline='middle';c.textAlign='center'
        c.fillStyle='white';c.fillText(label,0,h-.5)
      }
      c.restore()
    }
    const close=Math.hypot(ex-sx,ey-sy)<37
    if(this.preview)pin(sx,sy,'起',green,!close||sy<ey)
    pin(ex,ey,'终',red,!close||ey<=sy)
    c.restore()
    // Keep labels readable. Test each line against the candidate box
    // rather than hiding everything in a large diagonal's bounding box.
    return ([l,t,r,b]:number[])=>{
      const inside=(a:number,d:number,pad:number)=>a>=l-pad&&a<=r+pad&&d>=t-pad&&d<=b+pad
      if(this.preview&&inside(sx,sy,30)||inside(ex,ey,30))return true
      l-=5;r+=5;t-=5;b+=5
      for(let i=1;i<path.length;i++){
        const [a,d]=path[i-1],[u,v]=path[i]
        if(Math.max(a,u)<l||Math.min(a,u)>r||Math.max(d,v)<t||Math.min(d,v)>b)continue
        const dx=u-a,dz=v-d
        if(!dx||!dz)return true
        if(Math.max(0,((dx>0?l:r)-a)/dx,((dz>0?t:b)-d)/dz)<=
          Math.min(1,((dx>0?r:l)-a)/dx,((dz>0?b:t)-d)/dz))return true
      }
      return false
    }
  }
}
