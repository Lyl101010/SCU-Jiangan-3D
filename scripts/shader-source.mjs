import ts from 'typescript'

const marker='/* glsl */'

// Only shrink complete, literal lines. The first and last lines of each
// fragment may be joined to a JS expression or another shader. Empty
// lines keep the original GLSL line numbers in compiler diagnostics.
function compact(text) {
  return text.replace(/\n([^\r\n]*)(?=\r?\n)/g,(_,line)=>{
    const body=line.replace(/^[ \t]+/,'')
    // Keep single identifiers such as GROUND_CONTACT and LANDMARK_SPILL.
    // They are insertion points used by the movement shaders.
    const prose=/^\/\/[ \t]+[A-Za-z].*[ \t]+[a-z][a-z]/.test(body)
    return prose&&!/copyright|licen[sc]e|spdx|@preserve/i.test(body)?'\n':'\n'+body
  })
}

/** Vite pre-transform for explicitly marked, project-owned GLSL only.
 * Never reparse or re-emit TypeScript expressions and template escapes. */
export function compactShaders(source,id){
  if(!id.endsWith('.ts')||!source.includes(marker))return source
  const file=ts.createSourceFile(id,source,ts.ScriptTarget.Latest)
  let output='',offset=0
  function visit(node){
    if((ts.isNoSubstitutionTemplateLiteral(node)||ts.isTemplateExpression(node))&&
        source.slice(node.pos,node.getStart(file)).trimEnd().endsWith(marker)){
      const parts=ts.isTemplateExpression(node)?[node.head,...node.templateSpans.map(s=>s.literal)]:[node]
      // A block comment or line splice may cross a fragment boundary.
      const pieces=parts.map(part=>source.slice(part.getStart(file),part.end))
      if(pieces.some(piece=>/\/\*|\*\/|\\/.test(piece)))return
      for(const [i,part] of parts.entries()){
        output+=source.slice(offset,part.getStart(file))+compact(pieces[i])
        offset=part.end
      }
      return
    }
    ts.forEachChild(node,visit)
  }
  visit(file)
  return offset?output+source.slice(offset):source
}
