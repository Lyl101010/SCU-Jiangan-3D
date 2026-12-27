import {requestData} from './dataRequest'

/** The page, tiles and geometry on Pages can be cached independently.
 * Reuse a file across deployments only while its contents match. In dev
 * the regular Vite server takes care of invalidation. */
const table=typeof document==='undefined'?null:document.getElementById('campusFiles')
const hashes:Record<string,string>=table?JSON.parse(table.textContent!):{}
export function resource(path:string){
  const url=new URL(path,new URL(import.meta.env.BASE_URL,document.baseURI))
  if(hashes[path])url.searchParams.set('v',hashes[path])
  return url.href
}

function fetchData<T>(file:string,signal?:AbortSignal,priority:RequestPriority='auto'):Promise<T>{
  return requestData<T>(resource('data/'+file),file,signal,priority)
}
// Begin small 3D base files at the same time as the code. Store each promise
// only until it has been consumed. Retained tile data belongs to Scenery.
const startup=new Map<string,Promise<unknown>>()
const maps=new Map<string,Promise<HTMLImageElement>>()
export function takeOpeningMap(file:string){
  const image=maps.get(file)
  maps.delete(file)
  return image
}
export function warmBase(){
  // Fetch once and let the decoder work during module loading and geometry
  // creation. A failed decode hint must not discard a usable loaded image.
  for(const file of ['ground.webp','trees.webp','crowns.webp']){
    const image=new Image()
    const pending=new Promise<HTMLImageElement>((resolve,reject)=>{
      image.onload=()=>resolve(image)
      image.onerror=()=>reject(new Error(file+' 加载失败'))
    })
    maps.set(file,pending)
    void pending.catch(()=>{})
    image.crossOrigin='anonymous'
    image.src=resource('data/'+file)
    void image.decode?.().catch(()=>{})
  }
  // A soft horizon is visible in the opening views. Fetch its optional
  // building data behind the main scene assets. Never wait for it at start.
  for(const file of ['earth.json','cells.json','canopy.json','context.json']){
    const pending=fetchData(file,undefined,file==='context.json'?'low':'auto')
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
