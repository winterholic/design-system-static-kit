import test from 'node:test';
import assert from 'node:assert/strict';
import {mediaGeometry,sameMedia,RATIO_GALLERY_CSS,RATIO_GALLERY_2_CSS,RATIO_GALLERY_3_CSS,MEDIA_CASES,MEDIA_WIDTHS} from '../scripts/design-qa/media-composition-study.mjs';
test('independent geometry measures actual crop and letterbox separately',()=>{
 const portrait=mediaGeometry(240,320,387.3,198,'slice');
 assert.equal(portrait.cropPercent,61.7);assert.equal(portrait.letterboxPercent,0);
 const framed=mediaGeometry(240,320,387.3,198,'meet');
 assert.equal(framed.cropPercent,0);assert.equal(framed.letterboxPercent,61.7);
 assert.equal(mediaGeometry(240,320,240,320,'slice').cropPercent,0);
 assert.throws(()=>mediaGeometry(240,0,240,320,'slice'));assert.throws(()=>mediaGeometry(240,320,240,320,'none'));
});
test('row study keeps exact content identities and does not declare visual approval',()=>{
 const x={key:0,label:'침실',viewBox:'0 0 240 320',caption:'침실'};
 assert.ok(sameMedia([x],[{...x,cropPercent:0}]));
 assert.ok(!sameMedia([x],[{...x,caption:null}]));
 assert.ok(!sameMedia([x],[]));
 assert.equal(MEDIA_CASES.length,4);assert.deepEqual(MEDIA_WIDTHS,[1440,1024,390,320]);
 assert.match(RATIO_GALLERY_CSS,/grid-auto-flow:row/);
 assert.match(RATIO_GALLERY_CSS,/height:auto/);
 assert.doesNotMatch(RATIO_GALLERY_CSS,/display:none|grid-auto-flow:dense/);
});

test('second gallery treatment shrinks the actual track count and overrides count-specific item spans',()=>{
 assert.ok(RATIO_GALLERY_2_CSS.startsWith(RATIO_GALLERY_CSS));
 assert.match(RATIO_GALLERY_2_CSS,/grid-template-columns:repeat\(1,minmax\(0,1fr\)\)/);
 assert.match(RATIO_GALLERY_2_CSS,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(RATIO_GALLERY_2_CSS,/\[data-count\]>ul>li:nth-child\(n\)\{grid-column:auto;grid-row:auto\}/);
 assert.match(RATIO_GALLERY_2_CSS,/@media\(max-width:479px\)/);
});

test('third composition retains earlier studies and adjusts only bounded layout geometry',()=>{
 assert.ok(RATIO_GALLERY_3_CSS.startsWith(RATIO_GALLERY_2_CSS));
 assert.match(RATIO_GALLERY_3_CSS,/@media\(min-width:380px\) and \(max-width:479px\)/);
 assert.match(RATIO_GALLERY_3_CSS,/repeat\(2,minmax\(0,\.7fr\)\)/);
 assert.doesNotMatch(RATIO_GALLERY_3_CSS,/display:none|grid-auto-flow:dense/);
});
