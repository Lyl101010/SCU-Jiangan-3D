import type { Vec } from './types'
export type View={eye:Vec,aim:Vec,fov?:number}
export const views:Record<string,View>={
  home:{eye:[12,148,262],aim:[-255,3,89],fov:49},
  medium:{eye:[-39,83,246],aim:[-221,2,109],fov:57},
  sun:{eye:[-71.7,24.2,198.2],aim:[-261.2,0,89],fov:69},
  sky:{eye:[-7,229,346],aim:[-236,3,111],fov:48},
  overview:{eye:[505,1640,1540],aim:[-18,0,0],fov:45},
  library:{eye:[-91,2.7,156],aim:[-125,13,76],fov:41},
  lake:{eye:[-375,6,85],aim:[-143,13,144],fov:42},
  bridge:{eye:[-78.76,21.36,197.54],aim:[-228.11,0,167.98],fov:44},
  gate:{eye:[539.27,1.55,-329.38],aim:[521.02,6,-315.38],fov:46},
  hall:{eye:[-317.03,4.72,276.89],aim:[-141.68,18.53,242.5],fov:36.7},
  qiming:{eye:[-40.81,1.5,141.96],aim:[-88.03,23.18,234.24],fov:44.2},
  mingyuan:{eye:[73,9.4,383],aim:[128,17,344],fov:44},
  east:{eye:[129,64,-383],aim:[171,19,-533],fov:53},
  west:{eye:[-850,39,635],aim:[-762,10,563],fov:52},
  south:{eye:[570,270,510],aim:[928,8,215],fov:48},
  gym:{eye:[345,32,-185],aim:[424,9,-93],fov:44}
}
