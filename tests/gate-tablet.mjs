/** Compare each visible carving against its own unlettered stone substrate.
 * Draw the two gate meshes, their real sign textures and motion target in
 * isolation. Rain streaks and the sky cannot contaminate the measurements. */
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL,'Local material comparison only')
const tag=process.argv[2]||'gate-tablet'
const quick=process.argv.includes('--quick')
const skies=quick?['night']:['sunny','afternoon','dawn','golden','overcast','rain','dusk','night']
const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {loadMap} from './src/core/assets'
  import {frameView} from './src/core/views'
  import {Materials,conditions} from './src/world/materials'
  import {Motion,MotionTarget} from './src/world/motion'
  import {Atmosphere} from './src/world/atmosphere'
  import {Batch} from './src/model/batch'
  import {eastGate,gateFrame} from './src/model/axial'
  const mean=a=>a.reduce((s,v)=>s+v,0)/a.length
  function measure(stone,letters,cells){
    const Y=(p,i)=>.213*p[i]+.715*p[i+1]+.072*p[i+2]
    const values=cells.map(cell=>{
      const delta=cell.map(i=>Y(letters,i)-Y(stone,i)).sort((a,b)=>a-b)
      const cover=delta.filter(v=>Math.abs(v)>1).length/delta.length
      return {cover,base:mean(cell.map(i=>Y(stone,i))),p90:delta[Math.floor(.9*delta.length)],
        p10:delta[Math.floor(.1*delta.length)],abs:mean(delta.map(Math.abs))}
    })
    const stat=(key,fn=mean)=>+fn(values.map(v=>v[key])).toFixed(2)
    const min=a=>Math.min(...a),max=a=>Math.max(...a)
    return {base:stat('base'),abs:stat('abs'),least:stat('abs',min),area:stat('cover',min),
      dark:stat('p10'),bright:stat('p90'),peak:stat('p90',max)}
  }
  function columns(camera,plane,w,h){
    const {width,height}=plane.geometry.parameters
    const inverse=plane.matrixWorld.clone().invert()
    const corners=Array.from({length:4},(_,i)=>plane.localToWorld(new T.Vector3(
      ((i&1)?.5:-.5)*width,((i&2)?.5:-.5)*height,0)).project(camera))
    const xs=corners.map(q=>w*(q.x+1)/2),ys=corners.map(q=>h*(q.y+1)/2)
    if(Math.min(...xs)<1||Math.min(...ys)<1||Math.max(...xs)>=w||Math.max(...ys)>=h)throw Error('Plaque out of view')
    const ray=new T.Raycaster(),v=new T.Vector2(),p=new T.Vector3()
    const cells=Array.from({length:6},()=>[])
    for(let y=Math.floor(Math.min(...ys));y<Math.max(...ys);y++){
      for(let x=Math.floor(Math.min(...xs));x<Math.max(...xs);x++){
        ray.setFromCamera(v.set((x+.5)*2/w-1,(y+.5)*2/h-1),camera)
        const r=ray.ray.applyMatrix4(inverse)
        r.at(-r.origin.z/r.direction.z,p)
        if(Math.abs(p.x)>=width*.5||Math.abs(p.y)>=height*.5)continue
        cells[Math.floor((p.x/width+.5)*6)].push(4*(x+w*y))
      }
    }
    if(cells.some(c=>c.length<25))throw Error('Character too small')
    return cells
  }
  window.testTablet=async(skies)=>{
    const [ground,trees]=await Promise.all([loadMap('ground.webp'),loadMap('trees.webp',true)])
    const env=conditions(),m=new Materials(env,ground,trees,trees)
    const scene=new T.Scene(),r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    r.toneMapping=T.ACESFilmicToneMapping
    const air=new Atmosphere(scene,m,r),motion=new Motion(m,env.sun.value),target=new MotionTarget()
    air.sky.visible=false
    const rows=[],photos=[],gl=r.getContext()
    const expected=new T.Vector3(...gateFrame.p(0,9.6,2.36))
    // A second set of signs uses the ordinary printed/illuminated path.
    // Check the original uniform response over each weather transition.
    const samples=new Batch(m),levels=[0,.278,.46,.69,.84]
    for(const lamp of levels)samples.sign('门',[0,1,0],1,1,0,0xffffff,'serif',0,lamp)
    const checkSigns=cam=>{
      const n=env.night.value
      const ambient=env.twilight.value>.5?[.184,.13,.116]:[.058,.059,.088].map(v=>1-n+n*v)
      samples.root.children.forEach(({material},i)=>{
        material.onBeforeRender(r,scene,cam)
        const values=material.color.toArray()
        ambient.forEach((base,j)=>{
          const expected=base+levels[i]*n*[1,.83,.62][j]
          if(Math.abs(values[j]-expected)>1e-6)throw Error('Printed sign response '+[i,j,values[j],expected])
        })
      })
    }
    const roots=[false,true].map(fast=>{
      const b=new Batch(m)
      eastGate(b,!fast)
      const gate=b.build('east')
      scene.add(gate)
      gate.updateMatrixWorld(true)
      const signs=gate.children.filter(el=>el.position.distanceTo(expected)<.001&&el.material?.userData.local)
      if(signs.length!==1)throw Error('Expected one inscription per mesh')
      return {gate,sign:signs[0],fast}
    })
    for(const [name,id,w,h,tier] of [
      ['wide','gate',1136,720,'low'],['tall','gate',390,844,'medium'],
      ['close','gatePanel',960,640,'medium'],['phone','gatePanel',390,844,'medium']
    ]){
      if(tier!=='low'&&!m.detailed)await m.detail(()=>{})
      r.setSize(w,h)
      const view=frameView(id,w/h,h),cam=new T.PerspectiveCamera(view.fov,w/h,.13,4700)
      const focus=new T.Vector3(...view.aim)
      cam.position.fromArray(view.eye)
      cam.lookAt(focus)
      cam.updateMatrixWorld()
      const cells=columns(cam,roots[0].sign,w,h)
      for(const {gate,sign,fast} of roots){
        for(const item of roots)item.gate.visible=item.gate===gate
        cam.layers.set(0)
        cam.layers.enable(fast?2:1)
        for(const weather of name==='close'?skies:skies.filter(a=>a==='dusk'||a==='night')){
          air.set(weather)
          checkSigns(cam)
          air.rain.visible=false
          air.tick(cam,focus,cam.position.distanceTo(focus),tier,fast)
          motion.set(gate,fast)
          const draw=visible=>{
            sign.visible=visible
            if(fast)target.draw(r,scene,cam)
            else r.render(scene,cam)
            const pixels=new Uint8Array(w*h*4)
            gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
            if(gl.getError())throw Error('Gate draw failed')
            return pixels
          }
          const stone=draw(false),letters=draw(true)
          const stats=measure(stone,letters,cells)
          rows.push({name,fast,weather,...stats})
          if(weather==='night'||name==='close')
            photos.push([name+'-'+weather+(fast?'-moving':''),r.domElement.toDataURL().split(',')[1]])
        }
      }
    }
    return {rows,photos}
  }
`},bundle:true,write:false,platform:'browser',define:{'import.meta.env.BASE_URL':JSON.stringify('./')}})
const {browser,page,errors}=await open({root:'public'})
try{
  const url=entry+'gate-tablet.html'
  await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(url)
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const {rows,photos}=await page.evaluate(skies=>window.testTablet(skies),skies)
  console.table(rows)
  for(const [key,bytes] of photos)await writeFile('artifacts/'+tag+'-'+key+'.png',Buffer.from(bytes,'base64'))
  assert.deepEqual(errors,[])
  assert.equal(rows.length,quick?8:28)
  for(const row of rows){
    const match=rows.find(other=>other.name===row.name&&other.weather===row.weather&&!other.fast)
    assert.ok(row.area>.13&&row.least>2,JSON.stringify(row))
    if(row.weather==='dusk'){
      assert.ok(row.base<27&&row.abs<10,JSON.stringify(row))
      continue
    }
    // Unlit stone has to remain visible without reading like a lamp.
    assert.ok(row.abs>7&&row.abs<20&&row.bright<60,JSON.stringify(row))
    assert.ok(Math.abs(row.abs-match.abs)<4,JSON.stringify({row,match}))
    if(row.weather==='night'){
      assert.ok(row.base>11&&row.base<21&&row.least>5,JSON.stringify(row))
      assert.ok(Math.abs(row.base-match.base)<1.5&&Math.abs(row.abs-match.abs)<2.6,JSON.stringify({row,match}))
    }
  }
}finally{await browser.close()}
