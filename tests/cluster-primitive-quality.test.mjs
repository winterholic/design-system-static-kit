import test from 'node:test';
import assert from 'node:assert/strict';
import {selectedClusterPrimitiveProof} from '../scripts/materials/cluster-primitive-proof.mjs';
import {clusterPrimitiveSelection, clusterPrimitiveHref, renderClusterPrimitive} from '../apps/web/features/platform/cluster-primitive-studio.mjs';

test('Cluster explicitly selects existing wrapping primitive in registered ERP toolbar for actions and tags', () => {
  const proof = selectedClusterPrimitiveProof();
  assert.equal(proof.ok, true, JSON.stringify(proof));
  assert.equal(proof.primitive, 'layout-primitive:cluster');
  assert.equal(proof.pattern, 'pattern:erp-workspace');
  assert.equal(proof.slot, 'toolbar');
  assert.equal(proof.records.length, 4);
  for (const row of proof.records) {
    assert.equal(row.ok, true, JSON.stringify(row));
    assert.equal(row.items, row.kind === 'actions' ? 3 : 7);
    assert.ok(row.htmlBytes > 0 && row.cssBytes > 0);
    assert.match(row.outputHash, /^[a-f0-9]{64}$/);
  }
  assert.equal(selectedClusterPrimitiveProof('layout-primitive:stack'), null);
});

test('Cluster selected route rejects invalid and duplicate choice; exact Core files replay', () => {
  const defaults = clusterPrimitiveSelection(new URLSearchParams());
  assert.deepEqual(defaults, {kind:'actions', mode:'light'});
  assert.equal(clusterPrimitiveSelection(new URLSearchParams('kind=actions&kind=tags')), null);
  assert.equal(clusterPrimitiveSelection(new URLSearchParams('kind=tags&extra=1')), null);
  assert.equal(clusterPrimitiveSelection(new URLSearchParams('kind=tags&mode=dark&mode=light')), null);
  for (const [kind, mode] of [['actions','dark'],['tags','light']]) {
    const sel = {kind,mode};
    const roundtrip = clusterPrimitiveSelection(new URL(clusterPrimitiveHref(sel),'https://local.invalid').searchParams);
    assert.deepEqual(roundtrip,sel);
    const out = renderClusterPrimitive(sel);
    assert.equal(out.ok,true,JSON.stringify(out));
    assert.equal(out.files['index.html'],out.html);
    assert.equal(out.files['tokens.css'],out.css);
    assert.deepEqual(JSON.parse(out.files['blueprint.json']),out.blueprint);
  }
  assert.equal(renderClusterPrimitive({kind:'grid',mode:'light'}).ok,false);
  assert.equal(renderClusterPrimitive({kind:'actions',mode:'auto'}).ok,false);
});
