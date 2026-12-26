import assert from 'node:assert/strict'
import * as T from 'three'
import {Motion} from '../src/world/motion'
import {Materials,conditions} from '../src/world/materials'
import {lighting} from '../src/world/skyPresets'
import {skies} from '../src/core/types'
import type {Surface} from '../src/model/api'

/** Use the real material routing. No need to load the decorative maps to
 * check which shader is selected, or to draw on a GPU in the build job. */
export function checkMotionLights(){
  const env=conditions()
  const blank=new T.Texture(),empty=()=>new T.DataTexture()
  const m=new Materials(env,blank,blank,blank,empty,empty,empty,empty,
    {} as Materials['hall'],{} as Materials['libraryView'])
  m.texture=()=>blank
  const motion=new Motion(m,env.sun.value)
  const root=new T.Group()
  const cases:[string,Surface,string][]=[
    ['east-entrance','metal','entryLight'],['w604461378','stone','labLights'],
    ['west-court-8','metal','gateLights'],['market','metal','marketSpill'],
    ['homes-west','residenceTile','laneBounce'],['homes-west','plaster','laneBounce'],
    ['homes-east','wood','entranceSpill'],
    ['homes-west','metal','entranceSpill'],['homes-east','stone','entranceSpill'],
    ['w604433535','paving','entranceSpill'],['w599571305','metal','cafeLight'],
    ['w604436540','paving','hallBounce'],['w604461376','stone','officeLights'],
    ['long','lit','dawn*vec3(.94'],['long','foliage','bridgeLights'],['long','mosaic','bridgeLights'],
    ['w599647565','metal','doorSpill'],['shore-quay','metal','quayLights'],['','opal','night*vec3(2.35']
  ]
  // These also have a daylight treatment. Sharing the generic program
  // would drop the paving, metal glint, pier shadows or library courses.
  const always:[string,Surface,string][]=[
    ['homes-east','foliage','rgb=bedLight('],
    ['homes-east','residenceTile','rgb=galleryFinish('],
    ['homes-east','towerScreen','rgb=galleryFinish('],
    ['homes-east','eastGlass','rgb=galleryPane('],
    ['homes-east','eastPanel','texture2D(grating,serviceUV)'],
    ['long','paving','deckShade'],['long','metal','silverRail'],
    ['long','stone','pierLight'],['w599647565','stone','entryStone'],
    ['south','stone','dressedStone'],['south','metal','gateContact'],['south','glass','gatePane']
  ]
  const geo=new T.BoxGeometry()
  const item=(original:T.MeshStandardMaterial)=>{
    const mesh=new T.Mesh(geo,original)
    root.add(mesh)
    const shader=()=>{
      assert.ok(mesh.material instanceof T.ShaderMaterial)
      return mesh.material
    }
    return {mesh,original,shader}
  }
  const walls=[...cases,...always].map(([owner,key,fn])=>({...item(m.use(key,owner)),owner,key,fn}))
  assert.notEqual(m.use('foliage','homes-east'),m.use('foliage','jingxing'))
  assert.equal(m.use('foliage','plaza'),m.use('foliage','jingxing'))
  const basic=item(m.use('metal',''))
  const paving=item(m.floor('southPaving',-2))
  const court=item(m.floor('eastPaving',-5))
  const porch=item(m.floor('residencePaving',-5))
  let transitions=0
  for(const from of skies){
    const set=(weather:typeof skies[number])=>{
      env.night.value=lighting(weather,false).night
      env.dawn.value=+(weather==='dawn')
    }
    set(from)
    motion.set(root,true)
    for(const to of [from,...skies]){
      set(to)
      motion.lighting()
      const lit=to==='dusk'||to==='night'||to==='dawn'
      const generic=basic.shader()
      const apron=paving.shader()
      assert.ok(apron.fragmentShader.includes('rgb=southApron('))
      assert.ok(apron.fragmentShader.includes('rgb=southFinish('))
      assert.equal(apron.uniforms.gateGrain,undefined)
      assert.equal(apron.uniforms.entryMap.value,paving.original.map)
      for(const t of [court,porch]){
        const stone=t.shader()
        assert.equal(stone.uniforms.entryMap.value,t.original.map)
        assert.equal(stone.uniforms.entryUV.value,t.original.map!.matrix)
        assert.equal(stone.defines?.PAVING_COORDS,1)
        assert.ok(stone.vertexShader.includes('pavingUV=uv;'))
      }
      assert.equal(court.shader().defines?.EAST_PAVING,1)
      assert.equal(court.shader().defines?.ACES_RESPONSE,1)
      const before=walls.map(w=>w.shader().version)
      for(const [i,{owner,key,shader,fn}] of walls.entries()){
        const mat=shader()
        if(owner==='homes-east'&&(key==='residenceTile'||key==='towerScreen'))assert.equal(mat.uniforms.ceramic.value,blank)
        if(owner==='homes-east'&&key==='foliage'){
          assert.equal(mat.uniforms.leafMap.value,blank)
          assert.ok(mat.vertexShader.includes('serviceUV=uv;'))
        }
        if(key==='eastPanel'){
          assert.equal(mat.uniforms.grating.value,blank)
          assert.ok(mat.vertexShader.includes('serviceUV=uv;'))
        }
        const label=owner+'/'+key+' '+from+' to '+to
        if(owner==='homes-east'&&(key==='stone'||key==='residenceTile'||key==='towerScreen')){
          assert.ok(mat.lights&&mat.defines.FACADE_SHADOW===1,label)
          assert.ok(mat.uniforms.directionalShadowMatrix&&mat.uniforms.directionalShadowMap,label)
          assert.ok(mat.vertexShader.includes('validDepth=step('),label)
          assert.ok(mat.fragmentShader.includes('getShadow(directionalShadowMap[0]'),label)
        }else assert.ok(!mat.lights&&!mat.defines.FACADE_SHADOW,label)
        if(i>=cases.length||lit)assert.ok(mat.fragmentShader.includes(fn),label)
        else if(owner==='homes-east'&&key==='stone'){
          assert.ok(mat.fragmentShader.includes('rgb=roughFace(surfacePos,panel,sun)'),label)
          assert.ok(!mat.fragmentShader.includes(fn),label)
          assert.equal(mat.uniforms.facingStone.value,blank)
          assert.equal(mat.defines.ACES_RESPONSE,1)
          assert.ok(mat.vertexShader.includes('serviceUV=uv;'))
        }else {
          assert.equal(mat.fragmentShader,generic.fragmentShader,label)
          assert.equal(mat.vertexShader,generic.vertexShader,label)
          assert.deepEqual(mat.defines,generic.defines,label)
        }
        if(owner==='south'){
          assert.ok(!mat.fragmentShader.includes('rgb=southApron('),label)
          assert.equal(mat.uniforms.gateGrain?.value,key==='stone'?m.noise:undefined,label)
          assert.equal(mat.fragmentShader.includes('dressedStone'),key==='stone',label)
        }
        assert.equal(mat.uniforms.night,env.night)
        assert.equal(mat.uniforms.dawn,env.dawn)
      }
      motion.lighting()
      assert.deepEqual(walls.map(w=>w.shader().version),before)
      transitions++
    }
    motion.set(root,false)
    for(const {mesh,original} of [...walls,basic,paving,court,porch])assert.equal(mesh.material,original)
  }
  geo.dispose()
  console.log('Movement lighting',cases.length,'lamp variants,',always.length,'daytime treatments,',transitions,'states')
}
