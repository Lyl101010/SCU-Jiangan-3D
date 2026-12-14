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
  build: { target: 'es2020', chunkSizeWarningLimit: 680, assetsInlineLimit: 2048 },
  server: { host: '0.0.0.0' }
}))
