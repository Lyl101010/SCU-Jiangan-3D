/** Local VITE_PROFILE diagnostic. Intercept motion submissions before
 * drawing to count potential subpixel rejections. No production changes.
 * Coordinates are for the single-sample motion target ONLY. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [tag='samples',root='diagnostic',list='home,walk,overview,library,bridgePhoto,qimingGarden,street,westField,trackTurn',device='desktop']=process.argv.slice(2)
const mobile=device==='mobile'
const {page,browser,errors}=await open({root,...(mobile?{width:390,height:844,mobile}:{width:1280,height:800})})
try{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'profileScene',{configurable:true,set(world){
      Object.defineProperty(window,'profileScene',{value:world})
      world.prime=()=>new Promise(()=>{window.measuring=true})
    }})
  })
  await page.goto(entry+'?quality=medium')
  await page.waitForFunction(()=>window.measuring&&!window.profileScene.outside,null,{timeout:140000})
  const stats=await page.evaluate(list=>{
    const w=window.profileScene,nav=window.profileNav
    const {camera,renderer}=w
    if(!w.software)throw Error('Require software motion target')
    const vp=camera.matrixWorld.clone(),model=vp.clone(),combined=vp.clone()
    const items=new Map()
    let report
    const unit=(key)=>{
      const slots=report.units
      return slots[key]??={draws:0,triangles:0,noCentre:0,thin:0,instances:0,empty:0}
    }
    const project=(p,m,width,height)=>{
      const a=p.array,e=m.elements,out=[]
      for(let i=0;i<a.length;i+=3){
        const x=a[i],y=a[i+1],z=a[i+2]
        const dist=x*e[3]+y*e[7]+z*e[11]+e[15]
        if(dist<2){out.push(null);continue}
        out.push([.5*width*(1+(x*e[0]+y*e[4]+z*e[8]+e[12])/dist)-.5,
          .5*height*(1+(x*e[1]+y*e[5]+z*e[9]+e[13])/dist)-.5,
          .04+.0015*height*camera.projectionMatrix.elements[5]/dist])
      }
      return out
    }
    // 0 = potentially visible, 1 = empty rectangle, 2 = misses samples
    // inside its small bounding box. Leave large boxes and near clips.
    function reject(a,b,c,width,height){
      if(!a||!b||!c)return 0
      const eps=Math.max(a[2],b[2],c[2])
      const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-eps))
      const x1=Math.min(width-1,Math.floor(Math.max(a[0],b[0],c[0])+eps))
      const y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-eps))
      const y1=Math.min(height-1,Math.floor(Math.max(a[1],b[1],c[1])+eps))
      if(x0>x1||y0>y1)return 1
      if((x1-x0+1)*(y1-y0+1)>20)return 0
      const outside=(p,q,x,y)=>{
        const u=q[0]-p[0],v=q[1]-p[1],h=u*(y-p[1])-v*(x-p[0])
        return Math.abs(h)<=eps*(Math.abs(u)+Math.abs(v))?0:Math.sign(h)
      }
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const p=outside(a,b,x,y),q=outside(b,c,x,y),r=outside(c,a,x,y)
        if(Math.min(p,q,r)>=0||Math.max(p,q,r)<=0)return 0
      }
      return 2
    }
    const draw=renderer.renderBufferDirect
    renderer.renderBufferDirect=function(cam,scene,g,material,o,group){
      if(cam!==camera||renderer.getRenderTarget()!==w.target?.buffer)return
      const n=group?.count??Math.min(g.drawRange.count,g.index?.count||g.attributes.position.count)
      const total=n/3*(o.isInstancedMesh?o.count:1)
      report.triangles+=total
      report.draws++
      if(!g.index||group||g.attributes.position.itemSize!==3)return
      const category=o===w.distant.mesh?'far':o.userData.fixedSurface?'surface':
        o.isInstancedMesh&&o.userData.fixedBoxes?'boxes':items.get(g)||''
      if(!category)return
      const summary=unit(category)
      summary.triangles+=total;summary.draws++
      const {width,height}=w.canvas
      vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(o.matrixWorld)
      for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
        if(o.isInstancedMesh){o.getMatrixAt(i,model);combined.multiplyMatrices(vp,model)}
        else combined.copy(vp)
        const pts=project(g.attributes.position,combined,width,height)
        const indices=g.index.array
        let count=0
        for(let j=g.drawRange.start;j<g.drawRange.start+n;j+=3){
          const skip=reject(pts[indices[j]],pts[indices[j+1]],pts[indices[j+2]],width,height)
          if(skip){count++;if(skip===1)summary.noCentre++;else summary.thin++}
        }
        if(o.isInstancedMesh)summary.instances++
        if(count===n/3)summary.empty++
      }
    }
    for(const piece of w.surfaces.pieces)items.set(piece.geometry,'terrain')
    const result={}
    w.frames=1
    try{
      for(const name of list.split(',')){
        const t=performance.now()*.001
        nav.mode='aerial'
        nav.start(name==='walk'?'home':name)
        if(name==='walk')nav.walkHere(true)
        else if(nav.preset!==name)throw Error('unknown '+name)
        camera.position.x+=.014
        w.lastActive=t
        report={draws:0,triangles:0,units:{}}
        if(!w.coverage){
          // Initialise optional scratch with a throwaway submission. Measure
          // the original, unfiltered geometry even on builds with coverage.
          w.render(t,nav.focus,true)
          report={draws:0,triangles:0,units:{}}
          if(w.coverage)w.coverage.prepare=()=>undefined
        }
        if(!w.render(t,nav.focus,true)||!w.fast)throw Error('expected moving frame')
        report.size=[w.canvas.width,w.canvas.height]
        result[name]=report
      }
    }finally{renderer.renderBufferDirect=draw}
    return result
  },list)
  await writeFile('artifacts/'+tag+'.json',JSON.stringify(stats,null,2))
  for(const [name,statsAt] of Object.entries(stats)){
    const {draws,triangles,units}=statsAt
    console.log(name,draws,triangles, Object.entries(units).map(([k,v])=>
      k+' '+(v.noCentre+v.thin)+'/'+v.triangles+(v.instances?' (boxes '+v.empty+'/'+v.instances+')':'')).join(' '))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
