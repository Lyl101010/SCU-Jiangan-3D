/** Split actual renderer submissions by camera without changing a draw.
 * Run only with a local VITE_PROFILE=1 bundle. The timing includes the
 * diagnostic hooks and is not intended to measure frame rate. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

const [tag='passes',spots='swimPorch,gymPass,swimPlaza',w='1068',h='712',quality='medium']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL)
const {browser,page,errors}=await open({width:Number(w),height:Number(h),root:'diagnostic'})
try{
  await page.addInitScript(()=>{
    const frames=[]
    Object.defineProperty(window,'profileScene',{configurable:true,set(world){
      Object.defineProperty(window,'profileScene',{value:world})
      window.passes=frames
      const {renderer}=world
      const info=renderer.info,draw=renderer.renderBufferDirect,reset=info.reset
      const finish=world.completeFrame
      let passes={}
      info.reset=function(){
        passes={}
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
  })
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
