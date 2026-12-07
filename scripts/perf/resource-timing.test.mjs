import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeEntryResources} from './resource-timing.mjs';
const origin='https://example.test';
const entry=(name,extra={})=>({name:origin+name,initiatorType:'link',transferSize:100,encodedBodySize:80,decodedBodySize:200,...extra});
test('classifies preloaded JS, CSS, static SVG and dynamic SVG by actual URL',()=>{
  const result=summarizeEntryResources({origin,entries:[
    entry('/chunk.js?v=1'),entry('/theme.CSS'),entry('/previews/a.svg'),entry('/platform/render?part=svg&w=390'),entry('/other',{initiatorType:'script'}),entry('/unrelated',{name:'https://other.test/a.svg'})
  ]});
  assert.equal(result.scriptRequests,2);
  assert.equal(result.cssRequests,1);
  assert.equal(result.svgRequests,2);
  assert.equal(result.svgDecodedBytes,400);
});
test('retains zero cached transfer and distinguishes unknown sizes',()=>{
  const result=summarizeEntryResources({origin,entries:[entry('/cached.svg',{transferSize:0}),entry('/unknown.css',{transferSize:0,encodedBodySize:0,decodedBodySize:0})]});
  assert.equal(result.svgTransferBytes,0);
  assert.equal(result.svgDecodedBytes,200);
  assert.equal(result.cssKnownSizes,0);
  assert.equal(Object.hasOwn(result,'cssDecodedBytes'),false);
});
