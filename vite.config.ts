import { defineConfig } from 'vite'
import { compactShaders } from './scripts/shader-source.mjs'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'

function stamp(dir:string){
  const files:Record<string,string>={}
  for(const file of readdirSync(dir,{recursive:true,encoding:'utf8'}).sort()){
    if(!/\.(json|webp)$/.test(file))continue
    files[file.replaceAll('\\','/')]=createHash('sha256')
      .update(readFileSync(resolve(dir,file))).digest('hex').slice(0,12)
  }
  return files
}

export default defineConfig({
  // The full-viewport canvas, fallback plan and opening screen must be
  // laid out even when a separate stylesheet request would have failed.
  // Let Vite process each style tag (including its public URLs) as usual.
  plugins:[{
    name:'campus-shader-source',
    apply:'build',
    enforce:'pre',
    transform(source,id){
      if(!/\/src\/(world|model)\/[^/]+\.ts$/.test(id))return
      const code=compactShaders(source,id)
      if(code!==source)return {code,map:null}
    }
  },{
    name:'campus-entry-style',
    apply:'build',
    transformIndexHtml:{
      order:'pre',
      handler(html){
        html=html.replace(/<link rel="stylesheet" href="\.\/src\/ui\/(site|opening|gallery)\.css"\s*\/>/g,
          (_,name)=>'<style>'+readFileSync(resolve('src/ui',name+'.css'),'utf8')+'</style>')
        // Keep deploy-specific data versions out of the application modules.
        // Escaping '<' keeps filenames from terminating the inert JSON tag.
        const files=JSON.stringify(stamp('public')).replaceAll('<','\\u003c')
        return {html,tags:[{tag:'script',attrs:{type:'application/json',id:'campusFiles'},
          children:files,injectTo:'body'}]}
      }
    }
  }],
  base: './',
  build: {
    target: 'es2020', chunkSizeWarningLimit: 680, assetsInlineLimit: 2048,
    rollupOptions: {output: {
      // Page controls and weather change independently of the much larger
      // modelling code. Keep the coordinate helpers shared with the 2D map
      // out of this chunk, and the facade shader with the renderer.
      onlyExplicitManualChunks: false,
      manualChunks(id){
        if(id.includes('/node_modules/three/'))return 'three'
        // Dimensions used by both the standalone plan and the detailed 3D models.
        if(/\/src\/core\/(polygon|buildingPlan)\.ts$/.test(id)||/\/data\/(wenxiang|east-entrance|research-entry)\.json$/.test(id))return 'plan'
        if(id.endsWith('/src/core/geometry.ts'))return 'geometry'
        // The three wings and the auditorium only depend on the shared
        // site frame. Keep their modelling code in a separate cacheable
        // chunk, with the same startup order and 2D dependency boundary.
        if(/\/src\/model\/(?:wing\w+|hall(?:Access|Entry|Room|Roof)|qiming(?:Hall|Roof|Return\w*|Walk\w*))\.ts$/.test(id))return 'qiming'
        // The light falloff reads the lamp positions, wall returns
        // and recessed court directly from the West Garden model.
        if(id.endsWith('/src/world/westLight.ts')||id.endsWith('/src/world/whiteLight.ts'))return 'buildings'
        // Keep the residence facades and their registry with the 3D entry.
        // Edits to a dormitory no longer invalidate every other building.
        if(/\/src\/model\/(?:residence|residenceFace|east(?:Residences|Screens|Six|TowerFace)|sixEntry|registry)\.ts$/.test(id))return
        // The Arts College and laboratory blocks use the shared modelling
        // toolkit. Updating their windows or roof must not invalidate all
        // the ordinary buildings. Reuse the existing 3D-only script.
        if(/\/src\/(?:model\/(?:labs|(?:shuiming|qizhi)(?:Plan|Garden))|world\/(?:painted|labRoof|labApron|labGlass|labLight))\.ts$/.test(id))return 'arts-labs'
        if(/\/src\/(?:model\/(?:art[A-Z]\w*|hanya(?:Marker)?)|world\/art(?:Print|Light|Paving))\.ts$/.test(id))return 'arts-labs'
        // These water and surface effects depend only on the shared plans,
        // geometry and Three. In particular they don't use the model registry.
        // The Knowledge Square shader also depends on building details
        // and the daylight preset. Keep it with the scene entry.
        // The single-sample surface selections and independent tree
        // crowns use triangle utilities and Three only. Keep the UI,
        // navigation and scene assembly separate without another request.
        // Stationary draw lists, their input buffers and the warm-up
        // pass use the same view-independent helpers. Reuse this bundle.
        // Keep glass shading and reflection helpers independent of the
        // site models. Both rendering modes use the same source.
        // These facades use the shared frame and the 3D-only window profiles.
        if(/\/src\/world\/(?:researchGlass|doorMirror|officeGlass|lakeSnapshot|mirrorPrograms)\.ts$/.test(id))return 'surfaces'
        if(/\/src\/world\/(?:staticBuildings|surfaceInputs|startup|motionResolution)\.ts$/.test(id))return 'surfaces'
        if(/\/src\/world\/(?:roadPaint|frustumRuns|sampleCoverage|movingLandmarks|distance|(?:arch|east|west|thin)Crown)\.ts$/.test(id))return 'surfaces'
        if(/\/src\/world\/(?:water|foliage|canalPrint|islandRoad|summerSky|artLeaves|artStone|artGlass|hedgeLeaf|gateMasonry|labPaving|windowProfile|(?:east|link)Finish|(?:west|link)Glass|wingGlazing|(?:market|river|south|street|terrace|wing)Light)\.ts$/.test(id))return 'surfaces'
        if(!id.includes('/src/model/')||id.endsWith('/facade.ts'))return
        return /\/(api|canalPlan|arenaPlan|swimSite|southGatePlan|axialPlan|westGatePlan|qimingArcade|auditoriumPlan)\.ts$/.test(id)?'plan':'buildings'
      },
    }},
  },
  server: { host: '0.0.0.0' }
})
