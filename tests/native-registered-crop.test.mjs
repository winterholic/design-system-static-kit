import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleNativeStudy} from '../src/service/index.mjs';
import {creativeStudyFragment} from '../src/service/native-creative-study.mjs';
const cases=[{id:'thumbnail',crop:{x:40,y:24,width:240,height:144}},{id:'detail',crop:{x:80,y:40,width:160,height:100}}];
for(const task of cases)for(const mode of ['light','dark'])test('registered crop '+task.id+' '+mode,()=>{
 const q={version:1,preset:'image-crop',mode,content:{crop:task.crop,basis:'registered'}};
 const r=assembleNativeStudy(q);assert.equal(r.ok,true,JSON.stringify(r.errors));assert.deepEqual(assembleNativeStudy(r.value.envelope),r);
 assert.equal(r.value.nativeCreativeStudy.registeredBasis,'purpose:media.figure-caption');assert.equal(r.value.nativeStudy.productionPromotion,false);
 assert.match(r.value.html,/data-purpose="media.figure-caption"/);assert.match(r.value.html,/data-ncr-registered/);assert.match(r.value.html,/data:image\/svg\+xml,/);
 assert.ok(r.value.html.includes(task.crop.width+' × '+task.crop.height+' px at '+task.crop.x+', '+task.crop.y));
 const old=assembleNativeStudy({...q,content:{crop:task.crop}});assert.equal(old.ok,true);assert.doesNotMatch(old.value.html,/data-ncr-registered/);assert.equal(creativeStudyFragment('image-crop',q.content),null);
});
test('registered crop rejects bounds, arbitrary URLs, unsupported basis and nested controls',()=>{
 for(const [preset,content] of [['image-crop',{basis:'registered',crop:{x:310,y:0,width:16,height:16}}],['image-crop',{basis:'registered',crop:cases[0].crop,url:'https://example.com'}],['image-crop',{basis:'other',crop:cases[0].crop}],['signature-pad',{basis:'registered',strokes:[]}],['creative-review',{basis:'registered',crop:cases[0].crop,strokes:[]}],['native-board',{layout:'grid',items:[{preset:'image-crop',content:{basis:'registered',crop:cases[0].crop}},{preset:'angle-slider'}]}]])assert.equal(assembleNativeStudy({version:1,preset,mode:'light',content}).ok,false);
});
