/** Test the real production bundle at a GitHub Pages-style path without
 * starting a server. Pass a deployed URL as CAMPUS_URL to use the network. */
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { mkdir } from 'node:fs/promises'
// Only Playwright's patience changes on the CPU renderer. Neither the
// application's recovery timers nor performance sampling periods change.
const limit=Number(process.env.CAMPUS_VIEW_TIMEOUT_MS??0)
if(!Number.isSafeInteger(limit)||limit<0)throw RangeError('Invalid CAMPUS_VIEW_TIMEOUT_MS')
export const viewTimeout=fallback=>limit||fallback
const executablePath=process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
export const entry=process.env.CAMPUS_URL||'https://campus.test/SCU-Jiangan-3D/'
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2','.geojson':'application/geo+json','.wasm':'application/wasm'}
export async function open({width=1280,height=800,mobile=false,root='dist',deviceScaleFactor=1,javaScriptEnabled=true}={}) {
  const dist=resolve(root)
  // Local Linux render comparison only, using the installed Mesa driver.
  const mesa=process.env.CAMPUS_MESA==='1'&&!process.env.CAMPUS_URL
  const args=mesa?['--use-gl=angle','--use-angle=gl-egl','--ozone-platform=headless','--ignore-gpu-blocklist']:
    ['--enable-unsafe-swiftshader','--use-angle=swiftshader']
  const browser=await chromium.launch({executablePath,timeout:120000,
    env:mesa?{...process.env,LIBGL_ALWAYS_SOFTWARE:'1',EGL_PLATFORM:'surfaceless',LP_NUM_THREADS:'3'}:undefined,
    args:[...args,'--enable-webgl','--enable-precise-memory-info']})
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor,javaScriptEnabled,locale:'zh-CN'})
  if(mesa){
    const renderer=await page.evaluate(()=>{
      const gl=document.createElement('canvas').getContext('webgl2')
      const info=gl?.getExtension('WEBGL_debug_renderer_info')
      return info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
    })
    console.log('Renderer',renderer)
    if(!/llvmpipe/i.test(renderer)){await browser.close();throw Error('Unexpected Mesa driver')}
  }
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error('pageerror',e)})
  page.on('console',m=>{if(['error','warning'].includes(m.type())){if(m.type()==='error'||/GL_INVALID|INVALID_OPERATION|Shader Error/.test(m.text()))errors.push(m.text());console.error(m.type(),m.text().slice(0,900))}})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  page.on('requestfailed',r=>{if(!r.failure()?.errorText?.endsWith('ABORTED'))errors.push(r.url()+' '+r.failure()?.errorText)})
  if (!process.env.CAMPUS_URL) await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(!url.href.startsWith(entry))return route.abort()
    const file=resolve(dist,decodeURIComponent(url.pathname.slice(new URL(entry).pathname.length))||'index.html')
    if(!file.startsWith(dist+sep)||!existsSync(file))return route.fulfill({status:404})
    return route.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})
  })
  await mkdir('artifacts',{recursive:true})
  return {browser,page,errors}
}
