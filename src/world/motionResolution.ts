// Adjacent steps clear the renderer's 5% resize tolerance. In particular,
// the minimum cannot get stranded just above the intended 61% floor.
const scales=[1,.87,.74,.61]

/** Hardware only. Measure gaps between submitted moving frames in seconds
 * from the animation clock. An isolated shader link or tab pause must not
 * count as a run of slow draws. */
export class MotionResolution {
  private level=0
  private previous?:number
  private warm=false
  private samples=0
  private slow=0
  private quick=0
  private steady=0
  reset(){
    this.level=0
    this.warm=false
    this.previous=undefined
    this.samples=this.slow=this.quick=this.steady=0
  }
  before(active:boolean,movingFrame:boolean,current:number){
    if(!active){this.reset();return 1}
    // Keep the current buffer during the short hold after a gesture.
    // Never use a gap across skipped callbacks as evidence of slow draws.
    if(!movingFrame){this.previous=undefined;return current}
    return scales[this.level]
  }
  submitted(t:number){
    // The first new view may link programs and upload previously unseen
    // textures. Only start the clock on the following moving submission.
    if(!this.warm){this.warm=true;return}
    const previous=this.previous
    this.previous=t
    if(previous===undefined||t<=previous)return
    const seconds=t-previous
    if(seconds>.038)this.slow++
    if(seconds<.022)this.quick++
    if(++this.samples<4)return
    // Keep the middle band stable. Lower resolution after at least three
    // slow intervals. Require six good groups to raise it (24 intervals).
    if(this.slow>=3)this.level=Math.min(scales.length-1,this.level+1)
    this.steady=this.quick>=3&&!this.slow?this.steady+1:0
    if(this.steady===6){
      this.level=Math.max(0,this.level-1)
      this.steady=0
    }
    this.samples=this.slow=this.quick=0
  }
}
