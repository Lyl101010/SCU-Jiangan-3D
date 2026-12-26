import type {PerspectiveCamera} from 'three'
import type {Point} from './types'

/** Optical centre relative to the middle of the frame, as fractions of
 * width (right) and height (down). Keep the field of view and aspect.
 * Three expresses the same crop as a displacement of the viewport. */
export function shiftLens(camera:PerspectiveCamera,shift?:Point){
  if(shift){
    const w=camera.aspect
    camera.setViewOffset(w,1,-shift[0]*w,-shift[1],w,1)
  }else if(camera.view?.enabled)camera.clearViewOffset()
}
