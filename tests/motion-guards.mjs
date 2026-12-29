// The two independent-input guards surround the ordinary instance
// transform. Production templates may be flush left. Never compare a
// shader with itself or with one missing only half of the guard.
export function independentInput(code){
  let count=0
  const unpaired=code.replace(/^[ \t]*#if defined\(USE_INSTANCING_COLOR\)[^\r\n]*\r?\n(?:[^#\r\n]*\r?\n)*^[ \t]*#endif\r?\n/gm,()=>{
    count++
    return ''
  })
  if(count!==2)throw Error('Expected two input guards, found '+count)
  return unpaired
}
