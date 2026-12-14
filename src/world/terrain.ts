import * as T from 'three'
import type { Campus, Polygon, Layer, Point } from '../core/types'
import { Triangles, seeded } from '../core/geometry'
import { Batch } from '../model/batch'
import { frame } from '../model/api'
import type { Materials } from './materials'
import { hill } from './planting'

const roadStyle:Partial<Record<Layer,[number,number,'paving'|'grass'|'road'|'stone'|'plaster'|'asphalt',number]>>={
  road:[.045,0x686e75,'road',-4],path:[.074,0xccb59e,'paving',-5],curb:[.079,0xd5cebd,'paving',-3],
  paving:[.092,0xe7ddd0,'stone',-7],plaza:[.056,0xb5a99b,'paving',-2],wood:[.014,0x658e5a,'grass',-1],
  grass:[.011,0x8eb164,'grass',-1],sport:[.086,0xb86753,'plaster',-3],
  bridge:[.125,0xb7b7b4,'stone',-2]
}
function addMesh(group:T.Group,g:Triangles,m:T.Material,name:string,ground=false) {
  if(!g.indices.length)return
  const mesh=new T.Mesh(g.bake(),m)
  mesh.name=name
  mesh.receiveShadow=true
  if(ground)mesh.layers.set(1)
  group.add(mesh)
}
export function terrain(data:Campus,earth:Polygon[],m:Materials){
  const group=new T.Group(),features=new T.Group(),land=new Triangles(),bank=new Triangles()
  group.name='草地、道路与岸线'
  for(const g of earth) {
    land.face(g,0,0x84ab6c)
    bank.sides(g,-1.5,0,0x8b805e,.63)
  }
  addMesh(group,land,m.floor('grass'),'草坪',true)
  addMesh(group,bank,m.use('stone'),'湖岸')
  const mats=new Map<string,Triangles>()
  const areas=data.areas.slice().sort((a,b)=>Number(a.layer==='grass')-Number(b.layer==='grass'))
  for(const a of areas){
    const style=roadStyle[a.layer]
    if(!style||a.id==='long'||a.id==='e-south-bridge')continue
    const [y,c]=style
    if(!mats.has(a.layer))mats.set(a.layer,new Triangles())
    const g=mats.get(a.layer)!
    const tints:Record<string,number>={
      w599562720:0xd3c7b6,w599562722:0x4a8a73,w599640324:0x648d83,w599640325:0xb65b47,
      w599640330:0x64968b,w604464166:0xa75e4c,knowledge:0xad8c77}
    const tint=tints[a.id]??(a.layer==='sport'?0x648d83:c)
    g.face(a.plan,y,tint)
    if(a.layer==='bridge')g.sides(a.plan,-.42,y,0x9a9a98)
  }
  for(const [k,g] of mats) {
    const [, ,name,offset]=roadStyle[k as Layer]!
    addMesh(group,g,m.floor(name,offset),k,true)
  }
  const mound=new T.PlaneGeometry(192,112,32,20)
  mound.rotateX(-Math.PI/2);mound.translate(-733,0,-180)
  const pos=mound.attributes.position as T.BufferAttribute
  const colors=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    pos.setY(i,hill(x,z)-.04)
    mound.attributes.uv.setXY(i,x,z)
    colors.push(.226,.347,.09)
  }
  mound.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  mound.computeVertexNormals()
  const hump=new T.Mesh(mound,m.floor('grass'))
  hump.name='不高山 · 简化地形'
  hump.layers.set(1)
  group.add(hump)
  const paint=new Triangles()
  const rect=(a:Point,b:Point,w:number,y:number,color=0xeee6d4)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],k=w/(2*Math.hypot(dx,dz))
    if(!Number.isFinite(k))return
    const x=dz*k,z=-dx*k
    paint.quad([a[0]-x,y,a[1]-z],[b[0]-x,y,b[1]-z],[b[0]+x,y,b[1]+z],[a[0]+x,y,a[1]+z],color)
  }
  for(const way of data.ways){
    if(way.side||way.width<8.5||way.id==='w484339153')continue
    for(let i=1;i<way.path.length;i++){
      const [ax,az]=way.path[i-1],[bx,bz]=way.path[i]
      const length=Math.hypot(bx-ax,bz-az)
      if(length<8)continue
      const {q}=frame([ax,az],Math.atan2(az-bz,bx-ax))
      const y=way.bridge?.144:.061
      for(const dir of [-1,1]){
        const shift=dir*(way.width*.5-.42)
        rect(q(2,shift),q(length-2,shift),.12,y)
      }
      if(way.width>=10.5)for(let n=4;n<length-5.5;n+=7)rect(q(n,0),q(n+3,0),.143,y,0xf4cf70)
    }
  }
  const marking=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1.2,polygonOffsetUnits:-7})
  addMesh(group,paint,marking,'路面标识',true)
  const fixtures=new Batch(m)
  const head=frame([-121.7,184.3],Math.atan(.25))
  // Low masonry beds at the east end of the long bridge. The central
  // openings line up with both decks, avoiding obstructions at the two ramps.
  for(const v of [-47,-34,-21,-8,5,18,31,44]){
    fixtures.box(head.p(14.5,.18,v),[1.8,.36,1.8],0x8d7862,.245,'paving')
    fixtures.cylinder(head.p(14.5,.38,v),.81,.11,0x706753,'stone',.8,16)
  }
  for(const v of [-47,-34,-21,0,18,31,44]){
    const u=8.1
    fixtures.box(head.p(u,.29,v),[4.76,.54,6.05],0x958674,.245,'stone')
    fixtures.box(head.p(u,.59,v),[4.3,.21,5.61],0x647d46,.245,'plaster')
    for(const side of [-1,1]) {
      fixtures.box(head.p(u+side*2.27,.64,v),[.29,.18,6.05],0xbaaa93,.245,'stone')
      fixtures.box(head.p(u,.64,v+side*2.9),[4.7,.18,.29],0xbaaa93,.245,'stone')
    }
    fixtures.cylinder(head.p(u,1.72,v),.22,2.37,0xc6b89c,'stone',.17,6)
    fixtures.cylinder(head.p(u,3.02,v),.2,.26,0xfde4ab,'lit',.2,6)
  }
  const door=frame([-107.5,88.225],Math.atan2(60.63,62.72))
  fixtures.cylinder(door.p(0,.087,15.4),4.18,.029,0x645f60,'stone',4.18,48)
  fixtures.cylinder(door.p(0,.107,15.4),1.11,.027,0xe6d8bf,'stone',1.11,32)
  // Capstones along the two pools on the axial promenade.
  for(const pool of data.areas.filter(a=>['w604526845','w953475819'].includes(a.id))) {
    const ring=pool.plan[0]
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length]
      const w=Math.hypot(b[0]-a[0],b[1]-a[1])
      const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
      const f=frame(a,yaw)
      if(w<30)continue
      fixtures.box(f.p(w/2,.12,0),[w,.37,.85],0xe1d2b9,yaw)
      for(let j=1;j<w-.8;j+=4.65)
        fixtures.box(f.p(j,.4,0),[.67,.68,.67],0xc3b8a7,yaw)
    }
  }
  for(const a of data.areas.filter(a=>a.layer==='water')){
    const stream=a.id==='streams'
    if(stream||a.id==='w291753948'||a.id==='w291753949')continue
    for(const r of a.plan)for(let i=0;i<r.length;i++){
      const [x,z]=r[i], [e,n]=r[(i+1)%r.length]
      if(Math.hypot(x-e,z-n)<.65)continue
      if(a.id==='r9454822'&&x<-194&&z<205)continue
      fixtures.beam([x,-.195,z],[e,-.195,n],.42,.53,0xb4a98d,'stone')
    }
  }
  const south=frame([37.42,458.06],Math.atan(.25))
  for(const dir of [-1,1]){
    const u=dir*6.2
    fixtures.box(south.p(u,3.05,0),[3.4,6.1,4.8],0xb4ac98,.245,'stone')
    fixtures.box(south.p(dir*15.6,1.64,-.35),[8,3.24,5.5],0x47998a,.245,'glass')
    fixtures.box(south.p(dir*14,4.28,0),[14.5,.81,7.1],0xe1ddd3,.245,'stone')
    for(let k=0;k<9;k++)fixtures.box(south.p(dir*16,.42+k*.372,2.6),[8.4,.09,.17],0x838987,.245,'metal')
  }
  fixtures.box(south.p(0,.86,11),[26,1.72,1.6],0xaf6c52,.245,'stone')
  fixtures.sign('四川大学',south.p(0,1.02,11.84),6.4,1.14,.245,0xf5dba1)
  const pi=frame([738.5,94.5],Math.atan2(-59,45))
  for(let j=-37;j<37;j++){
    const h=.12+5.84*Math.min(1,(37-Math.abs(j+.5))/16)
    fixtures.box(pi.p(j+.5,h-.19,0),[1.03,.38,6],0xc4c6c0,-.919,'stone')
    if(j%2===0)for(const d of [-2.87,2.87])fixtures.box(pi.p(j+.5,h+.59,d),[.11,1.2,.11],0x747d80,0,'metal')
    for(const d of [-2.87,2.87]){
      const top=(u:number)=>1.27+5.84*Math.min(1,(37-Math.abs(u))/16)
      fixtures.beam(pi.p(j,top(j),d),pi.p(j+1,top(j+1),d),.105,.11,0x859393,'metal')
    }
  }
  for(const u of [-17,17])fixtures.cylinder(pi.p(u,2.8,0),.65,5.6,0xaaa7a0,'stone',1.05)
  features.add(fixtures.build('校门、护岸与南区天桥'))
  group.add(features)
  return group
}

/** Neutral, unlabelled skyline outside the mapped campus; no inferred addresses. */
export function context(m:Materials){
  const rng=seeded(1927),g=new Triangles()
  for(let i=0;i<780;i++){
    const x=rng()*4250-2125,z=rng()*3240-1620
    if(Math.abs(x)<1280&&Math.abs(z)<890)continue
    const w=17+rng()*39,d=14+rng()*15,h=(rng()>.7?48:10)+rng()*29
    const r=frame([x,z],rng()>.54?.245:.644)
    g.solid([[r.q(-w,-d),r.q(-w,d),r.q(w,d),r.q(w,-d)]],-.5,h,rng()>.5?0xc8cbc6:0xb2c1c4,0xc2c5c4)
  }
  const city=new T.Mesh(g.bake(),m.use('plaster'))
  city.name='校外远景 · 示意'
  return city
}
