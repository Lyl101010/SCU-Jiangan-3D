import { resource } from '../core/resources'

/** The artwork is optional. Never preload it on a map-only connection or
 * use it as a readiness signal. CSS keeps the controls in the same places. */
export function openingView(loader:HTMLElement,three:boolean){
  const connection=(navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection
  const light=connection?.saveData||['slow-2g','2g'].includes(connection?.effectiveType||'')||
    matchMedia('(prefers-reduced-data:reduce)').matches
  if(!three||light){
    loader.classList.add('plan')
    return
  }
  const picture=loader.querySelector('picture')!
  const image=picture.querySelector('img')!
  const source=picture.querySelector('source')!
  const plan=()=>{
    loader.classList.remove('scenic')
    if(!document.body.dataset.ready)loader.classList.add('plan')
  }
  image.onload=async()=>{
    const url=image.currentSrc
    // A network load can finish one frame before pixels are available.
    // Wait only to change the colours of the loader, never to start 3D.
    let decoded=true
    try{await image.decode?.()}catch{decoded=false}
    if(document.body.dataset.ready||!image.isConnected||url!==image.currentSrc)return
    if(!decoded||!image.complete||!image.naturalWidth)return plan()
    loader.classList.remove('plan')
    loader.classList.add('scenic')
  }
  image.onerror=plan
  source.srcset=resource('opening/bridge-tall.webp')
  image.src=resource('opening/bridge-wide.webp')
}

/** Hidden pictures still respond to orientation changes. Disconnect both
 * sources when the visitor enters the campus, including after a timeout. */
export function releaseOpening(loader:HTMLElement){
  const picture=loader.querySelector('picture')
  if(!picture)return
  const image=picture.querySelector('img')!
  image.onload=image.onerror=null
  image.removeAttribute('src')
  picture.querySelector('source')!.removeAttribute('srcset')
  picture.remove()
  loader.classList.remove('scenic')
}
