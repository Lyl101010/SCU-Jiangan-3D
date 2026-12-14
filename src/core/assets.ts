import * as T from 'three'
import { resource } from './resources'

export { loadData } from './resources'
export async function loadMap(file:string,srgb=false) {
  const tex=await new T.TextureLoader().loadAsync(resource('data/'+file))
  if(srgb)tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
