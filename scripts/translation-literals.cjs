// Reject new, unwrapped static UI copy; model values and interpolations are reviewed separately.
const brands=new Set(['pipedreams','Mynit','Dockit','Shiprite','Zilo','Zethea','Liberate AI','Liberate AI LLC']);
function needsTranslation(value) {
  const text=value.trim();
  return /[A-Za-z]{2}/.test(text)&&!brands.has(text)&&!/^https?:\/\//.test(text)&&!/^sk-(?:or-v1-)?…$/.test(text);
}
const attributes=new Set(['aria-label','title','placeholder','alt','label','description','heading','text','message','children','data-tooltip']);
function jsxCopy(ts,source) {
  const rows=[];
  function add(node,value){if(needsTranslation(value))rows.push({line:source.getLineAndCharacterOfPosition(node.getStart(source)).line+1,text:value.trim()});}
  function walk(node){
    if(ts.isJsxText(node))add(node,node.text);
    if(ts.isJsxAttribute(node)&&attributes.has(node.name.getText(source))&&node.initializer&&ts.isStringLiteral(node.initializer))add(node,node.initializer.text);
    ts.forEachChild(node,walk);
  }
  walk(source);return rows;
}
function dartCopy(source) {
  const rows=[];
  const pattern=/(?:\bText\s*\(\s*|\b(?:labelText|hintText|tooltip|semanticsLabel)\s*:\s*)(["'])((?:\\.|(?!\1).)*?)\1/gs;
  for(const match of source.matchAll(pattern)) {
    // Nested interpolations need Dart semantics, so source-context fingerprints cover them.
    if(!match[2].includes('$')&&needsTranslation(match[2]))rows.push({line:source.slice(0,match.index).split('\n').length,text:match[2]});
  }
  return rows;
}
module.exports={jsxCopy,dartCopy};
