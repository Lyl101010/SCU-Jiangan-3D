/** The page, tiles and geometry on Pages can be cached independently.
 * Reuse a file across deployments only while its contents match. In dev
 * the regular Vite server takes care of invalidation. */
declare const __CAMPUS_FILES__:Record<string,string>
const hashes=typeof __CAMPUS_FILES__==='undefined'?{}:__CAMPUS_FILES__
export function resource(path:string){
  const url=new URL(path,new URL(import.meta.env.BASE_URL,document.baseURI))
  if(hashes[path])url.searchParams.set('v',hashes[path])
  return url.href
}

async function fetchData<T>(file:string,signal?:AbortSignal):Promise<T>{
  const r=await fetch(resource('data/'+file),{signal})
  if(!r.ok)throw new Error(file+' 加载失败 ('+r.status+')')
  return r.json()
}
// Begin small 3D base files at the same time as the code. Store each promise
// only until it has been consumed. Retained tile data belongs to Scenery.
const startup=new Map<string,Promise<unknown>>()
export function warmBase(){
  // The renderer always consumes these three maps. Start them alongside
  // the module download, without holding the optional close-up maps.
  for(const image of ['ground.webp','trees.webp','crowns.webp']){
    const link=document.createElement('link')
    link.rel='preload'
    link.as='image'
    link.crossOrigin='anonymous'
    link.href=resource('data/'+image)
    document.head.append(link)
  }
  for(const file of ['earth.json','cells.json','canopy.json']){
    const pending=fetchData(file)
    startup.set(file,pending)
    // The loader handles this rejection once the scene code arrives.
    void pending.catch(()=>{})
  }
}
export function loadData<T>(file:string,signal?:AbortSignal):Promise<T>{
  const pending=startup.get(file)
  if(!pending)return fetchData<T>(file,signal)
  startup.delete(file)
  return pending as Promise<T>
}
