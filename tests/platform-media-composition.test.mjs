import test from 'node:test';
import assert from 'node:assert/strict';
import {createBlueprint} from '../src/catalog/index.mjs';
import {makeRenderer} from '../src/render/nodes.mjs';
import {mediaCompositionCSS,RATIO_GALLERY_3_CSS} from '../src/styles/media-composition.mjs';
import {responsiveQualityCSS} from '../src/platform/responsive-quality.mjs';
import {assembleDesign,compileBlueprint,RENDER_REVISIONS} from '../src/service/index.mjs';
const render=(b)=>makeRenderer(b).render(b.tree);
const withRevision=(b,r)=>({...b,materials:{...b.materials,renderRevision:r}});
test('media composition changes only explicit revision 3 and only direct bento media',()=>{
 for(const id of ['agency-home','stay-detail','wedding-invite','product-landing']){
  const b=createBlueprint(id);
  const old=render(b),one=render(withRevision(b,'responsive-1')),two=render(withRevision(b,'responsive-2')),three=render(withRevision(b,'responsive-3'));
  assert.equal(old,one);assert.equal(old,two);
  assert.equal(three.replaceAll('preserveAspectRatio="xMidYMid meet" role="img"','preserveAspectRatio="xMidYMid slice" role="img"'),old);
  assert.ok(mediaCompositionCSS(three).includes(RATIO_GALLERY_3_CSS));
  const a=responsiveQualityCSS(withRevision(b,'responsive-2'),two),c=responsiveQualityCSS(withRevision(b,'responsive-3'),three);
  assert.ok(c.startsWith(a.trimEnd()));assert.ok(c.includes(RATIO_GALLERY_3_CSS));
 }
 assert.equal(mediaCompositionCSS('<main>no media</main>'),'');
});
test('public assembly and replay accepts third revision without implicit activation',()=>{
 assert.deepEqual([...RENDER_REVISIONS],['responsive-1','responsive-2','responsive-3','responsive-4']);
 const request={purpose:'saas-landing',candidates:1,content:{features:[{title:'A',body:'a'},{title:'B',body:'b'}]}};
 const include=['blueprint','standalone','css','manifest'];
 for(const renderRevision of [undefined,...RENDER_REVISIONS]){
  const r=assembleDesign({...request,...(renderRevision?{renderRevision}:{})},{include});
  assert.ok(r.ok,JSON.stringify(r.errors));
  const v=r.value.candidates[0].value;
  assert.equal(v.blueprint.materials.renderRevision,renderRevision);
  const replay=compileBlueprint(v.blueprint,{include:['html','css','manifest']});
  assert.ok(replay.ok,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,v.standalone);assert.equal(replay.value.css,v.css);
 }
});
