import {test,expect} from '@playwright/test';
import {assembleDesign,compileBlueprint} from '../src/service/index.mjs';
import {createBlueprint} from '../src/catalog/index.mjs';
const mediaNodes=(node,result=[])=>{
 if((node.type==='gallery'&&node.layout==='masonry')||(node.type==='bento'&&node.children?.some(c=>c.type==='media')))result.push(node);
 else for(const child of node.children??[])mediaNodes(child,result);
 return result;
};
test('responsive-3 actual compiler artifacts preserve gallery and direct bento art at narrow and wide widths',async({page})=>{
 for(const id of ['agency-home','stay-detail','wedding-invite','product-landing']){
  const source=createBlueprint(id),nodes=mediaNodes(source.tree);
  expect(nodes.length,id).toBeGreaterThan(0);
  for(const mode of ['light','dark']){
   const a=assembleDesign({purpose:'saas-landing',mode,candidates:1,content:{features:[{title:'A',body:'a'},{title:'B',body:'b'}]}},{include:['blueprint']});
   expect(a.ok,JSON.stringify(a.errors)).toBe(true);
   const b=structuredClone(a.value.candidates[0].value.blueprint);
   b.tree.children.push(...structuredClone(nodes));
   const outputs=[];
   for(const revision of ['responsive-2','responsive-3']){
    b.materials.renderRevision=revision;
    const r=compileBlueprint(b,{include:['html','css','manifest','files']});
    expect(r.ok,id+' '+JSON.stringify(r.errors)).toBe(true);
    expect(r.value.files['index.html']).toBe(r.value.html);
    expect(compileBlueprint(JSON.parse(JSON.stringify(b)),{include:['html']}).value?.html).toBe(r.value.html);
    outputs.push(r.value.html);
   }
   const read=()=>page.locator('.kit-gallery[data-layout=masonry] .kit-art-box>svg.kit-art,.kit-bento-cell>.kit-media>.kit-art-box>svg.kit-art').evaluateAll(es=>es.map(e=>({label:e.getAttribute('aria-label'),viewBox:e.getAttribute('viewBox'),fit:e.getAttribute('preserveAspectRatio'),box:[e.getBoundingClientRect().width,e.getBoundingClientRect().height],caption:e.closest('figure')?.querySelector('figcaption')?.textContent??null})));
   for(const width of [1440,1024,390,320]){
    await page.setViewportSize({width,height:1000});await page.setContent(outputs[0]);const before=await read();await page.setContent(outputs[1]);const after=await read();
    expect(after.length,id).toBeGreaterThan(0);
    const identity=xs=>xs.map(({label,viewBox,caption})=>({label,viewBox,caption}));
    expect(identity(after)).toEqual(identity(before));
    expect(after.every(x=>x.box.every(n=>n>0))).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    expect(await page.locator('.kit-bento-cell>.kit-media>.kit-art-box>svg.kit-art').evaluateAll(es=>es.every(e=>e.getAttribute('preserveAspectRatio')==='xMidYMid meet'))).toBe(true);
   }
  }
 }
});
