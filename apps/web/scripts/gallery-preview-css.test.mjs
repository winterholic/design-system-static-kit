import test from 'node:test';
import assert from 'node:assert/strict';
import {slimGalleryPreview} from './gallery-preview-css.mjs';
const wrap=(css,markup='<div class="present"/>')=>'<svg><foreignObject x="0"><style><![CDATA['+css+']]></style>'+markup+'</foreignObject></svg>';
test('only impossible literal class selectors are removed',()=>{
  const original=wrap(':root{--x:red}.missing{color:red}.missing:hover .present{color:red}.present,.missing{color:blue}:is(.missing,.present){color:green}@media(min-width:1px){.missing{color:red}.present{color:black}}@keyframes slide{from{opacity:0}to{opacity:1}}');
  const result=slimGalleryPreview(original);
  assert.equal(result.removed,3);
  assert.equal(result.svg,wrap(':root{--x:red}.present,.missing{color:blue}:is(.missing,.present){color:green}@media(min-width:1px){.present{color:black}}@keyframes slide{from{opacity:0}to{opacity:1}}'));
  assert.deepEqual(slimGalleryPreview(result.svg),{svg:result.svg,removed:0});
});
test('unsupported shapes and encoded class values preserve bytes',()=>{
  for(const svg of [wrap('.missing{color:red}','<div class="a&#32;missing"/>'),wrap('.missing{color:red}',"<div class='missing'/>"),wrap('.missing{color:red}','<script/>'),wrap('.missing{color:red','<div class="present"/>'),'<svg/>'])assert.deepEqual(slimGalleryPreview(svg),{svg,removed:0});
});
test('escaped selectors, comments, mixed lists and nested rules are retained',()=>{
  const svg=wrap('.miss\\ing{color:red}.missing/*comment*/ .present{color:red}.missing,.present{color:red}.missing{& .present{color:red}}');
  assert.deepEqual(slimGalleryPreview(svg),{svg,removed:0});
});

test('raw comments and rules under nested conditional blocks are preserved',()=>{
  const svg=wrap('.present{@media(min-width:1px){.missing{color:red}}}.missing/*a*/.present{color:red}@scope (.present){.missing{color:red}}');
  assert.deepEqual(slimGalleryPreview(svg),{svg,removed:0});
});
