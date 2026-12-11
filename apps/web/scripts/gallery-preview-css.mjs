import postcss from 'postcss';

// Only immutable serializer-produced previews. No source HTML or exported
// Core CSS changes; unsupported shapes retain exact bytes. A literal absent
// first class makes the entire selector impossible in this XML document.
export function slimGalleryPreview(svg) {
  const styles=[...svg.matchAll(/<style><!\[CDATA\[([\s\S]*?)\]\]><\/style>/g)];
  if(styles.length!==1||!svg.includes('<foreignObject '))return {svg,removed:0};
  const style=styles[0],markup=svg.slice(0,style.index)+svg.slice(style.index+style[0].length);
  if(/<style\b|<script\b/i.test(markup)||/\bclass\s*=\s*[^"]/.test(markup))return {svg,removed:0};
  const classes=new Set();
  for(const match of markup.matchAll(/\bclass="([^"]*)"/g)){
    if(match[1].includes('&'))return {svg,removed:0};
    for(const name of match[1].split(/\s+/))if(name)classes.add(name);
  }
  let css;
  try{css=postcss.parse(style[1]);}catch{return {svg,removed:0};}
  let removed=0;
  css.walkRules(rule=>{
    // Do not alter nested CSS or nonstandard selectors; keep rules containing
    // at-rules, global resets, token declarations, keyframes and complex lists.
    if(rule.parent?.type==='rule'||rule.nodes?.some(n=>n.type==='rule'||n.type==='atrule'))return;
    if(rule.selectors.every(selector=>{
      if(selector.includes('\\')||selector.includes('/*'))return false;
      const m=/^\.([a-zA-Z_][a-zA-Z0-9_-]*)(?=$|[\s.:#\[>+~])/.exec(selector.trim());
      return m&&!classes.has(m[1]);
    })){rule.remove();removed++;}
  });
  if(!removed)return {svg,removed};
  return {svg:svg.slice(0,style.index)+'<style><![CDATA['+css.toString()+']]></style>'+svg.slice(style.index+style[0].length),removed};
}
