/** Switch one policy on an unchanged campus frame: mirror program
 * sharing by default, distant building batches, or static surface inputs.
 * Check the raw reflectors as well as the display, including a repeat of
 * the control to identify nondeterministic fragments. Offline build only. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [tag='mirror',shots='bridgePhoto,sun@golden,fountain@night,library@rain',quality='medium',
  compare='programs',root='dist',width='960',height='640']=process.argv.slice(2)
assert(['programs','buildings','inputs'].includes(compare))
const {browser,page,errors}=await open({width:+width,height:+height,root,mobile:+width<600})
page.setDefaultTimeout(300000)
const rounds=Number(process.env.DRAW_ROUNDS||0)
assert(Number.isInteger(rounds)&&rounds>=0&&rounds<=6)
const measurements={}
try{
  for(const place of shots.split(',')){
    const [shot,weather='sunny']=place.split('@')
    await page.goto(entry+'?'+new URLSearchParams({shot,weather,quality}),{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>document.body.dataset.ready==='campus'&&!!window.profileScene)
    await page.waitForFunction(()=>{
      const m=window.__metrics()
      return m.frames&&!m.fast&&!m.flight&&!m.drawing&&!m.loading&&m.scale===1
    })
    const {images,...result}=await page.evaluate(({compare,rounds})=>{
      document.body.dataset.ready='probe'
      const w=window.profileScene
      const {renderer:r,camera,scene,water,cameraFrustum,mirrors,quality,weather,mat:{wet}}=w
      if(!w.software||!mirrors)throw Error('no shared programs')
      const gl=r.getContext(),programs=()=>r.info.programs.length
      const stamp=performance.now()*.001+30
      const sizes={},images={},draws=[]
      const geometry=compare!=='programs',buildings=compare==='buildings',inputs=compare==='inputs'
      const batch=w.staticBuildings?.select,stationary=w.stationary
      if(buildings&&!batch)throw Error('No building batches')
      if(inputs&&!stationary)throw Error('No stationary inputs')
      const saved=[],applied=[]
      if(inputs){
        const select=stationary.select
        stationary.select=function(...args){
          select.apply(this,args)
          applied.push(this.active.length)
        }
      }
      if(inputs)scene.traverse(o=>{
        if(o.userData.fixedSurface)saved.push([o,o.material,o.geometry,o.layers.mask,o.visible,...o.children])
      })
      function check(){
        if(stationary.active.length)throw Error('Lingering inputs')
        for(const [o,m,g,mask,shown,...children] of saved){
          if(o.material!==m||o.geometry!==g||o.layers.mask!==mask||o.visible!==shown||
             o.children.length!==children.length||children.some((v,i)=>v!==o.children[i]))
            throw Error('Unrestored object '+o.name)
        }
      }
      // Hold the ripple phase still for all four draws.
      water.advanceCrests=()=>{}
      function read(id,buffer){
        r.setRenderTarget(buffer)
        const width=buffer?.width??gl.drawingBufferWidth,height=buffer?.height??gl.drawingBufferHeight
        const hdr=buffer&&gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE)!==gl.UNSIGNED_BYTE
        const data=hdr?new Float32Array(width*height*4):new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,hdr?gl.FLOAT:gl.UNSIGNED_BYTE,data)
        sizes[id]=[width,height,data.BYTES_PER_ELEMENT]
        r.setRenderTarget(null)
        if(gl.getError()!==gl.NO_ERROR)throw Error('cannot read '+id)
        if(!data.some((v,i)=>i%4!==3&&v>0))throw Error('empty '+id)
        return data
      }
      function draw(t,use,label){
        const method=geometry||use?mirrors:undefined
        if(buildings)w.staticBuildings.select=use?batch:()=>{}
        if(inputs)w.stationary=use?stationary:undefined
        if(geometry){
          // First pair renews the shadow map, second pair reuses it.
          r.shadowMap.needsUpdate=!!label&&w.atmosphere.sun.castShadow
        }
        const result={}
        r.info.reset()
        r.setRenderTarget(null)
        if(weather==='rain'){
          wet.update(r,scene,camera,t,quality,true,true,false,method)
          if(!wet.size)throw Error('missing wet reflection')
          result.wet=read('wet',wet.target)
        }
        water.update(r,scene,camera,t,quality,true,cameraFrustum,false,false,method)
        if(water.reflectAmt.value>0)result.water=read('water',water.rt)
        if(inputs)check()
        if(!geometry&&!result.water&&!result.wet)throw Error('No mirrors in this view')
        if(mirrors.enabled.value)throw Error('reflection flag survived its draw')
        r.render(scene,camera)
        result.display=read('display',null)
        if(inputs)check()
        if(geometry){
          const map=w.atmosphere.sun.shadow.map
          if(label&&map&&w.atmosphere.sun.castShadow)result.shadow=read('shadow',map)
          if(w.staticBuildings.root.visible)throw Error('Building selection survived the camera')
          draws.push([r.info.render.calls,r.info.render.triangles])
        }
        if(label)images[label]=r.domElement.toDataURL('image/png').split(',')[1]
        return result
      }
      function diff(a,b){
        const rows={}
        for(const id in a){
          if(id==='shadow'&&!b.shadow)continue
          const x=a[id],y=b[id]
          if(!y||x.length!==y.length)throw Error('mismatched images')
          let n=0,sum=0,max=0,first
          for(let i=0;i<x.length;i++){
            if(x[i]===y[i])continue
            n++
            const d=Math.abs(x[i]-y[i])
            if(!Number.isFinite(d))throw Error('bad fragment')
            first??=[i,x[i],y[i]]
            max=Math.max(max,d);sum+=d
          }
          rows[id]={n,max,mean:sum/x.length,first}
        }
        return rows
      }
      const begin=programs(),a=draw(stamp,true,'shared'),afterShared=programs()
      const b=draw(stamp+2,false,'control'),afterControl=programs()
      const c=draw(stamp+4,false),d=draw(stamp+6,true)
      // Warm programs, unchanged pose and reused shadows. Included in
      // each interval: submission, drawing, and readback of all buffers.
      const timings=[]
      for(let i=0;i<rounds;i++){
        const ordering=i%2?[true,false,false,true]:[false,true,true,false]
        for(const use of ordering){
          const start=performance.now()
          const repeat=draw(stamp+8+2*timings.length,use)
          timings.push([use?1:0,performance.now()-start])
          for(const [id,v] of Object.entries(diff(c,repeat)))if(v.n)
            throw Error('timed '+id+' image changed')
        }
      }
      return {sizes,draws,timings,begin,checked:saved.length,applied,afterShared,afterControl,final:programs(),difference:diff(b,a),repeat:diff(b,c),
        second:diff(c,d),images}
    },{compare,rounds})
    measurements[place]=result
    for(const [name,image] of Object.entries(images))
      await writeFile('artifacts/'+tag+'-'+place+'-'+name+'.png',Buffer.from(image,'base64'))
    await writeFile('artifacts/'+tag+'-mirror.json',JSON.stringify(measurements,null,2))
    console.log(place,JSON.stringify(result))
    assert.deepEqual(errors,[])
  }
  for(const [name,result] of Object.entries(measurements)){
    if(compare==='inputs'){
      assert.ok(result.checked&&result.applied.some(n=>n>0),name+' has no paired surfaces')
      assert.deepEqual(result.draws[0],result.draws[1],name+' refresh')
      assert.deepEqual(result.draws[2],result.draws[3],name+' reuse')
    }
    if(compare==='buildings'){
      for(const [a,b] of [[0,1],[2,3]]){
        assert.equal(result.draws[a][1],result.draws[b][1],name+' triangles')
      }
      assert(result.draws[0][0]<=result.draws[1][0]&&result.draws[3][0]<=result.draws[2][0])
    }
    for(const [kind,v] of Object.entries(result.difference)){
      assert.equal(v.n,0,name+' '+kind+' initial difference')
      if(kind==='shadow')continue
      assert.equal(result.repeat[kind].n,0,name+' '+kind+' control changed')
      assert.equal(result.second[kind].n,0,name+' '+kind+' repeat difference')
    }
  }
}finally{await browser.close()}
