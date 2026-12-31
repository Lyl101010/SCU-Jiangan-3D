import type { Vec } from '../core/types'
import type { Model } from './api'
import type { Car } from './islandParking'

const black=0x14191e, rubber=0x292b2f, alloy=0xbcc2c5
const tint=0x385467, red=0xbe3037, glass=0x507084
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const ease=(t:number)=>Math.min(1,Math.max(0,t))

/** Two original, unbranded silhouettes. The horizontal sections use the
 * estimated external dimensions, not the dimensions of a particular car.
 * Both levels use the same wheelbase, contact points and glass perimeter. */
export function parkedCar(m:Pick<Model,'quad'>,car:Car,detail:boolean){
  const {w,l,height:h,body:p,paint,tyre,axle,hatch}=car
  // All surfaces use the existing opaque metal batch. Glazing must not
  // pick up the illuminated interiors of the academic blocks at night.
  const face=(a:Vec,b:Vec,c:Vec,d:Vec,colour:number,side=1,low=1,high=low,join=false)=>{
    const light:[number,number,number,number]=[low,high,high,low]
    m.quad(a,side>0?b:d,c,side>0?d:b,colour,'metal',[0,0,0,0,0,0,0,0],
      side>0?light:[low,low,high,high],join||a===d||a===b||b===c||c===d)
  }

  // Chassis between the wheel wells. Narrow the nose and tail over the
  // last few centimetres and run a shallow shoulder along the doors.
  const rear=-(hatch?.899:.768)*l,front=(hatch?.557:.528)*l
  const belt=(z:number)=>h*(.607-.033*z/l)-.18*ease((z-front)/(l-front))**1.7-.054*ease((rear-z)/(rear+l))**2
  const width=(z:number)=>w-.175*ease((Math.abs(z)-l+.342)/.342)**2
  const flank=(s:number,y:number,z:number,inset=0)=>p(s*(width(z)-inset),y,z)
  const rim=(s:number,z:number)=>flank(s,belt(z),z,.027)
  const arch=tyre+.048
  for(const side of [-1,1]){
    const section=(z:number,y:number,lip:boolean)=>{
      const high=belt(z)
      return [flank(side,y,z,lip?.002:.039),flank(side,high-.104,z),rim(side,z)]
    }
    let last:Vec[]|undefined
    const visit=(z:number,y=.164,lip=false)=>{
      const next=section(z,y,lip)
      if(last){
        face(last[0],last[1],next[1],next[0],paint,side,.61,1,true)
        face(last[1],last[2],next[2],next[1],paint,side,1,1.07,true)
      }
      last=next
    }
    visit(-l)
    if(detail){visit(-l+.105);visit(-l+.245)}
    for(const z of [-axle,axle]){
      const n=detail?12:4
      visit(z-arch-.025)
      let prev:Vec[]|undefined
      for(let i=0;i<=n;i++){
        const a=i*Math.PI/n, v=z-arch*Math.cos(a),y=tyre+arch*Math.sin(a)
        visit(v,y,true)
        const edge=last![0],back=flank(side,y,v,.26)
        if(prev)face(prev[0],edge,back,prev[1],black,side,.82,.82)
        prev=[edge,back]
      }
      visit(z+arch+.025)
    }
    if(detail){visit(l-.245);visit(l-.105)}
    visit(l)
    const a=-axle+arch,b=axle-arch
    const sill=(y:number,z:number,offset:number)=>flank(side,y,z,offset)
    face(sill(.14,a,.046),sill(.217,a,.025),sill(.217,b,.025),sill(.14,b,.046),black,side)
    if(detail){
      // Thin joint and pull at each door. Interpolate on the folded
      // side panel so the joint neither floats nor sinks into a door.
      const door=(y:number,z:number,extra=0)=>{
        const k=ease((y-.164)/(belt(z)-.268))
        return flank(side,y,z,.039*(1-k)-.0025-extra)
      }
      for(const z of [-axle+arch+.043,-.088,axle-arch-.027]){
        const y=belt(z)-.105
        face(door(.209,z),door(y,z),door(y,z+.009),door(.209,z+.009),0x45494d,side)
      }
      for(const z of [-axle+arch+.157,.037]){
        const y=belt(z)-.157
        face(door(y,z,.014),door(y+.032,z,.014),door(y+.032,z+.163,.014),door(y,z+.163,.014),alloy,side,.4,1.12)
      }
    }
  }
  face(p(-w+.198,.158,-l),p(w-.198,.158,-l),p(w-.198,.158,l),p(-w+.198,.158,l),black)

  // Crown the bonnet and boot. Each windscreen starts on a matching bow.
  const span=detail?[-1,-.938,-.866,-.53,0,.53,.866,.938,1]:[-1,-.86,0,.86,1]
  const deck=(u:number,z:number)=>p(u*(width(z)-.027),belt(z)+.053*(1-u*u),z)
  for(const s of [-1,1]){
    const at=s<0?rear:front
    const stops=detail?[at,mix(at,s*l,.48),s*l]:[at,s*l]
    let last=span.map(u=>deck(u,at))
    for(const v of stops.slice(1)){
      const row=span.map(u=>deck(u,v))
      for(let i=1;i<span.length;i++)face(last[i-1],row[i-1],row[i],last[i],paint,s,.99,1,true)
      last=row
    }
  }


  // Four door windows, slanting A and C posts and a narrow centre mullion.
  const back=-(hatch?.689:.445)*l,brow=(hatch?.21:.165)*l
  const roofY=(z:number)=>h-.069-.047*((z-(brow+back)/2)/((brow-back)/2))**2
  const topWidth=(z:number)=>w*(.805-.028*((z-(brow+back)/2)/((brow-back)/2))**2)
  const roof=(u:number,z:number)=>p(u*topWidth(z),roofY(z)+.069*(1-u*u),z)
  const pillar=(s:number,upper:boolean)=>upper?(s>0?brow:back):(s>0?front:rear)
  const rail=(s:number,t:number)=>mix(pillar(s,false),pillar(s,true),t)
  const glassSide=(side:number,z:number,t:number,extra=0)=>{
    const z0=Math.max(back,Math.min(brow,z))
    const x=mix(width(z)-.027,topWidth(z0),t)+extra+.021*t*(1-t)
    return p(side*x,mix(belt(z),roofY(z0),t),z)
  }
  for(const side of [-1,1]){
    const rows=detail?[0,.052,.094,.87,.916,1]:[0,.89,1]
    const row=(t:number)=>{
      const lo=rail(-1,t),hi=rail(1,t),middle=-.072-.073*t
      const u=detail?[lo,lo+.093,lo+.139,mix(lo,middle,.46),middle-.068,middle+.063,
        mix(middle,hi,.59),hi-.123,hi-.076,hi]:[lo,lo+.094,middle-.076,middle+.067,hi-.093,hi]
      return u.map(z=>glassSide(side,z,t))
    }
    let prev=row(0)
    for(let j=1;j<rows.length;j++){
      const line=row(rows[j]),end=line.length-1
      for(let i=1;i<=end;i++){
        const frame=i===1||i===end||j===rows.length-1
        const trim=i===(detail?5:3)||detail&&(i===2||i===end-1||j===2||j===4)
        const c=frame?paint:trim?black:detail&&j===1?alloy:tint
        face(prev[i-1],line[i-1],line[i],prev[i],c,side,c===tint?.57:.96,c===tint?1.54:1)
      }
      prev=line
    }
  }
  for(const s of [-1,1]){
    const a=rail(s,0),b=rail(s,1)
    const screen=(u:number,t:number)=>{
      const from=deck(u,a),to=roof(u,b)
      // Meet the outside posts exactly, even along the more vertical hatch.
      const edge=glassSide(u<0?-1:1,rail(s,t),t)
      if(Math.abs(u)===1)return edge
      return from.map((x,i)=>mix(x,to[i],t)) as Vec
    }
    const steps=detail?[0,.062,.47,.936,1]:[0,1]
    let prev=span.map(u=>screen(u,0))
    for(const t of steps.slice(1)){
      const next=span.map(u=>screen(u,t))
      for(let i=1;i<span.length;i++){
        const cap=i===1||i===span.length-1
        const border=detail&&(i===2||i===span.length-2||t===1||t===.062)
        face(prev[i-1],next[i-1],next[i],prev[i],cap?paint:border?black:glass,s,
          cap||border?1:.51+.69*(t-.45),cap||border?1:.51+.69*t)
      }
      prev=next
    }
  }
  const rails=detail?6:2
  let row=span.map(u=>roof(u,back))
  for(let k=1;k<=rails;k++){
    const top=span.map(u=>roof(u,mix(back,brow,k/rails)))
    for(let i=1;i<span.length;i++)face(row[i-1],top[i-1],top[i],row[i],paint,1,1,1,true)
    row=top
  }


  // Bumpers, lamps, intake and a blank registration recess. The lights
  // are off. No plate, badge or registration number is reproduced.
  for(const s of [-1,1]){
    const z=s*l
    const bumper=(u:number,t:number)=>{
      const base=belt(z)-.104
      if(t===1)return deck(u,z)
      if(t===0)return p(u*(width(z)-.039),.164,z)
      return p(u*width(z),base,z)
    }
    const slices=detail?[0,.74,1]:[0,1]
    for(let i=1;i<span.length;i++)for(let j=1;j<slices.length;j++){
      const a=span[i-1],b=span[i],low=slices[j-1],top=slices[j]
      face(bumper(a,low),bumper(a,top),bumper(b,top),bumper(b,low),paint,-s,low?.92:.56,top===1?1.04:.92)
    }
    const shape=(x1:number,x2:number,y1:number,y2:number,c:number,out=.008,pull=0)=>{
      const at=(x:number,y:number)=>p(x,y,s*(l+out))
      face(at(x1+pull,y1),at(x2-pull,y1),at(x2,y2),at(x1,y2),c,s)
    }
    const spanX=width(z)-.048
    const hi=belt(z)-.015
    if(s>0){
      shape(-.424,.424,.217,.367,black,.009,.073)
      shape(-.333,.333,.428,hi-.042,0x293039,.009,.047)
      if(detail)for(const y of [.248,.293,.337])shape(-.346,.346,y,y+.012,0x555761,.013)
    }else{
      shape(-spanX,spanX,.165,.246,black,.006,.050)
      if(detail)shape(-.38,.38,hi-.192,hi-.167,alloy)
    }
    shape(-.215,.215,.391,.509,0x293341,.019)
    if(detail)shape(-.187,.187,.406,.494,0x294e6e,.023)
    for(const f of [-1,1]){
      const c=s>0?0xcbdcec:red,low=hi-(s>0?.119:.146)
      shape(f*.339,f*spanX,low,hi-.023,c,.014)
      if(detail)shape(f*.373,f*(spanX-.022),low+.024,low+.043,s>0?0xe2edef:0xf19269,.019)
      const wing=(d:number,t:number)=>{
        const z=s*(l-d)
        return flank(f,mix(low+.039*d,belt(z)-.043,t),z,-.007)
      }
      // Continue the lenses around both corners.
      const a=p(f*spanX,low,s*(l+.014)),b=p(f*spanX,hi-.023,s*(l+.014))
      face(a,b,wing(.096,1),wing(.096,0),c,-s*f)
      face(wing(.096,0),wing(.096,1),wing(.385,.74),wing(.385,.43),c,-s*f)
    }
  }


  for(const {point,side} of car.wheels){
    const n=detail?24:8
    const ring=(depth:number,r:number)=>Array.from({length:n},(_,i)=>{
      const a=i*2*Math.PI/n
      return point(depth,tyre+r*Math.cos(a),r*Math.sin(a))
    })
    const band=(prev:Vec[],next:Vec[],tint:number,smooth=false)=>{
      for(let i=0;i<n;i++){
        const j=(i+1)%n
        face(prev[i],prev[j],next[j],next[i],tint,side,1,1,smooth)
      }
    }
    const fill=(edge:Vec[],depth:number,c:number,sign=side)=>{
      const hub=point(depth,tyre,0)
      for(let i=0;i<n;i++)face(edge[i],edge[(i+1)%n],hub,hub,c,sign)
    }
    const tread=ring(.071,tyre)
    const inner=ring(-.093,tyre)
    band(inner,tread,rubber)
    fill(inner,-.093,black,-side)
    const radius=tyre*.67
    const lip=ring(.102,radius)
    if(!detail){
      band(tread,lip,rubber)
      fill(lip,.102,alloy)
      continue
    }
    const bulge=ring(.106,tyre*.89)
    band(tread,bulge,rubber,true)
    band(bulge,lip,rubber,true)
    const rim=ring(.109,radius-.019)
    band(lip,rim,alloy)
    const well=ring(.061,radius-.035)
    band(rim,well,0x50545a)
    fill(well,.061,0x3f4345)
    const axleNut=ring(.114,.064)
    fill(axleNut,.114,alloy)
    const spokes=hatch?6:5
    for(let i=0;i<spokes;i++){
      const theta=2*Math.PI*(i+.07)/spokes
      const hub=(r:number,t:number,d:number)=>point(d,tyre+r*Math.cos(theta+t),r*Math.sin(theta+t))
      face(hub(.054,-.33,.112),hub(radius-.016,-.191,.104),
        hub(radius-.016,.066,.104),hub(.054,.33,.112),alloy,side,.79,1.07)
    }
  }

  if(!detail)return
  // Folded mirror stalks and compact, painted caps.
  for(const side of [-1,1]){
    const y=belt(front-.22)+.088,z=front-.178
    const at=(u:number,v:number,d:number)=>p(side*(w+u),y+v,z+d)
    face(at(-.098,-.071,-.043),at(.071,-.043,-.042),at(.071,-.008,-.042),at(-.098,-.026,-.043),black,-side)
    const outline=[[-.016,-.055],[.132,-.052],[.181,-.017],[.165,.046],[.098,.065],[-.018,.05]]
    const frame=outline.map(([u,v])=>at(u,v,-.052))
    const cover=outline.map(([u,v])=>at(.029+.62*u,.81*v,.079))
    const glint=at(.06,.017,-.061),cap=at(.074,.016,.105)
    for(let i=0;i<outline.length;i++){
      const j=(i+1)%outline.length
      face(frame[i],frame[j],glint,glint,glass,-side)
      face(frame[i],frame[j],cover[j],cover[i],i<2?black:paint,side)
      face(cover[i],cover[j],cap,cap,paint,side)
    }
  }
}
