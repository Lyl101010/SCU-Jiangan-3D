/** Local diagnostic with a VITE_PROFILE build. Use the actual motion target
 * in a single page. Keep time still and compare all channels *before* the
 * screen filter. Timings include the final screen pass and a readback fence. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [tag='centres',root='diagnostic',list='home,walk,overview,gymPass,gate,qimingGarden,trackTurn,bridgePhoto',device='desktop',rounds='0',quality='medium',weather='sunny']=process.argv.slice(2)
const mobile=device==='mobile',fronds=process.argv.includes('--fronds')
const arrival=process.argv.includes('--arrival'),paving=process.argv.includes('--paving')
const patch=process.argv.includes('--patch')
if(paving||patch)assert(!fronds&&!(paving&&patch),'measure one independent option at a time')
if(arrival)assert(!fronds&&quality!=='high','use the low or medium aerial opening')
const {page,browser,errors}=await open({root,...(mobile?{width:390,height:844,mobile}:{width:1280,height:800})})
try{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'profileScene',{configurable:true,set(world){
      Object.defineProperty(window,'profileScene',{value:world})
      world.measurePrime=world.prime.bind(world)
      world.prime=()=>new Promise(()=>{window.measuring=true})
    }})
  })
  await page.goto(entry+'?quality='+quality+'&weather='+weather)
  await page.waitForFunction(()=>window.measuring&&!window.profileScene.outside,null,{timeout:175000})
  const report={}
  for(const name of list.split(',')){
    const run=await page.evaluate(async({name,rounds,fronds,arrival,paving,patch})=>{
      const w=window.profileScene,nav=window.profileNav
      const {camera,renderer}=w
      if(!w.software)throw Error('Require software motion target')
      const gl=renderer.getContext()
      const tick=performance.now()*.001
      w.frames=Math.max(w.frames,1)
      nav.mode='aerial'
      nav.start(name==='walk'?'home':name)
      if(name==='walk')nav.walkHere(true)
      else if(nav.preset!==name)throw Error('unknown '+name)
      if(arrival){
        if(camera.position.y<48||camera.fov<32)throw Error('expected high aerial camera')
        await w.measurePrime(false)
        if(w.stagedStart!=='aerial')throw Error('expected aerial opening')
      }
      const x=camera.position.x
      function paint(offset=0){
        // Reuse the same whole opening target and freeze the scene clock.
        if(arrival)w.frames=0
        w.lastActive=tick
        camera.position.x=x+offset
        if(!w.render(tick,nav.focus,true)||!w.fast)throw Error('expected moving frame')
      }
      paint(.014)
      const buf=w.target.buffer,{width,height}=buf
      if(buf.samples!==0||width!==w.canvas.width||height!==w.canvas.height)throw Error('Unexpected target')
      if(arrival&&w.frames!==1)throw Error('expected first frame')
      const prepare=w.coverage.prepare
      // --fronds compares only the two moving leaf meshes with their
      // ordinary untrimmed versions. Keep all other clipping active.
      const small=w.surfaces.small
      if(paving&&!small?.length)throw Error('No small paving surfaces')
      const original=w.clipping.groups
      const leaves=fronds?original.flatMap(g=>g.items.filter(i=>i.mesh.userData.motionFronds)):[]
      const baseline=fronds?original.map(g=>({...g,items:g.items.filter(i=>!i.mesh.userData.motionFronds)})):[]
      if(fronds&&!leaves.length)throw Error('Missing packed leaves')
      const touchesPatch=w.coverage.touchesPatch
      if(patch&&!touchesPatch)throw Error('No small patch test')
      const select=active=>{
        if(patch){
          // Keep the original projected gap check on small paved areas.
          // The old landmark code always kept the small planted strips.
          w.coverage.touchesPatch=active?touchesPatch:function(f,g){
            return original.some(group=>group.items.some(i=>i.patch&&i.mesh.geometry===g))||
              this.touches(g.index.array,g.attributes.position.array)
          }
          return
        }
        if(paving){w.surfaces.small=active?small:[];return}
        if(!fronds){w.coverage.prepare=active?prepare:()=>undefined;return}
        if(!active)for(const {mesh,selection} of leaves){
          selection?.restore()
          mesh.visible=true
        }
        w.clipping.groups=active?original:baseline
      }
      const pixels=(active,offset)=>{
        select(active)
        paint(offset)
        const {calls,triangles}=renderer.info.render
        const array=new Uint8Array(width*height*4)
        renderer.setRenderTarget(buf)
        try{gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,array)}
        finally{renderer.setRenderTarget(null)}
        if(gl.getError()!==gl.NO_ERROR||!array.some((a,i)=>i%4!==3&&a))throw Error('Empty or failed motion pass')
        return {calls,triangles,array,hidden:paving||patch?w.surfaces.hidden.map(o=>o.name):undefined,far:w.distant.mesh.geometry.drawRange.count/3}
      }
      const difference=(a,b)=>{
        let changed=0,delta=0
        for(let i=0;i<a.array.length;i++){
          const e=Math.abs(a.array[i]-b.array[i])
          if(e){changed++;delta=Math.max(delta,e)}
        }
        return {changed,delta}
      }
      const raw=[],times=[]
      try{
        for(const offset of (arrival?[0,.014,-.09]:[.014,-.09])){
          const a=pixels(false,offset),b=pixels(true,offset),c=pixels(false,offset)
          raw.push({offset,far:[a.far,b.far,c.far],triangles:[a.triangles,b.triangles,c.triangles],calls:[a.calls,b.calls,c.calls],
            hidden:b.hidden,filtered:difference(a,b),restored:difference(a,c)})
        }
        const marker=new Uint8Array(4)
        const fence=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,marker)
        fence()
        for(let j=0;j<rounds;j++){
          for(const active of (j%2?[true,false,false,true]:[false,true,true,false])){
            select(active)
            const start=performance.now()
            paint(.014);paint(-.09)
            fence()
            times.push({active,ms:(performance.now()-start)/2})
          }
        }
        // Re-enter the ordinary static path after the last trimmed frame.
        select(true);paint(.014)
        w.motionDetail(false)
        if((paving||patch)&&(w.surfaces.hidden.length||small.some(p=>!p.mesh.visible)))throw Error('Pavement restoration failed')
        let restored=0,landmarkCopies=0
        const inspect=stream=>{
          const {target,source}=stream
          if(source.length!==target.array.length||source.some((x,i)=>x!==target.array[i]))throw Error('Buffer restoration failed')
          restored++
        }
        for(const piece of w.surfaces.pieces)inspect(piece.stream)
        for(const group of w.clipping.groups)for(const {mesh,selection:s,patch:isPatch} of group.items){
          if(isPatch&&!mesh.visible)throw Error('Planted strip restoration failed')
          if(!s)continue
          if(!mesh.visible)throw Error('Visibility not restored')
          if(s.stream){
            inspect(s.stream)
            if(mesh.geometry.drawRange.count!==Infinity)throw Error('Truncated surface')
            landmarkCopies+=s.stream.source.byteLength+s.runs.bounds.byteLength
          }else{
            inspect(s.transforms);inspect(s.tints)
            if(mesh.count!==s.source.length/16)throw Error('Truncated boxes')
            landmarkCopies+=s.source.byteLength+s.tints.source.byteLength+s.bounds.byteLength
          }
        }
        return {size:[width,height],scratch:w.coverage.codes.byteLength+w.coverage.stamps.byteLength,
          landmarkCopies,restored,raw,times}
      }finally{select(true)}
    },{name,rounds:+rounds,fronds,arrival,paving,patch})
    report[name]=run
    await writeFile('artifacts/'+tag+'.json',JSON.stringify(report,null,2))
    const median=active=>{
      const t=run.times.filter(s=>s.active===active).map(s=>s.ms).sort((a,b)=>a-b)
      return t.length?((t[t.length/2]+t[t.length/2-1])/2).toFixed(2):'-'
    }
    console.log(name,run.size.join('x'),run.raw[0].triangles.join(' / '),'differences',
      run.raw.map(r=>r.filtered.changed+'+'+r.restored.changed).join(','),median(false),median(true))
    for(const r of run.raw){
      assert.equal(r.filtered.changed,0,'motion pixels')
      assert.equal(r.restored.changed,0,'restoration')
      assert.equal(r.triangles[0],r.triangles[2])
      if(fronds||paving||patch)assert.equal(r.far[0],r.far[1],'changed distant buildings')
      else if(r.far[0]<6000)assert.equal(r.triangles[0],r.triangles[1],'near-view bypass')
      assert(r.triangles[1]<=r.triangles[0])
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
