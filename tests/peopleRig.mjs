/** Expose the animation rig only to the offline tests. */
import {build} from 'esbuild'
import {mkdir,readFile} from 'node:fs/promises'
await mkdir('artifacts',{recursive:true})
const source=await readFile('src/world/visitors.ts','utf8')
await build({
  stdin:{
    contents:source+'\nexport {Joint,position,follow,location,qimingRoutes,avenue,gardenPath,eastCourt,linkPlan,deckY,marketRoute,wheelR,forearm,pairCover,singleCover,diningCenter}\n'+
      'export {marketAxis,marketSurface} from "../model/marketLane"\nexport {Ground} from "../navigation/ground"\nexport {inside} from "../core/polygon"\n'+
      'export {views,portraits} from "../core/views"\nexport {scenicFrame} from "../navigation/scenic"\n'+
      'export {bridgeFrame,bridgeSlab} from "../model/axialPlan"\nexport {mast,railAxis} from "../model/bridgeHardware"\n'+
      'export {shiftLens} from "../core/lens"\nexport {shadeCapacity} from "./visitorShade"\n'+
      'export {catalog} from "../navigation/places"',
    resolveDir:process.cwd()+'/src/world',loader:'ts'
  },
  external:['three'],bundle:true,platform:'node',format:'esm',outfile:'artifacts/pose-source.mjs'
})
export const {Visitors,Joint,position,follow,location,qimingRoutes,avenue,gardenPath,eastCourt,linkPlan,deckY,marketRoute,wheelR,forearm,pairCover,singleCover,diningCenter,
  marketAxis,marketSurface,Ground,inside,views,portraits,scenicFrame,catalog,
  bridgeFrame,bridgeSlab,mast,railAxis,shiftLens,shadeCapacity}=await import('../artifacts/pose-source.mjs')
export const data=JSON.parse(await readFile('public/data/layout.json','utf8'))
export async function groundWithTrees(){
  return new Ground(data,[JSON.parse(await readFile('public/data/canopy.json','utf8'))])
}
