import type {Vector3} from 'three'
import type {Weather} from '../core/types'
import {afternoonSun,daylight,moonlight,sundown,sunrise,westSun} from './twilight'

// Colours are sRGB inputs to Three.js. The sky shader, water, foliage and
// the shadow camera use the same normalized vector towards the light.
interface Light {
  direction:Vector3
  sky:number
  ground:number
  ambient:number
  sun:number
  direct:number
  fog:number
  exposure:number
  clouds:number
  night:number
}
const sunny:Light={
  direction:daylight,sky:0xe3edff,ground:0xcac3b1,ambient:1.62,
  sun:0xffedce,direct:3.28,fog:0xd8e9f1,exposure:.965,clouds:0,night:0
}
const presets:Record<Weather,Light>={
  sunny,
  afternoon:{...sunny,direction:afternoonSun,direct:7.4},
  overcast:{
    direction:daylight,sky:0xd6e0ee,ground:0xcac3b1,ambient:2.11,
    sun:0xe1eeff,direct:.85,fog:0xcbd8e0,exposure:.965,clouds:.86,night:0
  },
  rain:{
    direction:daylight,sky:0xb2c5d1,ground:0xcac3b1,ambient:1.75,
    sun:0xe1eeff,direct:.55,fog:0xa1b5c3,exposure:.89,clouds:1,night:0
  },
  dawn:{
    direction:sunrise,sky:0xb5d6ff,ground:0xd4ad93,ambient:1.03,
    sun:0xffae60,direct:4.68,fog:0xeacdb4,exposure:.99,clouds:0,night:0
  },
  golden:{
    direction:westSun,sky:0xc9d8ed,ground:0xd5b098,ambient:1.01,
    sun:0xffcb86,direct:5.34,fog:0xc7d1ca,exposure:1.02,clouds:0,night:0
  },
  dusk:{
    direction:sundown,sky:0x9baacf,ground:0xa48077,ambient:.81,
    sun:0xffad64,direct:1.34,fog:0x946e66,exposure:1.01,clouds:0,night:.49
  },
  night:{
    direction:moonlight,sky:0x819ce5,ground:0x5c659a,ambient:.72,
    sun:0xaabfff,direct:.23,fog:0x35466a,exposure:1.08,clouds:0,night:1
  }
}
const autumnSun:Light={
  ...presets.sunny,sky:0xebe9e6,ground:0xcab097,ambient:1.47,
  sun:0xffe3bb,direct:3.68,fog:0xefe8df
}
const autumnAfternoon:Light={...autumnSun,direction:afternoonSun,direct:presets.afternoon.direct}
export function lighting(sky:Weather,autumn:boolean){
  if(autumn&&sky==='sunny')return autumnSun
  if(autumn&&sky==='afternoon')return autumnAfternoon
  return presets[sky]
}
