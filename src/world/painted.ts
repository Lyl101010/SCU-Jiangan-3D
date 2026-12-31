import {CanvasTexture} from 'three'

type Brush=(context:CanvasRenderingContext2D,size:number)=>void
// A cloned map has its own UV transform but shares the same canvas.
// Retain the brush only until that canvas is read for the first upload.
const brushes=new WeakMap<HTMLCanvasElement,Brush>()

class PaintedMap extends CanvasTexture {
  override get image():HTMLCanvasElement {
    const canvas=super.image
    const draw=brushes.get(canvas)
    if(draw){
      draw(canvas.getContext('2d',{willReadFrequently:true})!,canvas.width)
      brushes.delete(canvas)
    }
    return canvas
  }
  // The downloaded grass detail can replace its fallback before first use.
  override set image(canvas:HTMLCanvasElement){super.image=canvas}
}

export function painted(size:number,draw:Brush,height=size){
  const canvas=document.createElement('canvas')
  canvas.width=size;canvas.height=height
  brushes.set(canvas,draw)
  return new PaintedMap(canvas)
}
