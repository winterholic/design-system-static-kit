import {test,expect} from '@playwright/test';
import {assembleDesign,compileBlueprint} from '../src/service/index.mjs';
import {createBlueprint} from '../src/catalog/index.mjs';
import {settleLayout} from '../scripts/layout-quality/run.mjs';
const mediaNodes=(node,result=[])=>{
 if((node.type==='gallery'&&node.layout==='masonry')||(node.type==='bento'&&node.children?.some(c=>c.type==='media')))result.push(node);
 else for(const child of node.children??[])mediaNodes(child,result);
 return result;
};
const selector='.kit-gallery[data-layout=masonry] .kit-art-box>svg.kit-art,.kit-bento-cell>.kit-media>.kit-art-box>svg.kit-art';
const identity=xs=>xs.map(({label,viewBox,caption,kind})=>({label,viewBox,caption,kind}));
// Keep independent template/mode cases so a single failure does not hide other scenes.
for(const id of ['agency-home','stay-detail','wedding-invite','product-landing'])for(const mode of ['light','dark']){
 test('responsive-3 actual compiler media geometry '+id+' '+mode,async({page},info)=>{
  const source=createBlueprint(id),nodes=mediaNodes(source.tree);
  expect(nodes.length,id).toBeGreaterThan(0);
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
  await page.emulateMedia({colorScheme:mode,reducedMotion:'reduce'});
  const read=()=>page.locator(selector).evaluateAll(es=>es.map(e=>{
   const rect=e.getBoundingClientRect(),vb=e.viewBox.baseVal,fit=e.getAttribute('preserveAspectRatio');
   const ratio=rect.width/rect.height,sourceRatio=vb.width/vb.height;
   const retained=Math.min(ratio/sourceRatio,sourceRatio/ratio);
   // The fitted viewBox's retained source fraction for slice; meet retains all
   // source pixels but may leave unused viewport area. Do not confuse the two.
   const slice=/\bslice$/.test(fit??''),meet=/\bmeet$/.test(fit??'');
   return {label:e.getAttribute('aria-label'),viewBox:e.getAttribute('viewBox'),fit,kind:e.closest('.kit-gallery')?'gallery':'bento',
    box:[rect.width,rect.height],source:[vb.width,vb.height],caption:e.closest('figure')?.querySelector('figcaption')?.textContent??null,
    cropPercent:slice?100*(1-retained):meet?0:null,letterboxPercent:meet?100*(1-retained):slice?0:null};
  }));
  const observations=[];
  try{
   for(const width of [1440,1024,390,320]){
    await page.setViewportSize({width,height:1000});
    await page.setContent(outputs[0]);await settleLayout(page);const before=await read();
    await page.setContent(outputs[1]);await settleLayout(page);const after=await read();
    observations.push({width,before,after});
    expect(after.length,id).toBeGreaterThan(0);
    expect(identity(after)).toEqual(identity(before));
    for(const [index,media] of after.entries()){
     const context=id+' '+mode+' '+width+'px '+media.kind+' #'+(index+1);
     for(const measured of [before[index],media]){
      expect([...measured.box,...measured.source].every(n=>Number.isFinite(n)&&n>0),context).toBe(true);
      expect(Number.isFinite(measured.cropPercent),context+' supported SVG fit').toBe(true);
      expect(Number.isFinite(measured.letterboxPercent),context+' measured framing').toBe(true);
     }
     expect(media.cropPercent,context+' original composition retained').toBeLessThanOrEqual(1);
     expect(media.cropPercent,context+' no crop regression').toBeLessThanOrEqual(before[index].cropPercent+1);
     if(media.kind==='bento')expect(media.fit,context).toBe('xMidYMid meet');
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
   }
  }finally{
   await info.attach('media-geometry-'+id+'-'+mode,{body:JSON.stringify({id,mode,scope:'selected original template nodes inserted in a valid platform assembly',observations},null,2),contentType:'application/json'});
  }
 });
}
