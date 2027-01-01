/** Exercise both sides of the card / close tree handoff without WebGL.
 * Read the production branch shapes, omit the texture pixels only. */
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import * as T from 'three'

await build({
  stdin:{contents:`
    export { Grove } from './src/world/grove'
    export { Planting, plantRoots, westEntryRoot } from './src/world/planting'
    export { avenueTree } from './src/model/qimingWalkPlan'
    export { views } from './src/core/views'
  `,resolveDir:process.cwd()},
  platform:'node',format:'esm',bundle:true,external:['three'],outfile:'artifacts/west-grove.mjs',
  plugins:[{name:'local-tree-data',setup(hooks){
    hooks.onLoad({filter:/core[/]assets[.]ts$/},()=>({contents:`
      import {readFileSync} from 'node:fs'
      export async function loadData(file){
        if(file!=='boughs.json')throw Error(file)
        return JSON.parse(readFileSync('public/data/'+file,'utf8'))
      }
      export const loadMap=async ()=>({})
    `}))
  }}]
})
const {Grove,Planting,plantRoots,westEntryRoot,avenueTree,views}=await import('../artifacts/west-grove.mjs')
const read=name=>JSON.parse(readFileSync('public/data/'+name+'.json','utf8'))
const base=plantRoots(read('layout')),trees=read('canopy')
assert.deepEqual(westEntryRoot,[-738.3,524.3])
const [x,z]=westEntryRoot
const tree=trees.find(t=>t[0]===x&&t[1]===z)
const avenue=trees.find(([a,b])=>avenueTree(a,b))
assert(tree&&avenue)
const atlas=new T.Texture(),mat={env:{},noise:atlas}
const grove=new Grove(mat,trees,base)
const cards=new Planting(mat,atlas,atlas,grove.region,undefined,base)
const batch=cards.make([tree,[x-.5,z,7.1,4],avenue])
const stem=batch.geometry.attributes.stem
assert.deepEqual([0,1,2].map(i=>stem.getW(i)),[-3,4,4])
const scene=new T.Scene(),cam=new T.PerspectiveCamera()
scene.add(grove.root,grove.walking)
const show=(a,b,fast=true,level='medium')=>{
  cam.position.set(a,1.715,b)
  grove.tick(cam,level,fast,()=>{})
  const values=[]
  scene.traverseVisible(m=>{
    if(!m.isInstancedMesh)return
    const matrix=new T.Matrix4(),color=new T.Color()
    for(let i=0;i<m.count;i++){
      m.getMatrixAt(i,matrix)
      if(Math.abs(matrix.elements[12]-x)>.001||Math.abs(matrix.elements[14]-z)>.001)continue
      m.getColorAt(i,color)
      values.push([m.geometry.uuid,...matrix.elements,...color.toArray()])
    }
  })
  return values
}
const [a,,b]=views.westEightPhoto.eye
assert.equal(show(a,b).length,0)
assert.equal(grove.region.value.w,0,'before branch data use the tree card')
await grove.prepare(()=>{})
const stopped=show(a,b,false)
assert.equal(stopped.length,2,'one trunk and one crown')
assert.deepEqual(show(a,b),stopped)
assert.equal(grove.count,1)
assert.equal(grove.region.value.w,-(35**2))
assert.equal(show(x-37,z).length,0)
assert.deepEqual(show(x-33,z),stopped)
assert.equal(show(x-21,z,true,'low').length,0)
assert.equal(grove.region.value.w,-(19**2))
assert.deepEqual(show(x-17,z,true,'low'),stopped)
assert.equal(show(avenue[0],avenue[1]).length,0)
assert.ok(grove.count>0,'the avenue reuses the same tree buffers')
assert.deepEqual(show(a,b),stopped)
assert.deepEqual(show(a,b,false),stopped)
console.log('West 8 card, close and walking tree agree across both ranges and an avenue visit')
