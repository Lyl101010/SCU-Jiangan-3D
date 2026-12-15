/** Cloud diagnostics for a local VITE_PROFILE=1 production bundle only.
 * Collect actual moving pass submissions by owner, then bracket a small
 * group of moving frames by readbacks. Durations include the driver queue
 * and should not be read as user-visible frame rates. */
import {open,entry} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
if(process.env.CAMPUS_URL)throw Error('Run the developer build offline')
const [name='cost',locations='home,walk,westTenInside',repeats='5']=process.argv.slice(2)
const width=Number(process.argv[5]||1280),height=Number(process.argv[6]||800)
const {browser,page,errors}=await open({width,height})
const records={}
try{
  for(const spot of locations.split(',')){
    const [view,sky='sunny']=spot.split('@')
    const query=new URLSearchParams({quality:'medium',weather:sky,...(view==='walk'?{mode:'walk'}:{shot:view})})
    await page.goto(entry+'?'+query,{waitUntil:'domcontentloaded'})
    await page.waitForSelector('body[data-ready=campus]',{timeout:84000})
    await page.waitForFunction(()=>{
      const m=window.__metrics()
      return m.frames>0&&!m.fast&&!m.loading&&!m.flight&&!m.drawing
    },null,{timeout:110000})
    await page.waitForSelector('#loader',{state:'hidden'})
    const report=await page.evaluate(count=>{
      if(!Number.isInteger(count)||count<=0||count>120)throw Error('Invalid repeat count')
      const w=window.profileScene,nav=window.profileNav
      if(!w||!w.software)throw Error('Requires the profiling build and a software driver')
      document.body.dataset.ready='probe'
      const {renderer,scene,camera}=w
      const gl=renderer.getContext()
      const pixel=new Uint8Array(4)
      const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      const t=performance.now()*.001
      const startX=camera.position.x
      let side=1
      const frame=()=>{
        camera.position.x=startX+.014*side
        side=-side
        if(!w.render(t,nav.focus,true))throw Error('No motion frame')
      }
      frame()
      sync()
      const geo=renderer.info.render
      const breaks=new Map(w.landmarks.map(s=>[s.coarse,s.id]))
      if(w.distant)breaks.set(w.distant.mesh,'远景合并')
      const drawByOwner={},drawByKind={}
      const add=(rows,key,landmark,triangles)=>{
        const row=rows[key]??={draws:0,triangles:0,landmark:!!landmark}
        row.draws++
        row.triangles+=triangles
      }
      const hooks=[]
      scene.traverse(mesh=>{
        if(!mesh.isMesh&&!mesh.isPoints&&!mesh.isLine)return
        const pre=mesh.onBeforeRender,post=mesh.onAfterRender
        let begin=0
        mesh.onBeforeRender=function(...args){pre.apply(this,args);begin=geo.triangles}
        mesh.onAfterRender=function(...args){
          let p=this
          while(p.parent&&p.parent!==scene)p=p.parent
          const landmark=breaks.get(p)
          const group=landmark||p.name||this.name||'other'
          add(drawByOwner,group,landmark,geo.triangles-begin)
          add(drawByKind,(landmark?'landmark':group)+'/'+this.name,landmark,geo.triangles-begin)
          post.apply(this,args)
        }
        hooks.push(()=>{mesh.onBeforeRender=pre;mesh.onAfterRender=post})
      })
      frame()
      hooks.forEach(restore=>restore())
      const measures={}
      function bench(label){
        frame()
        sync()
        const start=performance.now()
        for(let i=0;i<count;i++)frame()
        sync()
        measures[label]=[Math.round((performance.now()-start)/count),geo.triangles,geo.calls]
      }
      bench('full')
      const snapshot=w.canvas.toDataURL('image/png').split(',')[1]
      // Cumulative removals. Each delta is only an indication, since
      // removing a group may increase visible fragments in another one.
      w.visitors.root.visible=false
      w.populated=false
      bench('noPeople')
      for(const child of scene.children)if(child.children.some(m=>m.name==='林冠'))child.visible=false
      bench('noTrees')
      if(w.distant){w.distant.mesh.visible=false;w.distant=undefined}
      for(const item of w.landmarks)item.coarse.visible=false
      bench('noLandmarks')
      for(const obj of scene.children)if(obj.name==='草地、道路与岸线')obj.visible=false
      bench('noGround')
      w.water.mesh.visible=false
      bench('noWater')
      return {snapshot,size:[w.canvas.width,w.canvas.height],eye:camera.position.toArray(),measures,drawByOwner,drawByKind}
    },Number(repeats))
    const groups=Object.entries(report.drawByOwner)
    const landmarks=groups.filter(([,r])=>r.landmark)
    console.log(spot,report.size,JSON.stringify(report.measures),'landmarks',landmarks.length,
        landmarks.reduce((s,[,r])=>s+r.draws,0),landmarks.reduce((s,[,r])=>s+r.triangles,0))
    console.log('Largest',groups.sort((a,b)=>b[1].triangles-a[1].triangles).slice(0,7).map(([k,v])=>k+' '+v.triangles).join(', '))
    records[spot]=report
    await writeFile('artifacts/'+name+'-'+spot+'-motion.png',Buffer.from(report.snapshot,'base64'))
    delete report.snapshot
    assert.deepEqual(errors,[])
  }
  await writeFile('artifacts/'+name+'-cost.json',JSON.stringify(records,null,2))
}finally{await browser.close()}
