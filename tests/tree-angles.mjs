/** Inspect the production tree cards as the eye rises above a tree.
 * Orthographic test stand, fixed wind phase, no ground, fog or buildings.
 * Compare the apparent silhouette against the preceding half-degree. */
import assert from 'node:assert/strict'
import {writeFile,readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'

const [tag='angles',mode='inspect',baseline]=process.argv.slice(2)
assert.ok(!process.env.CAMPUS_URL&&['compare','inspect'].includes(mode))
const bundle=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {Planting} from './src/world/planting'
    import {conditions} from './src/world/materials'
    import {loadMap} from './src/core/assets'
    import grove from './data/library-grove.json'
    import edge from './data/library-grove-edges.json'

    window.stand=async()=>{
      const [atlas,crowns,lake]=await Promise.all(
        ['trees','crowns','lake-trees'].map(name=>loadMap(name+'.webp',true)))
      const renderer=new T.WebGLRenderer({alpha:true,antialias:false,preserveDrawingBuffer:true})
      const N=10,stride=96,W=N*stride,H=stride
      renderer.setSize(W,H)
      renderer.toneMapping=T.ACESFilmicToneMapping
      renderer.toneMappingExposure=.965
      const env=conditions()
      env.clock.value=.36
      const plants=new Planting({env},atlas,crowns,{value:new T.Vector4()},undefined,()=>0)
      // Fixtures 0..7 use the original atlas. The last two check the
      // optional lakeside atlas at widths recorded for the real trees.
      const list=Array.from({length:N},(_,i)=>[614+16*i,-151,10,Math.min(7,i)])
      const group=plants.forest(list)
      if(group.children.length!==1)throw Error('Test stand straddles cells')
      const attr=group.children[0].geometry.attributes
      attr.stem.setW(8,8)
      attr.stem.setW(9,12)
      attr.profile.setY(8,grove.east[0][4])
      attr.profile.setY(9,edge.broadleaf.find(row=>row.length>4)[4])
      plants.lakeMap.value=lake
      const scene=new T.Scene()
      scene.add(group)
      const camera=new T.OrthographicCamera(-80,80,8,-8,.1,600)
      const target=new T.Vector3(686,5.3,-151)
      const gl=renderer.getContext()
      const frustum=new T.Frustum(),clip=new T.Matrix4()
      window.pitch=({fast,autumn,loaded})=>{
        env.autumn.value=+autumn
        plants.lakeReady.value=+loaded
        const rows=[],pictures={},limits={}
        let a=new Uint8Array(4*W*H),b=new Uint8Array(a.length)
        const steps=[-40,0,...Array.from({length:105},(_,i)=>40+i),178]
        for(const step of steps){
          const elevation=step*.5,t=elevation*Math.PI/180
          // Keep low and reflected eyes inside the near radius during
          // motion. Otherwise the streaming pass thins this test stand.
          const distance=elevation<=0?200:310
          camera.position.set(0,distance*Math.sin(t),distance*Math.cos(t)).add(target)
          camera.lookAt(target)
          camera.updateMatrixWorld(true)
          frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
          plants.cull(camera,frustum,H,fast)
          renderer.render(scene,camera)
          if(renderer.info.render.triangles!==2*N)throw Error('Missing tree')
          gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,b)
          if(gl.getError()!==gl.NO_ERROR)throw Error('Readback failed')
          if(step<=40||step>=144){
            limits[elevation]=renderer.domElement.toDataURL().split(',')[1]
            if(step<40||step>144)continue
          }
          if(!fast&&loaded&&!autumn&&[20,32,40,41,42,43,44,45,46,53,63,72].includes(elevation)){
            pictures[elevation]=renderer.domElement.toDataURL().split(',')[1]
          }
          const samples=[]
          for(let k=0;k<N;k++){
            let visible=0,area=0,changed=0,diff=0,green=0,cy=0
            for(let y=0;y<H;y++)for(let x=k*stride;x<(k+1)*stride;x++){
              const i=(W*y+x)*4,prior=a[i+3]>0,now=b[i+3]>0
              if(!prior&&!now)continue
              area++
              if(prior!==now)changed++
              if(now){visible++;cy+=y;green+=b[i+1]}
              diff+=Math.abs(b[i]-a[i])+Math.abs(b[i+1]-a[i+1])+Math.abs(b[i+2]-a[i+2])
            }
            samples.push({visible,cy:cy/visible,green:green/visible,
              changed:step===40?0:changed/area,channels:step===40?0:diff/(3*area)})
          }
          rows.push({elevation,samples})
          const temp=a;a=b;b=temp
        }
        return {rows,pictures,limits}
      }
    }
  `},platform:'browser',write:false,bundle:true,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {browser,page,errors}=await open({width:960,height:192,root:'public'})
try{
  await page.route(entry+'trees.html',route=>route.fulfill({body:'<!doctype html><body></body>',contentType:'text/html'}))
  await page.goto(entry+'trees.html')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  await page.evaluate(()=>window.stand())
  for(const [name,fast,autumn,loaded] of [
    ['still',false,false,true],['pan',true,false,true],
    ['autumn',false,true,true],['unloaded',true,false,false]
  ]){
    const {rows,pictures,limits}=await page.evaluate(p=>window.pitch(p),{fast,autumn,loaded})
    const ends=Object.fromEntries(Object.entries(limits).map(([degree,png])=>
      [degree,createHash('sha256').update(Buffer.from(png,'base64')).digest('hex')]))
    const suffix='-'+name+'-limits.json'
    await writeFile('artifacts/'+tag+suffix,JSON.stringify(ends))
    if(baseline)assert.deepEqual(ends,JSON.parse(await readFile('artifacts/'+baseline+suffix,'utf8')),name+' ends')
    for(const [angle,png] of Object.entries(pictures))
      await writeFile('artifacts/'+tag+'-'+angle+'.png',Buffer.from(png,'base64'))
    await writeFile('artifacts/'+tag+'-'+name+'.json',JSON.stringify(rows))
    assert.equal(rows.length,105)
    const peaks=rows[0].samples.map((_,k)=>{
      const list=rows.map(r=>r.samples[k])
      assert.ok(list.every(a=>a.visible>100&&Number.isFinite(a.cy)))
      return Math.max(...list.map(a=>a.changed))
    })
    console.log(name,'peak changed silhouette %',peaks.map(x=>(100*x).toFixed(1)).join(' '))
    if(mode==='compare'){
      assert.ok(Math.max(...peaks)<.20,'discontinuous crown')
      for(const [i,r] of rows.entries())for(const [k,s] of r.samples.entries()){
        if(i)assert.ok(Math.abs(s.cy-rows[i-1].samples[k].cy)<2,'height jump')
        assert.ok(s.channels<20,'sudden hue or coverage change')
      }
    }
  }
  assert.deepEqual(errors,[])
} finally {await browser.close()}
