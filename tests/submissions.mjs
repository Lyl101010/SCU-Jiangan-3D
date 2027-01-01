/** Split actual renderer submissions by camera without changing a draw.
 * Run only with a local VITE_PROFILE=1 bundle. The timing includes the
 * diagnostic hooks and is not intended to measure frame rate. Append
 * --limits after the quality to estimate off-screen triangles. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

const [tag='passes',spots='swimPorch,gymPass,swimPlaza',w='1068',h='712',quality='medium']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL)
const {browser,page,errors}=await open({width:Number(w),height:Number(h),root:'diagnostic'})
try{
  await page.addInitScript(limits=>{
    const frames=[]
    Object.defineProperty(window,'profileScene',{configurable:true,set(world){
      Object.defineProperty(window,'profileScene',{value:world})
      window.passes=frames
      const {renderer}=world
      const info=renderer.info,draw=renderer.renderBufferDirect,reset=info.reset
      const finish=world.completeFrame
      // Estimate the geometric limit for each submitted camera separately.
      // Only fixed unit boxes and static indexed faces are eligible. Expand
      // the bounds on all axes. List the shadow's effect separately.
      const cast=new Set()
      const volume=limits&&world.cameraFrustum.clone()
      const clip=limits&&world.camera.matrixWorldInverse.clone()
      const identity=limits&&clip.clone().identity()
      const envelope=new Float64Array(6)
      const out=(bb,planes,pad=.10)=>{
        for(const {normal:n,constant:k} of planes){
          if(n.x*(bb[n.x<0?0:3]+(n.x<0?-pad:pad))+
             n.y*(bb[n.y<0?1:4]+(n.y<0?-pad:pad))+
             n.z*(bb[n.z<0?2:5]+(n.z<0?-pad:pad))+k<0)return true
        }
        return false
      }
      function bounds(camera,geo,obj,stage,owner,triangles,group){
        let m=obj
        if(obj.isInstancedMesh&&obj.parent?.userData.fixedSurface&&obj.parent.geometry===geo)m=obj.parent
        const key=m.userData.fixedBoxes?'boxes':m.userData.fixedSurface?'faces':''
        if(!key||!m.matrixWorld.equals(identity)||group||!geo.index||geo.drawRange.start||
          geo.drawRange.count!==Infinity||geo.userData.lateralMargin||!m.frustumCulled||m.userData.stationary)return
        if(key==='boxes'&&!(m.isInstancedMesh&&geo.type==='BoxGeometry'&&m.count*12===triangles))return
        if(key==='faces'&&(m.isInstancedMesh||geo.index.count!==triangles*3))return
        if(world.fast)return
        const a=geo.attributes.position.array,id=geo.index.array
        const b=envelope
        const planes=volume.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).planes
        let skip=0,both=0,offset=0,shadow=false
        const sun=world.atmosphere.sun
        if(passes.shadow===stage)cast.add(m.id)
        const light=passes.main===stage&&cast.has(m.id)?sun.shadow.getFrustum():null
        if(light)shadow=light.intersectsObject(m)
        const n=key==='boxes'?m.count:Math.ceil(id.length/36)
        for(let i=0;i<n;i++){
          let count=12
          if(key==='boxes'){
            const matrix=m.instanceMatrix.array
            for(let j=0;j<3;j++){
              const q=16*i+j,r=(Math.abs(matrix[q])+Math.abs(matrix[q+4])+Math.abs(matrix[q+8]))*.5
              b[j]=matrix[q+12]-r
              b[j+3]=matrix[q+12]+r
            }
          }else{
            b[0]=b[1]=b[2]=Infinity
            b[3]=b[4]=b[5]=-Infinity
            const end=Math.min(offset+36,id.length)
            count=(end-offset)/3
            for(;offset<end;offset++){
              const k=3*id[offset]
              for(let j=0;j<3;j++){
                b[j]=Math.min(b[j],a[k+j])
                b[j+3]=Math.max(b[j+3],a[k+j])
              }
            }
          }
          if(out(b,planes)){
            skip+=count
            if(!shadow||out(b,light.planes))both+=count
          }
        }
        // Source, batch, primitive type, submitted triangles, outside this
        // camera, outside both this and a refreshed shadow frustum, whether
        // the same source casts this frame, and the per-scene object id.
        // Only the main camera records the union with the sun.
        const clips=stage.clips??=[]
        clips.push([owner,m.name,key,triangles,skip,both,shadow,m.id])
      }
      let passes={}
      info.reset=function(){
        passes={}
        cast.clear()
        return reset.call(this)
      }
      renderer.renderBufferDirect=function(camera,scene,geo,material,obj,group){
        const count=info.render
        const calls=count.calls,tri=count.triangles
        const res=draw.call(this,camera,scene,geo,material,obj,group)
        if(count.calls===calls)return res
        const label=camera===world.camera?'main':camera===world.water.cam?'lake':
          camera===world.mat.wet.cam?'rain':scene===null?'shadow':'other'
        let parent=obj
        while(parent.parent&&parent.parent!==scene&&parent.parent!==world.scene)parent=parent.parent
        const owner=parent.name||obj.parent?.name||obj.name||'unnamed'
        const kind=material.userData.physicalArea||obj.name||material.name||material.type
        const stage=passes[label]??={draws:0,triangles:0,byOwner:{},byKind:{}}
        const record=row=>{
          row.draws+=count.calls-calls
          row.triangles+=count.triangles-tri
        }
        if(limits&&label!=='other')bounds(camera,geo,obj,stage,owner,count.triangles-tri,group)
        record(stage)
        record(stage.byOwner[owner]??={draws:0,triangles:0})
        record(stage.byKind[kind]??={draws:0,triangles:0})
        return res
      }
      world.completeFrame=function(){
        finish.call(this)
        frames.push({frame:this.frames,fast:this.fast,draws:this.lastDraws,
          triangles:this.lastTriangles,passes})
        if(frames.length>10)frames.shift()
      }
    }})
  },process.argv.includes('--limits'))
  for(const spot of spots.split(',')){
    const [shot,weather='sunny']=spot.split('@')
    const query=new URLSearchParams({shot,weather,quality,capture:'1'})
    await page.goto(entry+'?'+query,{waitUntil:'domcontentloaded',timeout:180000})
    await page.waitForSelector('body[data-ready=campus]',{timeout:185000})
    await page.waitForFunction(()=>{
      const m=window.__metrics()
      return !m.loading&&!m.fast&&!m.drawing&&m.frames>0&&!m.flight
    },null,{timeout:240000})
    const {frames,m}=await page.evaluate(()=>({frames:window.passes,m:window.__metrics()}))
    assert(frames?.length,'Requires a profiling build')
    const last=frames.at(-1)
    assert(!last.fast&&last.frame===m.frames)
    for(const key of ['draws','triangles'])
      assert.equal(Object.values(last.passes).reduce((n,row)=>n+row[key],0),m[key])
    await writeFile('artifacts/'+tag+'-'+spot+'.json',JSON.stringify({m,frames}))
    console.log(spot,m.draws,m.triangles,...Object.entries(last.passes).map(([k,r])=>k+' '+r.draws+'/'+r.triangles))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
