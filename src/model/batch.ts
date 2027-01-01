import * as T from 'three'
import type { Vec, Polygon, QuadUV, LetterPlane } from '../core/types'
import { Triangles } from '../core/geometry'
import type { Materials } from '../world/materials'
import type { Model, Surface } from './api'
import { gateCourses } from './gateCourses'
import {westTiles} from './westTiles'
import {joinEastTiles} from './eastTiles'
import {beamPose} from './beam'

// Layer 4 is only replayed on top of a resolved stationary background.
// Ordinary colour, reflections and shadows retain the original metal batch.
export const guardLayer=4
const guardDepth=new T.MeshBasicMaterial({colorWrite:false})
const sharedBox=new T.BoxGeometry(1,1,1)
// vertexColors is shared with merged surfaces. An explicit white attribute
// keeps instanceColor independent of previous WebGL attribute bindings.
sharedBox.setAttribute('color',new T.BufferAttribute(new Float32Array(3*sharedBox.attributes.position.count).fill(1),3))
const scratch=new T.Object3D()
function put(mesh:T.Object3D,parent:T.Object3D,cast=true) {
  mesh.castShadow=cast
  mesh.receiveShadow=true
  parent.add(mesh)
}
type Item={mat:T.Matrix4;color:number}

/** A curved curtain wall is built as separate panes and spandrels. Share
 * the horizontal component of the reflection across shallow joins only.
 * Keep corners, tilted vents, reveals, colour and all UV seams separate. */
function curtainNormals(g:T.BufferGeometry){
  const {position,normal}=g.attributes
  type Sector={axis:T.Vector3;sum:T.Vector3;index:number[]}
  const posts=new Map<number,Sector[]>()
  const n=new T.Vector3()
  for(let i=0;i<position.count;i++){
    if(Math.abs(normal.getY(i))>.012)continue
    const key=Math.round(position.getX(i)*200)*1e6+Math.round(position.getZ(i)*200)
    let sectors=posts.get(key)
    if(!sectors){sectors=[];posts.set(key,sectors)}
    n.fromBufferAttribute(normal,i)
    let side=sectors.find(s=>n.dot(s.axis)>.90)
    if(!side){side={axis:n.clone(),sum:new T.Vector3(),index:[]};sectors.push(side)}
    side.sum.add(n)
    side.index.push(i)
  }
  for(const sectors of posts.values())for(const s of sectors){
    if(s.index.length<2)continue
    s.sum.normalize()
    for(const i of s.index)normal.setXYZ(i,s.sum.x,s.sum.y,s.sum.z)
  }
}

/** Pack unique surfaces, instance repetitive fittings, and keep signage
 * separate so alpha masks remain crisp without sorting transparent walls. */
export class Batch implements Model {
  readonly root=new T.Group()
  private tris=new Map<Surface,Triangles>()
  private boxes=new Map<Surface,Item[]>()
  private slab?:Polygon
  private guards?:T.Matrix4[]
  constructor(private finish:Materials,private readonly retainGuards=false,private readonly hasCoarse=false){}
  private bucket(key:Surface) {
    let buf=this.tris.get(key)
    if(!buf){buf=new Triangles();this.tris.set(key,buf)}
    return buf
  }
  private instance(surface:Surface,c:number) {
    let list=this.boxes.get(surface)
    if(!list){list=[];this.boxes.set(surface,list)}
    scratch.updateMatrix()
    const mat=scratch.matrix.clone()
    list.push({mat,color:c})
    return mat
  }
  box(pos:Vec,size:Vec,c:number,yaw=0,surface:Surface='stone') {
    if(Math.min(...size)<.0001)return
    if(['metal','hall','plaster','lit','darkGlass','glass'].includes(surface)) {
      scratch.position.fromArray(pos);scratch.scale.fromArray(size)
      scratch.rotation.set(0,yaw,0)
      this.instance(surface,c)
      return
    }
    const g=this.bucket(surface),[x,y,z]=pos
    const co=Math.cos(yaw),si=Math.sin(yaw)
    const a=size[0]/2,h=size[1]/2,b=size[2]/2
    const q=(u:number,j:number,v:number):Vec=>[x+u*co+v*si,y+j,z+v*co-u*si]
    const l=q(-a,-h,b),r=q(a,-h,b),f=q(a,-h,-b),k=q(-a,-h,-b)
    const L=q(-a,h,b),R=q(a,h,b),F=q(a,h,-b),K=q(-a,h,-b)
    g.quad(l,r,R,L,c,.89)
    g.quad(r,f,F,R,c,.89)
    g.quad(f,k,K,F,c,.89)
    g.quad(k,l,L,K,c,.89)
    g.quad(L,R,F,K,c)
    g.quad(k,f,r,l,c)
  }
  upright(profile:Polygon,front:number,depth:number,color:number,edge:number,faceLight?:Vec,plane:LetterPlane=false){
    this.bucket('plaster').upright(profile,front,depth,color,edge,faceLight,plane)
  }
  prism(plan:Polygon,base:number,height:number,color:number,surface:Surface='stone'){
    if(surface==='labRoof')this.slab=plan
    const g=this.bucket(surface),start=g.uvs.length
    g.solid(plan,base,base+height,color)
    // Keep the distance along each face. The second channel tells the
    // shared bridge finish which surface receives light from the sky.
    if(surface==='linkFinish')for(let i=start+1;i<g.uvs.length;i+=2)g.uvs[i]=0
  }
  quad(a:Vec,b:Vec,c:Vec,d:Vec,color:number,surface:Surface='stone',uv?:QuadUV,
       shade?:[number,number,number,number],smooth=false){
    const g=this.bucket(surface)
    if(smooth&&uv?.length===8&&shade){
      g.smoothQuad(a,b,c,d,color,uv,shade)
      return
    }
    g.quad(a,b,c,d,color,shade?1:.95,uv)
    if(shade){
      let k=g.colors.length-12
      for(const factor of shade){
        g.colors[k++]*=factor
        g.colors[k++]*=factor
        g.colors[k++]*=factor
      }
    }
    if(surface==='facingPanel'){
      // Use a common wall axis for all the strips framing recessed
      // windows, including the slanted first and last panels.
      const dx=c[0]-a[0],dz=c[2]-a[2],width=Math.hypot(dx,dz)
      if(width<1e-5)return
      let at=g.uvs.length-8
      for(const v of [a,b,c,d]){
        g.uvs[at++]=(v[0]*dx+v[2]*dz)/width
        g.uvs[at++]=v[1]
      }
    }
  }
  cylinder([x,y,z]:Vec,radius:number,height:number,color:number,surface:Surface='metal',topRadius=radius,segments=12){
    const points:Vec[]=[],tops:Vec[]=[]
    const g=this.bucket(surface==='linkSleeve'?'linkFinish':surface),uv=g.uvs.length
    const low=y-height*.5,hi=y+height*.5
    for(let i=0;i<segments;i++){
      const a=i*Math.PI*2/segments,c=Math.cos(a),s=-Math.sin(a)
      points.push([x+c*radius,low,z+s*radius]);tops.push([x+c*topRadius,hi,z+s*topRadius])
    }
    for(let i=0;i<segments;i++){
      const j=(i+1)%segments
      g.quad(points[i],points[j],tops[j],tops[i],color,.87)
    }
    for(const [arr,y1,invert] of [[points,low,true],[tops,hi,false]] as const) {
      // A river walk may sit below the campus datum. The upper end of
      // a collar, bolt or lamp foot is still visible there.
      if(invert&&Math.abs(y1)<.05)continue
      const start=g.positions.length/3
      for(const [a,b,c] of arr)g.vertex(a,b,c,a,c,color)
      for(let i=1;i<segments-1;i++)g.indices.push(start,start+i+(invert?1:0),start+i+(invert?0:1))
    }
    if(surface==='linkFinish'||surface==='linkSleeve'){
      for(let i=uv+1;i<g.uvs.length;i+=2)g.uvs[i]=surface==='linkSleeve'?2:1
    }
  }
  beam(a:Vec,b:Vec,width:number,height:number,color:number,surface:Surface='metal',part?:'guard'){
    if(!beamPose(scratch,a,b,width,height))return
    const mat=this.instance(surface,color)
    if(part==='guard'&&this.retainGuards)(this.guards??=[]).push(mat)
  }
  sign(text:string,pos:Vec,width:number,height:number,yaw:number,color:number,family='serif',tilt=0,lamp=0,relief=false,shared=false) {
    if(shared&&this.hasCoarse)return
    const canvas=document.createElement('canvas')
    // One texture per sign, including vertical inscriptions and bilingual labels.
    const lines=text.split('\n')
    canvas.height=Math.min(1536,144*lines.length)
    canvas.width=Math.max(1,Math.min(1536,Math.ceil(width/height*canvas.height*11/12)))
    const step=canvas.height/lines.length
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle='#'+new T.Color(color).getHexString()
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='bold '+Math.round(step*115/144)+'px '+(family==='serif'?'"Noto Serif CJK SC","Songti SC","STSong",serif':family)
    for(const [row,line] of lines.entries()){
      const chars=Array.from(line)
      if(!chars.length)continue
      const unit=canvas.width/chars.length
      for(const [i,s] of chars.entries()){
        const x=(i+.5)*unit,y=(row+75/144)*step
        if(relief){
          // A narrow upper lip and an opposing recess around the strokes.
          // Keep the bloom of a lighted sign out of this stone tablet.
          ctx.save()
          ctx.lineJoin='round'
          ctx.lineWidth=step*.039
          ctx.strokeStyle='#423629'
          ctx.strokeText(s,x+step*.006,y+step*.014,unit*.99)
          ctx.lineWidth=step*.027
          ctx.strokeStyle='#aba577'
          ctx.strokeText(s,x-step*.004,y-step*.011,unit*.99)
          ctx.lineWidth=step*.011
          ctx.strokeStyle=ctx.fillStyle
          ctx.strokeText(s,x,y,unit*.99)
          ctx.restore()
        }
        ctx.fillText(s,x,y,unit*.99)
      }
    }
    const tex=new T.CanvasTexture(canvas)
    tex.anisotropy=8;tex.colorSpace=T.SRGBColorSpace
    const mat=new T.MeshBasicMaterial({map:tex,alphaTest:.31,side:T.FrontSide,polygonOffset:true,polygonOffsetUnits:-3})
    // Painted and applied lettering follows ambient light. Keep wayfinding
    // readable in shadow without treating every sign as a luminous screen.
    const env=this.finish.env,c=mat.color
    // Light is uniform over a single panel. Supply the built-in
    // material tint once per draw.
    mat.onBeforeRender=(_renderer,_scene,camera)=>{
      const n=env.night.value,lit=lamp*n
      if(env.twilight.value>.5)c.setRGB(.184,.13,.116)
      else if(relief){
        // The carved east tablet faces away from the afternoon sun.
        // Layer 2 uses the linear motion target instead of the filmic curve.
        if(n>.65){
          if(camera.layers.isEnabled(2))c.setRGB(.184,.176,.249)
          else c.setRGB(.252,.256,.36)
        }else c.setScalar(1-.45*env.afternoon.value-.636*env.golden.value
          -.26*env.clouds.value-.165*env.rain.value)
      }else c.setRGB(1-.942*n,1-.941*n,1-.912*n)
      if(lit){c.r+=lit;c.g+=lit*.83;c.b+=lit*.62}
    }
    mat.userData.local=true
    const mesh=new T.Mesh(new T.PlaneGeometry(width,height),mat)
    mesh.position.fromArray(pos);mesh.rotation.y=yaw;mesh.rotateX(-tilt)
    if(shared)mesh.userData.sharedLabel=true
    this.root.add(mesh)
  }
  /** Very small motifs lose more time in per-instance setup on software
   * rasterizers than they save in vertex memory. Expand only those motifs.
   * Preserve the indexed seams, wind UV and the product of the two tints. */
  packed(g:T.BufferGeometry,key:Surface,name:string,items:Item[],label:string){
    if(!items.length)return
    const {position,uv,normal,color}=g.attributes,index=g.index!
    const count=items.length*position.count
    const p=new Float32Array(3*count),n=new Float32Array(3*count)
    const c=new Float32Array(3*count),t=new Float32Array(2*count)
    const idx=new (count<65535?Uint16Array:Uint32Array)(index.count*items.length)
    const tmp=new T.Vector3(),axis=new T.Matrix3(),tint=new T.Color()
    for(const [j,item] of items.entries()){
      const start=j*position.count
      axis.getNormalMatrix(item.mat)
      tint.setHex(item.color)
      for(let k=0;k<position.count;k++){
        const off=(start+k)*3
        tmp.fromBufferAttribute(position,k).applyMatrix4(item.mat).toArray(p,off)
        tmp.fromBufferAttribute(normal,k).applyNormalMatrix(axis).toArray(n,off)
        c[off]=tint.r*color.getX(k);c[off+1]=tint.g*color.getY(k);c[off+2]=tint.b*color.getZ(k)
      }
      t.set(uv.array,2*start)
      for(let i=0;i<index.count;i++)idx[j*index.count+i]=start+index.getX(i)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(p,3))
    geo.setAttribute('normal',new T.BufferAttribute(n,3))
    geo.setAttribute('color',new T.BufferAttribute(c,3))
    geo.setAttribute('uv',new T.BufferAttribute(t,2))
    geo.setIndex(new T.BufferAttribute(idx,1))
    geo.computeBoundingSphere()
    const mesh=new T.Mesh(geo,this.finish.use(key,name))
    mesh.name=label
    put(mesh,this.root)
    return mesh
  }
  instances(g:T.BufferGeometry,key:Surface,name:string,items:Item[],label:string){
    if(!items.length)return
    const mesh=new T.InstancedMesh(g,this.finish.use(key,name),items.length)
    const color=new T.Color()
    for(let i=0;i<items.length;i++){
      mesh.setMatrixAt(i,items[i].mat);mesh.setColorAt(i,color.setHex(items[i].color))
    }
    mesh.name=label
    mesh.computeBoundingSphere()
    put(mesh,this.root,key!=='glass'&&key!=='lit')
    return mesh
  }
  build(name='') {
    this.root.name=name
    for(const [key,g] of this.tris) {
      if(!g.indices.length)continue
      const floor=key==='tile'?(name==='east'?'archPaving':'paving'):key==='grass'||key==='asphalt'||key==='marketPaving'||key==='youthPaving'?key:null
      if(floor){
        for(let i=0;i<g.positions.length;i+=3){
          g.uvs[i/3*2]=g.positions[i];g.uvs[i/3*2+1]=g.positions[i+2]
        }
      }
      const geo=g.bake()
      if(name==='homes-west'&&key==='residenceTile')westTiles(geo)
      if((name==='homes-east'||name==='w956998274')&&key==='residenceTile')joinEastTiles(geo)
      if(name==='east'&&key==='brick')gateCourses(geo)
      if(key==='linkFinish'||key==='glass'||key==='courtGlass'||key==='cafeGlass'||key==='darkGlass'||key==='lit')curtainNormals(geo)
      const bed=floor==='grass'&&name==='w604436540'
      const material=bed?this.finish.floor('grass',0,'avenue-lawn'):
        floor==='grass'&&name==='w604434193'?this.finish.floor('grass',0,'mapped-lawn'):
        floor?this.finish.floor(floor):this.finish.use(key,name,this.slab)
      const mesh=new T.Mesh(geo,material)
      mesh.name=key
      mesh.userData.fixedSurface=true
      // An ordinary surface and boxes of the same finish can use the same
      // vertex inputs on the software motion pass. Keep both batches intact.
      if(this.boxes.has(key))mesh.userData.pairedBoxes=true
      put(mesh,this.root,key!=='skylight'&&key!=='cafeGlass'&&key!=='atriumGlass'&&key!=='linkGlass')
    }
    for(const [key,items] of this.boxes){
      const mesh=this.instances(sharedBox,key,name,items,key+'-instances')
      if(mesh)mesh.userData.fixedBoxes=true
    }
    if(this.guards){
      const depth=new T.InstancedMesh(sharedBox,guardDepth,this.guards.length)
      this.guards.forEach((mat,i)=>depth.setMatrixAt(i,mat))
      this.guards=undefined
      depth.name='连桥栏杆 · 深度'
      depth.layers.set(guardLayer)
      depth.renderOrder=-1
      this.root.add(depth)
    }
    this.tris.clear();this.boxes.clear()
    return this.root
  }
}

export function release(root:T.Object3D) {
  root.removeFromParent()
  root.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose()
    if(o instanceof T.Mesh||o instanceof T.Points) {
      if(o.geometry!==sharedBox&&!o.geometry.userData.shared)o.geometry.dispose()
      for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m.userData.local) {
        m.map?.dispose();m.dispose()
      }
    }
  })
}
