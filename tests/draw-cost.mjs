/** Cloud diagnostics for a local VITE_PROFILE=1 production bundle only.
 * Collect actual moving pass submissions by owner, then bracket a small
 * group of moving frames by readbacks. Durations include the driver queue
 * and should not be read as user-visible frame rates.
 * Add --groups after width and height for independent main-pass costs.
 * In that mode use passes, which contains both timings for each omission.
 * --owners=hill,hill/fronds,long,ground/grass instead limits the pairs
 * to these objects and also reads the screen at two fixed camera poses.
 * 'fronds' is the union of the feather and fan meshes of a palm group. */
import {open,entry,viewTimeout} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
if(process.env.CAMPUS_URL)throw Error('Run the developer build offline')
const [name='cost',locations='home,walk,westTenInside',repeats='5']=process.argv.slice(2)
const width=Number(process.argv[5]||1280),height=Number(process.argv[6]||800)
const selected=process.argv.find(s=>s.startsWith('--owners='))?.slice(9).split(',')
if(selected)assert.ok(selected.length>0&&selected.length<=20&&new Set(selected).size===selected.length&&
  selected.every(s=>/^[a-z0-9_-]+(?:\/[^/]+)?$/.test(s)&&!['full','all','__proto__','constructor'].includes(s)))
const {browser,page,errors}=await open({width,height})
page.setDefaultTimeout(viewTimeout(90000))
const records={}
try{
  for(const spot of locations.split(',')){
    const [view,sky='sunny']=spot.split('@')
    const query=new URLSearchParams({quality:'medium',weather:sky,...(view==='walk'?{mode:'walk'}:{shot:view})})
    await page.goto(entry+'?'+query,{waitUntil:'domcontentloaded'})
    await page.waitForSelector('body[data-ready=campus]',{timeout:viewTimeout(84000)})
    await page.waitForFunction(()=>{
      const m=window.__metrics()
      return m.frames>0&&!m.fast&&!m.loading&&!m.flight&&!m.drawing
    },null,{timeout:viewTimeout(110000)})
    await page.waitForSelector('#loader',{state:'hidden'})
    const report=await page.evaluate(({count,byGroup,owners})=>{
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
      // Keep the scene intact. cull() and tick() can set .visible back
      // inside a frame. Suppress only the selected main camera submissions,
      // so the underlying CPU work, collisions and auxiliary passes remain.
      // Pairs in reverse order limit the effect of caches and clock changes.
      const passes={}
      if(byGroup||owners){
        const parts=new Map([
          [w.visitors.root,'people'],[w.details.trees,'crowns'],
          [w.grove.root,'near'],[w.grove.walking,'near'],
          [w.details.groundCover,'shrubs'],[w.shorePlants.root,'near'],
          [w.furniture.root,'street'],[w.water.mesh,'water'],
          [w.atmosphere.sky,'sky'],[w.distant?.mesh,'distant'],
          [w.surfaces?.group,'ground'],[w.skyline?.mesh,'skyline']
        ])
        const direct=renderer.renderBufferDirect,kinds=new WeakMap()
        const groupOf=object=>{
          let group=kinds.get(object)
          if(group)return group
          let top=object
          while(top.parent&&top.parent!==scene)top=top.parent
          group=parts.get(top)||(breaks.has(top)?(owners?breaks.get(top):'landmarks'):
            top.name==='草地、道路与岸线'?'ground':'other')
          kinds.set(object,group)
          return group
        }
        let muted='',recording=true
        const drawn={},pixels={}
        const match=(selector,kind,name)=>{
          if(selector===kind)return true
          const [key,part]=selector.split('/')
          return key===kind&&part!==undefined&&
            (part==='fronds'?/^(扇状叶 |羽状叶)/.test(name):part===name)
        }
        const counts=owners?Object.fromEntries(owners.map(key=>[key,0])):undefined
        renderer.renderBufferDirect=function(cam,stage,geometry,material,obj,group){
          if(cam===camera&&stage===scene){
            const kind=groupOf(obj)
            if(muted==='all'||(owners?match(muted,kind,obj.name):muted===kind))return
            if(recording){
              drawn[kind]=(drawn[kind]||0)+1
              if(owners)for(const key of owners)if(match(key,kind,obj.name))counts[key]++
            }
          }
          return direct.call(this,cam,stage,geometry,material,obj,group)
        }
        frame()
        sync()
        recording=false
        const order=['full',...(owners||Object.keys(drawn)),'all']
        if(owners){
          // Changing .visible before render is unreliable as culling can
          // overwrite it. Keep the filter active for the actual submission.
          const read=()=>{
            frame()
            const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
            const bytes=new Uint8Array(width*height*4)
            gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
            if(gl.getError()!==gl.NO_ERROR)throw Error('Screen readback failed')
            return bytes
          }
          for(const pose of [1,-1]){
            const capture=key=>{side=pose;muted=key;return read()}
            const full=capture('full')
            for(const key of [...owners,'full','all']){
              const next=capture(key)
              if(full.length!==next.length)throw Error('Screen resized during diagnostic')
              let changed=0,strong=0,peak=0,total=0
              for(let i=0;i<full.length;i+=4){
                const delta=Math.max(Math.abs(next[i]-full[i]),Math.abs(next[i+1]-full[i+1]),Math.abs(next[i+2]-full[i+2]))
                if(delta>0)changed++
                if(delta>8)strong++
                peak=Math.max(peak,delta)
                total+=delta
              }
              ;(pixels[key]??=[]).push({changed,strong,peak,total})
            }
          }
          if(pixels.all.some(p=>!p.strong))throw Error('No visible contrast in main pass')
        }
        if(order.length<4)throw Error('Missing draw groups')
        for(const label of [...order,...order.toReversed()]){
          muted=label
          bench(label)
          ;(passes[label]??=[]).push(measures[label])
        }
        renderer.renderBufferDirect=direct
        if(passes.all.some(row=>row[2]>=Math.min(...passes.full.map(f=>f[2])))){
          throw Error('Main camera draw filter did not run')
        }
        return {snapshot,size:[w.canvas.width,w.canvas.height],eye:camera.position.toArray(),
          measures,drawByOwner,drawByKind,passes,drawn,counts,pixels:owners?pixels:undefined}
      }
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
    },{count:Number(repeats),byGroup:process.argv.includes('--groups'),owners:selected})
    const groups=Object.entries(report.drawByOwner)
    const landmarks=groups.filter(([,r])=>r.landmark)
    console.log(spot,report.size,JSON.stringify(report.measures),'landmarks',landmarks.length,
        landmarks.reduce((s,[,r])=>s+r.draws,0),landmarks.reduce((s,[,r])=>s+r.triangles,0))
    console.log('Largest',groups.sort((a,b)=>b[1].triangles-a[1].triangles).slice(0,7).map(([k,v])=>k+' '+v.triangles).join(', '))
    if(selected)console.log('Omitted draws',report.counts,'pixels with channel delta > 8',
      Object.fromEntries(Object.entries(report.pixels).map(([key,rows])=>[key,rows.map(r=>r.strong)])))
    records[spot]=report
    await writeFile('artifacts/'+name+'-'+spot+'-motion.png',Buffer.from(report.snapshot,'base64'))
    delete report.snapshot
    assert.deepEqual(errors,[])
  }
  await writeFile('artifacts/'+name+'-cost.json',JSON.stringify(records,null,2))
}finally{await browser.close()}
