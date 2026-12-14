import * as T from 'three'

const base=new URL(import.meta.env.BASE_URL,document.baseURI)
export async function loadData<T>(file:string, signal?:AbortSignal):Promise<T> {
  const url=new URL('data/'+file,base)
  const r=await fetch(url,{signal})
  if(!r.ok)throw new Error(file+' 加载失败 ('+r.status+')')
  return r.json()
}
export async function loadMap(file:string,srgb=false) {
  const tex=await new T.TextureLoader().loadAsync(new URL('data/'+file,base).href)
  if(srgb)tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
