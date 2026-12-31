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
  // Keep the top of the wing continuous with the bottom window rail
  // and the outer edges of the bonnet and boot. The wheel wells have
  // extra sections, but they use the very same piecewise linear edge.
  const back=-(hatch?.689:.445)*l,brow=(hatch?.21:.165)*l
  const rail=(s:number,t:number)=>s>0?mix(front,brow,t):mix(rear,back,t)
  const windowCuts=(t:number)=>{
    const lo=rail(-1,t),hi=rail(1,t),middle=-.072-.073*t
    return detail?[lo,lo+.093,lo+.139,mix(lo,middle,.46),middle-.068,middle+.063,
      mix(middle,hi,.59),hi-.123,hi-.076,hi]:[lo,lo+.094,middle-.076,middle+.067,hi-.093,hi]
  }
  const ends=(s:number)=>[s<0?rear:front,...[.45,.307,.183,.095,0]
    .filter(d=>d<(s<0?l+rear:l-front)-.016).map(d=>s*(l-d))]
  const cuts=[...ends(-1).slice(1).reverse(),...windowCuts(0),...ends(1).slice(1)]
  const edge=(s:number,z:number)=>flank(s,belt(z),z,.027)
  const rim=(s:number,z:number):Vec=>{
    const i=cuts.findIndex(v=>v>=z)
    if(i<=0||z===cuts[i])return edge(s,z)
    const a=cuts[i-1],b=cuts[i],t=(z-a)/(b-a),end=edge(s,b)
    return edge(s,a).map((x,k)=>mix(x,end[k],t)) as Vec
  }
  const arch=tyre+.048,base=w-.270
  const sections=[{z:-l,y:.164}]
  const floor=(z:number)=>sections.push({z,y:.164})
  for(const z of [-axle,axle]){
    const n=detail?12:5
    floor(z-arch-.025)
    for(let i=0;i<=n;i++){
      const a=i*Math.PI/n
      sections.push({z:z-arch*Math.cos(a),y:tyre+arch*Math.sin(a)})
    }
    floor(z+arch+.025)
  }
  floor(l)
  for(const z of cuts.slice(1,-1)){
    const i=sections.findIndex(item=>item.z>=z)
    const a=sections[i-1],b=sections[i]
    if(z-a.z>1e-6&&b.z-z>1e-6)
      sections.splice(i,0,{z,y:mix(a.y,b.y,(z-a.z)/(b.z-a.z))})
  }
  for(const side of [-1,1]){
    let last:Vec[]|undefined
    for(const {z,y} of sections){
      const high=belt(z),low=p(side*base,.164,z)
      const next=[flank(side,y,z,.039-.037*ease((y-.164)/(tyre-.164))),
        flank(side,high-.104,z),rim(side,z),y===.164?low:p(side*base,y,z),low]
      if(last){
        face(last[0],last[1],next[1],next[0],paint,side,.61,1,true)
        face(last[1],last[2],next[2],next[1],paint,side,1,1.07,true)
        face(last[0],next[0],next[3],last[3],black,side,.82)
        if(last[3]!==last[4]||next[3]!==next[4])
          face(last[4],last[3],next[3],next[4],black,side,.66)
      }
      last=next
    }
    const a=-axle+arch+.025,b=axle-arch-.025
    const sill=(y:number,z:number,offset:number)=>flank(side,y,z,offset)
    face(sill(.131,a,.042),sill(.207,a,.029),sill(.207,b,.029),sill(.131,b,.042),black,side)
    const door=(y:number,z:number,extra=0)=>{
      const k=ease((y-.164)/(belt(z)-.268))
      return flank(side,y,z,.039*(1-k)-.005-extra)
    }
    for(const z of [a+.035,-.088,b-.021]){
      const y=belt(z)-.104,colour=paint===0x2e5464?black:0x56595a
      face(door(.204,z),door(y,z),door(y,z+.012),door(.204,z+.012),colour,side)
      if(detail)face(door(y,z),flank(side,y+.102,z,.021),
        flank(side,y+.102,z+.012,.021),door(y,z+.012),colour,side)
    }
    for(const z of [a+.127,.037]){
      const y=belt(z)-.157
      face(door(y,z,.014),door(y+.032,z,.014),door(y+.032,z+.163,.014),door(y,z+.163,.014),alloy,side,.4,1.12)
    }
  }
  face(p(-base,.164,-l),p(base,.164,-l),p(base,.164,l),p(-base,.164,l),black)

  // Crown the bonnet and boot. Each windscreen starts on a matching bow.
  const span=detail?[-1,-.938,-.866,-.53,0,.53,.866,.938,1]:[-1,-.86,0,.86,1]
  const deck=(u:number,z:number)=>p(u*(width(z)-.027),belt(z)+.053*(1-u*u),z)
  for(const s of [-1,1]){
    const at=s<0?rear:front
    const stops=ends(s)
    let last=span.map(u=>deck(u,at))
    for(const v of stops.slice(1)){
      const row=span.map(u=>deck(u,v))
      for(let i=1;i<span.length;i++)face(last[i-1],row[i-1],row[i],last[i],paint,s,.99,1,true)
      last=row
    }
  }

  // Four door windows, slanting A and C posts and a narrow centre mullion.
  const roofY=(z:number)=>h-.069-.047*((z-(brow+back)/2)/((brow-back)/2))**2
  const topWidth=(z:number)=>w*(.805-.028*((z-(brow+back)/2)/((brow-back)/2))**2)
  const roof=(u:number,z:number)=>p(u*topWidth(z),roofY(z)+.069*(1-u*u),z)
  const glassSide=(side:number,z:number,t:number)=>{
    const z0=Math.max(back,Math.min(brow,z))
    const x=mix(width(z)-.027,topWidth(z0),t)+.021*t*(1-t)
    return p(side*x,mix(belt(z),roofY(z0),t),z)
  }
  const steps=detail?[0,.051,.088,.515,.867,.919,1]:[0,.08,.911,1]
  for(const side of [-1,1]){
    const row=(t:number)=>windowCuts(t).map(z=>glassSide(side,z,t))
    let prev=row(0)
    for(let j=1;j<steps.length;j++){
      const line=row(steps[j]),end=line.length-1
      for(let i=1;i<=end;i++){
        const frame=i===1||i===end||j===steps.length-1
        const trim=i===(detail?5:3)||detail&&(i===2||i===end-1||j===2||j===5)
        const c=frame?paint:trim?black:j===1?alloy:tint
        const tone=(t:number)=>c===tint?.54+1.3*t:c===alloy?.88:1
        face(prev[i-1],line[i-1],line[i],prev[i],c,side,tone(steps[j-1]),tone(steps[j]),c===tint)
      }
      prev=line
    }
  }
  for(const s of [-1,1]){
    const a=rail(s,0),b=rail(s,1)
    const screen=(u:number,t:number)=>{
      if(Math.abs(u)===1)return glassSide(u,rail(s,t),t)
      const from=deck(u,a),to=roof(u,b)
      return from.map((x,i)=>mix(x,to[i],t)) as Vec
    }
    let prev=span.map(u=>screen(u,0))
    for(let j=1;j<steps.length;j++){
      const next=span.map(u=>screen(u,steps[j]))
      for(let i=1;i<span.length;i++){
        const cap=i===1||i===span.length-1
        const border=j===1||j===steps.length-1||detail&&(i===2||i===span.length-2)
        const tone=(t:number)=>cap||border?1:.333+.94*t
        face(prev[i-1],next[i-1],next[i],prev[i],cap?paint:border?black:glass,-s,
          tone(steps[j-1]),tone(steps[j]),!cap&&!border)
      }
      prev=next
    }
  }
  let row=span.map(u=>roof(u,back))
  for(const z of windowCuts(1).slice(1)){
    const top=span.map(u=>roof(u,z))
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
    const slices=[0,.74,1]
    for(let i=1;i<span.length;i++)for(let j=1;j<slices.length;j++){
      const a=span[i-1],b=span[i],low=slices[j-1],top=slices[j]
      face(bumper(a,low),bumper(a,top),bumper(b,top),bumper(b,low),paint,-s,low?.92:.56,top===1?1.04:.92)
    }
    const shape=(x1:number,x2:number,y1:number,y2:number,c:number,out=.008,pull=0)=>{
      const at=(x:number,y:number)=>p(x,y,s*(l+out))
      face(at(x1+pull,y1),at(x2-pull,y1),at(x2,y2),at(x1,y2),c,s)
    }
    const hi=belt(z)-.015
    const spanX=width(z)+.012
    if(s>0){
      shape(-.463,.463,.211,.360,black,.009,.069)
      shape(-.333,.333,.434,hi-.045,0x293039,.009,.047)
      if(detail)for(const y of [.241,.287,.330,hi-.084])shape(-.308,.308,y,y+.012,0x555761,.013)
      shape(-.354,.354,hi-.045,hi-.031,alloy,.015,.021)
    }else{
      shape(-spanX+.056,spanX-.056,.164,.258,black,.006,.064)
      shape(-.38,.38,hi-.180,hi-.160,alloy)
      if(detail)shape(-.411,.411,.333,.344,0x595f64,.007,.02)
    }
    shape(-.217,.217,.391,.509,0x1d272f,.019)
    shape(-.195,.195,.403,.497,0x315374,.023)
    for(const f of [-1,1]){
      const c=s>0?0xcbdcec:red,low=hi-(s>0?.119:.146)
      const lens=(x:number,y:number,out=.014)=>p(f*x,y,s*(l+out))
      const a=lens(spanX,low),b=lens(spanX,hi-.023)
      face(lens(.371,low+.022),a,b,lens(.321,hi-.015),c,s*f,.77,1.13)
      if(detail){
        const line=s>0?0xf2f6f7:0xf49a78
        face(lens(.383,low+.044,.019),lens(spanX-.029,low+.029,.019),
          lens(spanX-.023,low+.049,.019),lens(.377,low+.062,.019),line,s*f)
        if(s<0)shape(f*.388,f*(spanX-.043),.264,.294,red,.012)
      }
      // Follow the fender sections around the corner. A single long
      // chord would slice right through the bulge of the wing.
      const wing=(d:number,t:number)=>{
        const z=s*(l-d),k=ease(d/.37)
        return flank(f,mix(low+.037*k,Math.max(low+.06,belt(z)-.038-.102*k*k),t),z,-.012)
      }
      let u=a,v=b
      for(const d of [0,.095,.183,.307,.37]){
        const h=wing(d,1),j=wing(d,0)
        face(u,v,h,j,c,-s*f,.83,1.1)
        u=j;v=h
      }
    }
  }

  for(const {point,side} of car.wheels){
    const n=detail?24:12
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
    if(detail)fill(inner,-.093,black,-side)
    const radius=tyre*.67
    const lip=ring(.102,radius)
    if(detail){
      const bulge=ring(.106,tyre*.89)
      band(tread,bulge,rubber,true)
      band(bulge,lip,rubber,true)
    }else band(tread,lip,rubber)
    const rim=ring(.109,radius-.019)
    band(lip,rim,alloy)
    const well=ring(.061,radius-.035)
    if(detail){
      band(rim,well,0x50545a)
      fill(well,.061,0x3f4345)
    }else fill(rim,.097,0x343c44)
    const axleNut=ring(.114,.064)
    fill(axleNut,.114,alloy)
    const spokes=hatch?6:5
    for(let i=0;i<spokes;i++){
      const theta=2*Math.PI*(i+.07)/spokes
      const hub=(r:number,t:number,d:number)=>point(d,tyre+r*Math.cos(theta+t),r*Math.sin(theta+t))
      face(hub(.054,-.33,.117),hub(radius-.016,-.191,.114),
        hub(radius-.016,.066,.114),hub(.054,.33,.117),alloy,side,.79,1.07)
    }
  }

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
