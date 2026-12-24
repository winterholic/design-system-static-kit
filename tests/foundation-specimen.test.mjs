import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleFoundationSpecimen, FOUNDATION_SPECIMEN_SCHEMA, SPACING_MATERIALS, ICON_MATERIALS, SPACING_ROLES} from '../src/service/index.mjs';
import {spacingCSS,renderSpacingSample} from '../src/platform/data/spacing.mjs';
import {iconCSS,renderAreaIcon} from '../src/platform/data/icons.mjs';
const req=(material,mode='light')=>({schema:FOUNDATION_SPECIMEN_SCHEMA,material,mode});
test('all registered foundation specimens use the exact Core renderer and replay files in both modes',()=>{
 const hashes=new Set();
 for(const material of [...SPACING_MATERIALS,...ICON_MATERIALS])for(const mode of ['light','dark']){
  const r=assembleFoundationSpecimen(req(material.id,mode));assert.equal(r.ok,true,material.id);
  const {files}=r.value;assert.deepEqual(assembleFoundationSpecimen(JSON.parse(files['request.json'])),r,material.id);
  assert.deepEqual(Object.keys(files),['index.html','tokens.css','tokens.json','request.json','manifest.json']);
  const manifest=JSON.parse(files['manifest.json']);assert.equal(manifest.scope,'standalone-foundation-specimen');assert.equal(manifest.material,material.id);assert.equal(manifest.mode,mode);
  assert.equal(JSON.parse(files['request.json']).material,material.id);assert.ok(files['index.html'].includes(files['tokens.css']));
  assert.match(files['index.html'],/Content-Security-Policy/);assert.doesNotMatch(files['index.html'],/<script|(?:src|href)="https?:/i);
  assert.ok(!hashes.has(files['index.html']));hashes.add(files['index.html']);
  if(material.kind==='spacing'){
    assert.ok(files['tokens.css'].includes(spacingCSS(material)));
    assert.ok(files['index.html'].includes(renderSpacingSample(material)));
    assert.deepEqual(manifest.roles,SPACING_ROLES.map(r=>r.id));assert.deepEqual(JSON.parse(files['tokens.json']).spacing,material.tokens);
  }else{
    assert.ok(files['tokens.css'].includes(iconCSS(material)));
    assert.deepEqual(manifest.symbols,material.symbols);
    for(const symbol of material.symbols){
      assert.ok(files['index.html'].includes(renderAreaIcon(material,{symbol,label:symbol})));
      assert.ok(files['index.html'].includes(renderAreaIcon(material,{symbol,size:'sm'})));
    }
  }
 }
 assert.equal(hashes.size,38,'three densities and sixteen icon areas in both modes');
});
test('invalid selections and arbitrary code input are rejected with no files',()=>{
 for(const request of [null,{},[],req('spacing:unknown'),req('icon:home'),req('palette:static-kit'),req('spacing:comfortable','auto'),req('<script>'),{...req('spacing:comfortable'),html:'<script>alert(1)</script>'},{...req('spacing:comfortable'),tokens:{color:'red'}},{...req('icon:area-action'),symbol:'home'},{...req('icon:area-navigation'),schema:'other'}]){
  const result=assembleFoundationSpecimen(request);assert.equal(result.ok,false,JSON.stringify(request));assert.ok(result.errors.length);assert.equal(result.value,undefined);
 }
});
