/** Compare two VITE_PROFILE=1 bundles on an identical input path.
 * Run in the candidate archive. Both roots are local. Only one renderer
 * submits frames at a time. Readback timings include the driver queue.
 * node tests/pair-path.mjs ../old/diagnostic sample desktop 8 6 home
 * Optional --walk uses W and starts in first person instead of aerial.
 * Use --control only to measure variability between two independent
 * launches of the very same local bundle. No RGB tolerances are added.
 * --cull-empty checks every changed draw count against observed zero-index
 * calls during readback. Keep --exact for identical submission counts.
 */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {open,entry,viewTimeout} from './browser.mjs'

const [base,name='path',device='desktop',length='8',blocks='6',view='home']=process.argv.slice(2)
const root=process.argv.find(s=>s.startsWith('--root='))?.slice(7)||'dist'
const walk=process.argv.includes('--walk'),mobile=device==='mobile'
const [shot,weather='sunny']=view.split('@')
const n=Number(length),pairs=Number(blocks)
const control=process.argv.includes('--control')
const cull=process.argv.includes('--cull-empty')
assert(base&&!process.env.CAMPUS_URL)
assert.equal(resolve(base)===resolve(root),control,'Use --control only when both roots are the same')
assert.ok(['desktop','mobile'].includes(device)&&/^[\w-]+$/.test(name))
assert.ok(Number.isInteger(n)&&n%4===0&&n>=4&&n<=48)
assert.ok(Number.isInteger(pairs)&&pairs%2===0&&pairs>=2&&pairs<=20)
const viewport=mobile?{width:390,height:844,mobile,deviceScaleFactor:2}:{width:1280,height:800}
const clients=[],paths=[],first=[],timings=[[],[]],pixels=[]
const query=new URLSearchParams({quality:'medium',weather,shot})
if(walk)query.set('mode','walk')
try{
  for(const dir of [base,root]){
    const client=await open({...viewport,root:dir})
    clients.push(client)
    const {page}=client
    page.setDefaultTimeout(viewTimeout(130000))
    await page.goto(entry+'?'+query,{waitUntil:'domcontentloaded'})
    await page.waitForSelector('body[data-ready=campus]')
    await page.waitForSelector('#loader',{state:'hidden'})
    await page.waitForFunction(()=>{
      const m=window.__metrics()
      return m.frames>1&&!m.fast&&!m.loading&&!m.drawing&&!m.flight&&m.scale===1
    })
    paths.push(await page.evaluate(({n,walk})=>{
      document.body.dataset.ready='probe'
      const w=window.profileScene,nav=window.profileNav
      if(!w?.software||nav.mode!==(walk?'walk':'aerial'))throw Error('Expected diagnostic software view')
      const {camera,renderer:r,canvas}=w,gl=r.getContext(),fence=new Uint8Array(4)
      const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,fence)
      sync()
      const start=camera.position.clone(),poses=[]
      // Start both inputs on the same clock. The walk integrator is
      // keyed by milliseconds and updates independently of orbit time.
      const inputStart=512
      // Two separate short-wave clocks advance in capped increments.
      // Align the cached lake reflection as well as the main world time.
      // This is outside the timing blocks and keeps reflection reuse on.
      const {water}=w
      const before=[w.clock,w.env.clock.value,water.crestTime.value,water.shoreTime.value]
      w.clock=w.env.clock.value=2
      water.crestTime.value=.4
      water.shoreTime.value=.22
      water.lastCrest=inputStart
      water.update(r,w.scene,camera,inputStart,w.quality,true,w.cameraFrustum,false,false,w.mirrors)
      sync()
      nav.last=inputStart
      if(walk)nav.walkTime=inputStart*1000
      const key=walk?'KeyW':'ArrowRight'
      nav.keys.add(key)
      for(let i=0;i<n;i++){
        nav.tick(inputStart+.16*(i+1))
        poses.push({eye:camera.position.clone(),focus:nav.focus.clone(),q:camera.quaternion.clone()})
      }
      nav.keys.delete(key)
      let t=inputStart+n*.16
      window.follow=(read=false,audit=false)=>{
        const times=[],frames=[],shots=[],mirror=[],empty=[]
        const direct=r.renderBufferDirect
        let zero=0
        // Installed only for the final untimed readback block. Measure
        // actual calls, not every visit to renderBufferDirect.
        if(audit)r.renderBufferDirect=function(camera,scene,geo,mat,obj,group){
          const before=r.info.render.calls
          const result=direct.call(this,camera,scene,geo,mat,obj,group)
          if(geo.drawRange.count===0)zero+=r.info.render.calls-before
          return result
        }
        const initial=r.info.programs.length
        w.clock=w.env.clock.value=2
        w.actorAt=w.lastRender=w.stageAt=water.lastCrest=t
        water.crestTime.value=.4
        water.shoreTime.value=.22
        sync()
        for(let j=0;j<n;j+=4){
          const from=performance.now()
          for(let i=j;i<j+4;i++){
            const pose=poses[i]
            camera.position.copy(pose.eye)
            camera.quaternion.copy(pose.q)
            nav.focus.copy(pose.focus)
            zero=0
            if(!w.render(t+=.16,nav.focus,true)||!w.fast)throw Error('Expected moving submission')
            const {calls,triangles}=r.info.render
            frames.push([calls,triangles])
            mirror.push(water.reflectAmt.value)
            if(read){
              if(audit)empty.push(zero)
              const buf=new Uint8Array(canvas.width*canvas.height*4)
              gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,buf)
              shots.push(buf.toBase64())
            }
          }
          sync()
          times.push(performance.now()-from)
        }
        if(gl.getError()!==gl.NO_ERROR)throw Error('Invalid GL state')
        const programs=r.info.programs.length,links=programs-initial
        const ms=times.reduce((x,y)=>x+y)/n
        if(audit)r.renderBufferDirect=direct
        return {ms,times,frames,mirror,programs,links,size:[canvas.width,canvas.height],shots,empty}
      }
      return {before,distance:start.distanceTo(poses.at(-1).eye),
        poses:poses.map(p=>[...p.eye.toArray(),...p.focus.toArray(),...p.q.toArray()])}
    },{n,walk}))
    assert.ok(paths.at(-1).distance>n*(walk ? .025 : 4),'Stationary or blocked route')
    const cold=await page.evaluate(()=>window.follow())
    first.push(cold)
    console.log(control?'control '+clients.length:dir===base?'old':'new',paths.at(-1).distance.toFixed(1),'m',cold.size,
      cold.ms.toFixed(1),'ms, first links',cold.links,'programs',cold.programs)
  }
  const [a,b]=paths
  assert.deepEqual(a.poses,b.poses)
  assert.deepEqual(first[0].mirror,first[1].mirror)
  assert.deepEqual(first[0].size,first[1].size)
  for(let k=0;k<pairs;k++){
    for(const i of k%2?[1,0]:[0,1]){
      const row=await clients[i].page.evaluate(()=>window.follow())
      timings[i].push(row)
    }
    console.log(k+1,...timings.map(data=>data.at(-1).ms.toFixed(1)))
  }
  // Readbacks of complete images stay out of the timed blocks. One pass
  // draws all poses in order so that water and mirrors keep their history.
  const frames=[]
  for(const {page,errors} of clients){
    frames.push(await page.evaluate(audit=>window.follow(true,audit),cull))
    assert.deepEqual(errors,[])
  }
  const [width,height]=first[0].size
  for(let i=0;i<n;i++){
    const [ref,test]=frames.map(d=>Buffer.from(d.shots[i],'base64'))
    assert.equal(ref.length,width*height*4)
    assert.equal(ref.length,test.length)
    let changed=0,visible=0,peak=0,sum=0,nonzero=0
    // The GPU returns rows from the bottom. Report the changed area
    // from the top left so it can be located in a normal screenshot.
    const samples=[]
    let x0=width,x1=-1,y0=height,y1=-1
    for(let j=0;j<ref.length;j+=4){
      const d=Math.max(Math.abs(ref[j]-test[j]),Math.abs(ref[j+1]-test[j+1]),Math.abs(ref[j+2]-test[j+2]))
      if(ref[j]+ref[j+1]+ref[j+2]>16)nonzero++
      if(d){
        changed++
        const x=j/4%width,y=height-1-Math.floor(j/4/width)
        x0=Math.min(x0,x);x1=Math.max(x1,x)
        y0=Math.min(y0,y);y1=Math.max(y1,y)
        if(samples.length<8||d>peak){
          if(samples.length===8)samples.pop()
          samples.push([x,y,...ref.subarray(j,j+3),...test.subarray(j,j+3)])
        }
      }
      if(d>3)visible++
      peak=Math.max(peak,d)
      sum+=d
    }
    assert.ok(nonzero>width*height*.1,'Empty reference buffer')
    const bounds=changed?[x0,y0,x1,y1]:undefined
    pixels.push({i,changed,visible,peak,sum,bounds,samples})
  }
  const series=timings.map(rows=>rows.map(row=>row.ms))
  const medians=series.map(values=>{
    const sorted=values.toSorted((x,y)=>x-y)
    return (sorted[pairs/2-1]+sorted[pairs/2])/2
  })
  const wins=series[1].filter((v,i)=>v<series[0][i]).length
  const report={control,viewport,shot,weather,walk,pairs,n,path:a,originalTimes:paths.map(p=>p.before),first,timings,medians,wins,pixels,
    ...(cull?{audit:frames.map(({frames,empty})=>({frames,empty}))}:{})}
  await writeFile('artifacts/'+name+'.json',JSON.stringify(report,null,2))
  console.log('Median ms',...medians.map(v=>v.toFixed(1)),wins,'of',pairs,'faster')
  console.log('Pixels changed',pixels.map(r=>r.changed),'above 3',pixels.map(r=>r.visible),'peak',Math.max(...pixels.map(r=>r.peak)))
  if(cull){
    const [old,now]=report.audit
    console.log('Zero-index calls',old.empty,now.empty)
    assert.ok(pixels.every(row=>!row.changed),'Rendered pixels differ')
    assert.equal(old.empty.length,n)
    assert.equal(now.empty.length,n)
    assert.ok(old.empty.some((v,i)=>v>now.empty[i]),'No empty draw was culled')
    for(let i=0;i<n;i++){
      const delta=old.empty[i]-now.empty[i]
      assert.ok(delta>=0)
      assert.equal(old.frames[i][0]-now.frames[i][0],delta,'Unexpected draw count')
      assert.equal(old.frames[i][1],now.frames[i][1],'Triangle count changed')
    }
    for(const [a,b] of [[first[0],first[1]],[frames[0],frames[1]],...timings[0].map((a,i)=>[a,timings[1][i]])]){
      assert.deepEqual(a.mirror,b.mirror)
      assert.deepEqual(a.frames.map(f=>f[1]),b.frames.map(f=>f[1]))
      assert.ok(a.frames.every((f,i)=>f[0]>=b.frames[i][0]))
    }
  }
  if(process.argv.includes('--exact')){
    assert.ok(pixels.every(row=>!row.changed),'Rendered pixels differ')
    for(let i=0;i<pairs;i++){
      assert.deepEqual(timings[0][i].frames,timings[1][i].frames)
      assert.deepEqual(timings[0][i].mirror,timings[1][i].mirror)
    }
  }
}finally{
  for(const {browser} of clients)await browser.close()
}
