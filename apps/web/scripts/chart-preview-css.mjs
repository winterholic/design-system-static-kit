import postcss from 'postcss';

/** Only remove rules whose every selector starts with an absent literal class.
 * Retain global selectors, tokens, media/container conditions, complex
 * selectors, escaped identifiers and the exact original chart markup.
 * Input is the immutable generated XHTML-in-SVG chart specimen, not user HTML.
 * An unsupported shape returns the original bytes.
 */
export function slimChartPreview(svg) {
  const styles=[...svg.matchAll(/<style><!\[CDATA\[([\s\S]*?)\]\]><\/style>/g)];
  if(styles.length!==1||!svg.includes('<foreignObject ')||!svg.includes('class="kit-chart"'))return {svg,removed:0};
  const style=styles[0];
  const markup=svg.slice(0,style.index)+svg.slice(style.index+style[0].length);
  if(/<style\b|<script\b/i.test(markup))return {svg,removed:0};
  const classes=new Set();
  for(const match of markup.matchAll(/\bclass="([^"]*)"/g)){
    // Do not assume how an encoded class value will be interpreted by XML.
    if(match[1].includes('&'))return {svg,removed:0};
    for(const name of match[1].split(/\s+/))if(name)classes.add(name);
  }
  const css=postcss.parse(style[1]);
  let removed=0;
  css.walkRules(rule=>{
    const impossible=rule.selectors.every(selector=>{
      const m=/^\.([a-zA-Z_][a-zA-Z0-9_-]*)(?=$|[\s.:#\[>+~])/.exec(selector.trim());
      return m&&!classes.has(m[1]);
    });
    if(impossible){rule.remove();removed++;}
  });
  if(!removed)return {svg,removed};
  const optimized=svg.slice(0,style.index)+'<style><![CDATA['+css.toString()+']]></style>'+svg.slice(style.index+style[0].length);
  return {svg:optimized,removed};
}
