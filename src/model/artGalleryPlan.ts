import type {Polygon} from '../core/types'
import {gallery,geometry} from '../../data/art-gallery.json'

// Measured along the south face. All dimensions in local metres.
// The images constrain the edges of the opening but not its depth.
const {jamb,first,post,opening,second}=geometry
export const [west,,front]=gallery.corner
export const right=west+gallery.width-gallery.endInset
export const doorL=west+jamb+first+post,doorR=doorL+opening
export const exhibitEnd=162.85
export const recess=2.24,sill=.21
// Allow for the handles at the end of the walkway.
export const doorFace=front-recess+.149
export function landing(x:number,z:number){
  return x>doorL&&x<doorR&&z>=doorFace&&z<front+.057?gallery.base+.029:undefined
}
export const lights=[
  [west+jamb,doorL-post,10],
  [doorR+post,doorR+post+second,11]
] as const
export function galleryWall():Polygon{
  const back=doorFace
  return [[[west,149.14],[right,149.14],[right,front],[doorR,front],
    [doorR,back],[doorL,back],[doorL,front],[west,front]]]
}
export function galleryHead():Polygon{
  return [[[doorL,front-recess],[doorR,front-recess],[doorR,front],[doorL,front]]]
}
