import * as T from 'three'
import { resource, takeOpeningMap } from './resources'

export { loadData } from './resources'
export async function loadMap(file:string,srgb=false) {
  const source=takeOpeningMap(file)
  const tex=source?new T.Texture(await source):await new T.TextureLoader().loadAsync(resource('data/'+file))
  if(source)tex.needsUpdate=true
  if(srgb)tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
