import * as T from 'three'
import type { Building, Point, Ring } from '../core/types'
import { Triangles, signedArea, seeded } from '../core/geometry'
import { campusShader, type Materials } from '../world/materials'
import { Batch } from './batch'
import { frame } from './api'

/** One 4 × 4 atlas holds a set of hand-authored structural bays. The alpha
 * channel marks glazing for evening illumination instead of transparency. */
function facadeMap(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d')!
  const walls=['#e3ded0','#d67353','#a7b6ae','#dbd7c7','#d36846','#a5a39e','#ede6d3','#eff0eb',
               '#b06046','#d9d1c2','#eae6da','#a69a8e','#b1bab7','#818688','#b87552','#e4b557']
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  for(let slot=0;slot<16;slot++){
    c.save();c.translate(slot%4*256,Math.floor(slot/4)*256)
    rect(0,0,256,256,walls[slot])
    const brick=slot===1||slot===8||slot===4||slot===14
    if(brick){
      for(let i=0;i<25;i++){
        rect(0,i*10,256,1,'#edbba962')
        for(let x=(i%2)*13;x<256;x+=26)rect(x,i*10,1,10,'#ffddd232')
      }
    } else {
      for(let j=0;j<256;j+=64)rect(0,j,256,1.4,'#5e51471b')
    }
    const balcony=slot===4||slot===3||slot===13
    const w=[180,102,145,190,176,170,214,246,86,215,236,107,178,122,142,185][slot]
    const hh=[148,167,132,196,215,155,140,208,157,175,155,198,138,183,159,152][slot]
    const a=(256-w)/2,b=slot===7?20:slot===11?29:slot===4?13:37
    rect(a-6,b-6,w+12,hh+15,'#fff9edb9')
    rect(a-3,b-4,w+9,hh+9,'#413f3fc1')
    rect(a,b,w,hh,'#182d35')
    const count=w>192?4:w>141?3:2
    const pane=w/count
    for(let i=0;i<count;i++){
      const l=a+pane*i+3
      c.save()
      c.globalCompositeOperation='copy'
      // Draw only in the pane so the alpha channel can store a glazing mask.
      c.beginPath();c.rect(l,b+4,pane-6,hh-8);c.clip()
      const grad=c.createLinearGradient(0,b,0,b+hh)
      grad.addColorStop(0,'rgba(70,91,105,0.42)');grad.addColorStop(.4,'rgba(90,122,137,.42)')
      grad.addColorStop(.54,'rgba(64,93,106,.42)');grad.addColorStop(1,'rgba(41,61,72,.42)')
      c.fillStyle=grad;c.fillRect(l,b+4,pane-6,hh-8)
      c.restore()
      rect(l,b+hh*.29,pane-6,3,'#253942')
      rect(l,b+3,2,hh-7,'#cee1ded6')
    }
    if(slot===2){
      rect(188,173,53,32,'#524e4966')
      rect(185,168,51,30,'#dddcd2')
      c.fillStyle='#777670';c.beginPath();c.arc(201,183,12,0,Math.PI*2);c.fill()
      for(let i=0;i<6;i++)rect(215,172+i*4,16,1,'#86877e')
    }
    if(balcony){
      rect(6,155,244,8,'#dedcd1')
      for(let u=9;u<256;u+=14)rect(u,161,2.7,56,'#d5d8d3')
      rect(0,217,256,22,'#dedbcc')
      rect(0,232,256,8,'#726a5e')
      rect(0,0,11,256,'#f2e8d5')
      rect(246,0,10,256,'#e1dcca')
    }
    if(slot===9||slot===10||slot===6){
      rect(0,222,256,18,'#f3ece0')
      rect(0,240,256,8,'#aaa597')
    }
    rect(0,0,256,6,'#3b373459')
    if(slot===5||slot===9||slot===11) {
      rect(0,0,11,256,'#f4eee2')
      rect(11,0,6,256,'#635c5370')
    }
    c.restore()
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
function wallMat(m:Materials){
  const wall=new T.MeshLambertMaterial({vertexColors:true,map:facadeMap(),side:T.DoubleSide})
  wall.onBeforeCompile=s=>{
    campusShader(s,m.env)
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      vec2 localBay = vMapUv;
      float tag=floor(localBay.x/128.);
      localBay.x-=tag*128.;
      vec2 cell=vec2(mod(tag,4.),3.-floor(tag/4.));
      vec2 samplePoint = .25*(cell+fract(localBay)*.984+.008);
      vec4 unit=textureGrad(map,samplePoint,.246*dFdx(vMapUv),.246*dFdy(vMapUv));
      float panes=1.-smoothstep(.44,.87,unit.a);
      vec2 loc=floor(localBay+vec2(.01,0.));
      float key=fract(sin(dot(loc,vec2(7.532,24.211))+tag)*314.47);
      diffuseColor.rgb*=unit.rgb*mix(1.,.54+.88*key,panes);
    `)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=panes*(1.-night)*vec3(.025,.048,.059)*(.6+key);
      outgoingLight+=panes*night*mix(vec3(.015,.03,.038),vec3(1.,.615,.295)*(.6+key*.8),step(.578,key));
      #include <opaque_fragment>`)
  }
  return wall
}
export function sides(b:Building,cb:(a:Point,d:Point,length:number,yaw:number,outer:boolean)=>void){
  b.plan.forEach((r,k)=>{
    const reverse=(signedArea(r)>0)!==(k>0)
    for(let j=0;j<r.length;j++){
      const a=r[j],d=r[(j+1)%r.length]
      const dx=d[0]-a[0],dz=d[1]-a[1]
      const angle=Math.atan2(-dz,dx)+(reverse?Math.PI:0)
      cb(reverse?d:a,reverse?a:d,Math.hypot(dx,dz),angle,k===0)
    }
  })
}
export function broadFace(b:Building,prefer?:number){
  let distance=0,best:{center:Point;yaw:number;w:number}={center:b.center,yaw:0,w:1}
  sides(b,(a,d,w,yaw,outer)=>{
    if(!outer)return
    const score=prefer===undefined?w:w*(.56+.44*Math.cos(yaw-prefer))
    if(score>distance){distance=score;best={center:[(a[0]+d[0])/2,(a[1]+d[1])/2],yaw,w}}
  })
  return best
}
function palette(b:Building):[number,number,number,number] {
  if(b.id==='e-west-services')return [7,10,0x597f9d,4.4]
  if(b.id==='e-west-a'||b.id==='e-west-b')return [7,10,b.id==='e-west-a'?0x8b9ea9:0x959da1,4.4]
  switch(b.kind) {
    case 'east': return [4,13,0xaca99e,3.75]
    case 'dorm': return [3,14,0xbdaca1,3.65]
    case 'west': return [2,3,0x939d99,3.75]
    case 'wing': return [0,1,0x9e9990,3.6]
    case 'shuiming': return [6,15,0xb7b2a9,3.7]
    case 'college': return [9,10,0xb3aca2,3.95]
    case 'canteen': return [10,12,0xbdb6ae,4.1]
    case 'arts': return [11,13,0x5f6267,3.25]
    case 'art': return [3,9,0xa6a398,4.7]
    case 'qizhi': return [13,5,0xa3a097,3.4]
    case 'design': return [12,8,0xafaba4,3.65]
    case 'tennis': return [7,11,0x95a9b4,4.7]
    case 'clinic': return [0,6,0xbdb8ad,3.4]
    case 'shop': return [7,10,0x9e8c7d,4.4]
    default:return [b.floors>=5?5:12,b.floors>=5?9:0,0x9f9d98,4.1]
  }
}

/** Keep the full outer footprint and its inner rings through both detail levels. */
export function campusBlocks(blocks:Building[],m:Materials) {
  const root=new T.Group(),walls=new Triangles(),roofs=new Triangles(),trim=new Batch(m)
  const rand=seeded(1144)
  for(const b of blocks){
    const [upper,lower,roof,bay]=palette(b)
    const h=b.height,f=b.floors,rgb=new T.Color().setScalar(.87+rand()*.2).getHex()
    const offset=1+Math.floor(rand()*34)
    const baseFloors=b.kind==='wing'?4:b.kind==='east'?2:Math.min(2,Math.floor(f*.39))
    const dorm=['west','east','dorm'].includes(b.kind)
    const crown=b.kind==='arts'?0x696967:dorm?0xe5e4d9:0xd3cec3
    roofs.face(b.plan,h,roof)
    roofs.sides(b.plan,h-.19,h+.09,crown,.84)
    sides(b,(a,d,w,yaw,outer)=>{
      if(w<.1)return
      const p=frame(a,yaw).p
      const l=(min:number,max:number,slot:number)=>{
        if(max<=min)return
        const u=128*slot+offset+.001
        const count=Math.max(1,Math.round(w/bay))
        const y1=h*min/f,y2=h*max/f
        walls.quad(p(0,y1,0),p(w,y1,0),p(w,y2,0),p(0,y2,0),rgb,min?.96:.63,
          [u,min+.0001,u+count-.002,max-.0001])
      }
      if((w<4.1&&!['wing','arena'].includes(b.kind))||(w<14&&dorm&&outer&&b.kind!=='dorm')){
        roofs.quad(p(0,0,0),p(w,0,0),p(w,h,0),p(0,h,0),b.kind==='east'?0xd27b59:0xd5d2bf,.69)
      } else {
        l(0,baseFloors,lower)
        l(baseFloors,f,upper)
      }
      if(w>2.1){
        trim.box(p(w/2,h+.095,-.08),[w+.08,.47,.43],crown,yaw,'plaster')
        if(w>8&&outer){
          trim.box(p(w/2,.26,0),[w,.52,.155],0x777875,yaw,'plaster')
          if(!dorm)trim.box(p(w/2,h-.48,.28),[w+.36,.31,1.07],crown,yaw,'plaster')
        }
      }
    })
    const front=broadFace(b)
    const {p}=frame(front.center,front.yaw)
    const w=front.w
    if(w>20&&f>1){
      const n=w>60?2:1
      for(let i=0;i<n;i++){
        const u=n===1?0:(i-.5)*w*.64
        trim.box(p(u,h+.86,-4.4),[Math.min(9,w*.28),1.73,4.8],0xc7c4b6,front.yaw,'plaster')
        trim.box(p(u,h+1.86,-4.4),[Math.min(9,w*.28)+.45,.33,5.05],0x8d8e88,front.yaw,'metal')
        for(let j=0;j<3;j++)
          trim.box(p(u+4.75,h+.35,-2.6-j*1.55),[1.9,.74,1.14],0xceccc5,front.yaw,'metal')
      }
    }
    if(w>10&&b.kind!=='wing'&&b.kind!=='qizhi') {
      const width=Math.min(w*.57,dorm?5.5:9.8)
      trim.box(p(0,1.55,.12),[width,3.14,.4],0x304858,front.yaw,'darkGlass')
      trim.box(p(0,3.29,1.24),[width+.8,.36,3.06],crown,front.yaw,'plaster')
      for(const d of [-1,1])trim.box(p(width*.465*d,1.6,2.34),[.36,3.18,.36],0xcfcbbf,front.yaw,'plaster')
    }
  }
  for(const [g,mat] of [[walls,wallMat(m)],[roofs,m.use('roof')]] as const) {
    const mesh=new T.Mesh(g.bake(),mat)
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
  }
  const ledges=trim.build('建筑轮廓、屋顶与门廊')
  ledges.userData.stationary=true
  ledges.traverse(o=>o.layers.set(1))
  root.add(ledges)
  return root
}

/** Per-tile near field. Deep reveals, balconies, stairs, grilles and parapets. */
export function facadeDetail(blocks:Building[],m:Materials){
  const b=new Batch(m)
  for(const block of blocks){
    const {height:h,floors:n,kind}=block
    const [, , ,bay]=palette(block)
    const dorm=kind==='east'||kind==='west'||kind==='dorm'
    sides(block,(a,d,w,yaw,outer)=>{
      if(w<7||!outer)return
      const {p}=frame(a,yaw)
      const count=Math.max(1,Math.round(w/bay)),span=w/count,fh=h/n
      if(!dorm&&kind!=='wing'&&w>=16) {
        const step=kind==='college'?1:2
        for(let j=0;j<=count;j+=step){
          b.box(p(j*span,h*.52,.19),[kind==='arts'?.62:.28,h*.93,.42],kind==='arts'?0x827b74:0xddd8cd,yaw,'plaster')
        }
      }
      for(let k=0;k<n;k++){
        if(dorm&&w>14){
          const z=kind==='west'?.45:.91
          b.box(p(w/2,k*fh+.16,z*.5),[w,.22,z],0xd7d7cf,yaw,'plaster')
          if(k>0){
            b.box(p(w/2,k*fh+1.1,z-.04),[w,.095,.09],0xb6b6b0,yaw,'metal')
            b.box(p(w/2,k*fh+.50,z-.06),[w,.5,.14],0xb8c7c8,yaw,'plaster')
          }
        } else {
          b.box(p(w/2,(k+.165)*fh,.11),[w,.165,.36],kind==='wing'&&k<4?0xb35640:0xd9d9d1,yaw,'plaster')
        }
      }
      if(dorm&&w>15)for(let i=0;i<=count;i++) {
        const v=kind==='east'
        b.box(p(i*span,h*.493,v?.41:.18),[v?.3:.115,h*.98,v?.89:.4],i%2===0&&v?0xe4d2b3:0xe8e8df,yaw,'plaster')
      }
    })
    const face=broadFace(block)
    const {p}=frame(face.center,face.yaw)
    if(face.w>10&&kind!=='wing'&&kind!=='qizhi'){
      const width=Math.min(face.w*.57,dorm?5.5:9.8)
      for(let i=0;i<5;i++)b.box(p((i-2)*width*.22,1.59,.36),[.094,3.17,.18],0x94928f,face.yaw,'metal')
      for(let j=0;j<3;j++)b.box(p(0,.135+j*.095,1.3-j*.33),[width+.36,.125,2.74-.66*j],0xaca89e,face.yaw,'stone')
      if(block.name&&block.certainty==='crosscheck')b.sign(block.name,p(0,3.31,2.796),Math.min(width,block.name.length*.41),.31,face.yaw,0x6c3627)
    }
  }
  return b.build('阳台、门窗和檐口')
}
