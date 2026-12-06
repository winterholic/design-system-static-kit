import test from 'node:test';
import assert from 'node:assert/strict';
import {readTypeWorkspace,typeCatalogHref} from './type-catalog-state.mjs';
test('focused workspaces take precedence and old stateful URLs remain compatible',()=>{
  for(const view of ['catalog','specimen','compare']) assert.equal(readTypeWorkspace(new URLSearchParams('system=doc-essay&with=work-insight&view='+view)),view);
  assert.equal(readTypeWorkspace(new URLSearchParams()),'catalog');
  assert.equal(readTypeWorkspace(new URLSearchParams('system=doc-essay')),'legacy');
  assert.equal(readTypeWorkspace(new URLSearchParams('with=work-insight')),'legacy');
  assert.equal(typeCatalogHref('system=doc-essay&with=work-insight&mode=dark',{view:'compare'}),'/materials/typography?system=doc-essay&with=work-insight&mode=dark&view=compare');
});
