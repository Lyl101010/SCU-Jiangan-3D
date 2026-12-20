import { defineConfig } from 'vite'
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

export default defineConfig(({command})=>({
  define:{__CAMPUS_FILES__:JSON.stringify(command==='build'?stamp('public'):{})},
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
        if(id.endsWith('/src/core/polygon.ts')||/\/data\/(wenxiang|east-entrance)\.json$/.test(id))return 'plan'
        if(id.endsWith('/src/core/geometry.ts'))return 'geometry'
        if(!id.includes('/src/model/')||id.endsWith('/facade.ts'))return
        return /\/(api|canalPlan|arenaPlan|swimPlan|southGatePlan|axialPlan|westGatePlan|qimingArcade)\.ts$/.test(id)?'plan':'buildings'
      },
    }},
  },
  server: { host: '0.0.0.0' }
}))
