import test from 'node:test';
import assert from 'node:assert/strict';
import * as service from '@winterholic/design-system-static-kit/service';
import * as colorState from './color-workbench-state.mjs';
const {purposeForContexts}=colorState;

const purposes = [
  {id:'saas-landing',context:'landing'},
  {id:'work-dashboard',context:'dashboard'},
  {id:'editorial-docs',context:'docs'},
  {id:'commerce',context:'commerce'},
];

const assemble = (purpose, palette, subtokenSet, mode='light') => service.assembleDesign({
  purpose, palette, subtokenSet, mode, candidates:1,
}, {include:['tokens','manifest']});

test('static-kit analytics is not accepted as SaaS landing but assembles as a dashboard', () => {
  const palette='palette:static-kit', set='subtoken-set:analytics';
  const proposal=service.proposeSubtokenSets({palette});
  assert.equal(proposal.ok,true);
  assert.ok(proposal.value.candidates.some(candidate=>candidate.set===set));
  const mismatch=assemble('saas-landing',palette,set);
  assert.equal(mismatch.ok,false);
  assert.ok(mismatch.errors.some(error=>error.code==='P_ATTR_CONTEXT'));

  const purpose=purposeForContexts(['dashboard','data'],purposes);
  assert.equal(purpose.id,'work-dashboard');
  const result=assemble(purpose.id,palette,set);
  assert.equal(result.ok,true,JSON.stringify(result.errors));
  assert.equal(result.value.candidates[0].value.manifest.mode,'light');
  assert.ok(Object.keys(result.value.candidates[0].value.tokens).length>0);
});

test('analytics assembles in both modes and representative generic and commerce proposals agree with Core assembly', () => {
  for (const mode of ['light','dark']) {
    const analytics=assemble('work-dashboard','palette:static-kit','subtoken-set:analytics',mode);
    assert.equal(analytics.ok,true,`${mode}: ${JSON.stringify(analytics.errors)}`);
    assert.equal(analytics.value.candidates[0].value.manifest.mode,mode);
  }

  for (const palette of ['palette:static-kit','palette:magenta-vivid']) {
    const proposal=service.proposeSubtokenSets({palette});
    assert.equal(proposal.ok,true,`Core proposal failed for ${palette}`);
    assert.ok(proposal.value.candidates.some(candidate=>candidate.set==='subtoken-set:standard'));
    if (palette==='palette:static-kit') assert.ok(proposal.value.candidates.some(candidate=>candidate.set==='subtoken-set:analytics'));
    if (palette==='palette:magenta-vivid') assert.ok(proposal.value.candidates.some(candidate=>candidate.set==='subtoken-set:commerce-vivid'));

    for (const candidate of proposal.value.candidates) {
      const detail=service.getPlatformMaterial({id:candidate.set});
      assert.equal(detail.ok,true,`missing set ${candidate.set}`);
      const purpose=purposeForContexts(detail.value.contexts,purposes)?.id;
      assert.ok(purpose,`no purpose for ${candidate.set}`);
      const purposeContext=purposes.find(item=>item.id===purpose).context;
      const typeFit=service.recommendMaterials({kind:'type-system',selected:[palette,candidate.set],context:purposeContext,fit:true});
      assert.equal(typeFit.ok,true,`type recommendation failed for ${purpose}/${candidate.set}`);
      const type=typeFit.value.ranked[0]?.id;
      assert.ok(type,`no type system recommended for ${purpose}/${candidate.set}`);

      for (const mode of ['light','dark']) {
        const result=service.assembleDesign({purpose,palette,subtokenSet:candidate.set,typeSystem:type,mode,candidates:1},{include:['tokens','manifest']});
        assert.equal(result.ok,true,`${purpose}/${palette}/${candidate.set}/${mode}: ${JSON.stringify(result.errors)}`);
        assert.equal(result.value.candidates[0].value.manifest.mode,mode);
        assert.ok(Object.keys(result.value.candidates[0].value.tokens).length>0);
      }
    }
  }
});

test('purpose selection follows the registered set contexts, with deterministic fallback for general sets', () => {
  assert.equal(purposeForContexts(['dashboard','data'],purposes).id,'work-dashboard');
  assert.equal(purposeForContexts(['commerce','listing'],purposes).id,'commerce');
  assert.equal(purposeForContexts(['docs','article'],purposes).id,'editorial-docs');
  assert.equal(purposeForContexts(['general'],purposes).id,'saas-landing');
});
