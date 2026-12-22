import type {Campus} from '../core/types'
import {terraceFrame,terraceYaw} from '../model/libraryTerrace'
import type {Plant} from './planting'
import {westSun} from './twilight'
import {WindowProfile,type WindowStrip} from './windowProfile'

// The two wings face the square. A regular set of points on their common
// chord tracks parallax. The shader uses the actual bowed normal and
// adjusts for pane height before testing the four depth layers.
export const forecourt:WindowStrip={
  name:'江安图书馆 · 广场一侧的楼顶和树冠',exclude:'library',
  frame:terraceFrame,yaw:terraceYaw,light:westSun,
  a:-28.63,b:21.94,height:17,depth:-16.18,
  tilt:0,radius:29,samples:25,treeSplit:204
}
export class LibraryView extends WindowProfile {
  constructor(data:Campus,plants:Plant[]){super(data,plants,forecourt)}
}
