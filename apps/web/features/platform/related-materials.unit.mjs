import test from 'node:test';
import assert from 'node:assert/strict';
import {relatedKind,relationAnchors,relatedMaterialHref,slotMaterialHref} from '../materials/related-materials.mjs';
test('relationship queries admit only requested supported kinds and remove same-kind anchors',()=>{
  assert.equal(relatedKind('palette',['palette','family']),'palette');
  assert.equal(relatedKind('type-system',['palette']),null);
  assert.equal(relatedKind('unknown',['unknown']),null);
  assert.deepEqual(relationAnchors(['family:soft','type-system:tech-erp','palette:ocean-cool','palette:ocean-cool'],'family'),['type-system:tech-erp','palette:ocean-cool']);
});
test('relation links use existing canonical material routes, preserve mode and avoid implicit palette assembly',()=>{
  assert.equal(relatedMaterialHref('palette:ocean-cool','dark'),'/materials/color?palette=ocean-cool&mode=dark&tab=sets&browse=1');
  assert.equal(relatedMaterialHref('type-system:tech-erp','dark'),'/materials/typography?system=tech-erp&view=specimen&mode=dark');
  assert.equal(relatedMaterialHref('family:soft','light'),'/components?q=family%3Asoft&kind=family');
  assert.equal(relatedMaterialHref('unknown:example','light'),null);
});

test('slot navigation preserves declared purpose/group/layout identities',()=>{
  assert.equal(slotMaterialHref('purpose:card.feature'),'/components/purpose/card/feature');
  assert.equal(slotMaterialHref('group:card'),'/components?q=purpose%3Acard.&kind=purpose-family');
  assert.equal(slotMaterialHref('layout:equal-grid'),'/components/layout:equal-grid');
  assert.equal(slotMaterialHref('group:../wrong'),null);
});
