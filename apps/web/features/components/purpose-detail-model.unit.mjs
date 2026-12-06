import test from 'node:test';
import assert from 'node:assert/strict';
import {purposeDetailTabs, purposeDetailTab, purposeTabHref, purposeSpecimens} from './purpose-detail-model.mjs';
const family = {variants:{emphasis:['normal','featured']},props:{size:['small','large'],state:['default','disabled']},states:['default','disabled']};
test('purpose tabs share the legacy vocabulary and only advertise supported axes', () => {
  assert.deepEqual(purposeDetailTabs(family).map(x=>x.id), ['overview','variants','states','sizes','playground','code','accessibility','composition']);
  assert.equal(purposeDetailTab('tokens',family),'playground');
  assert.equal(purposeDetailTab(null,family),'playground');
  assert.equal(purposeDetailTabs({}).some(x=>x.id==='states'||x.id==='sizes'),false);
});
test('tab navigation preserves exact component selection and keeps presentation out of legacy default URLs', () => {
  const href='/components/purpose/card/pricing?visual=bold&p_size=large&c_plan=Team';
  const next=purposeTabHref(href,'code');
  assert.equal(next,href+'&tab=code');
  assert.equal(purposeTabHref(next,'playground'),href);
});
test('specimens compare registered values on their own axes only', () => {
  assert.deepEqual(purposeSpecimens(family,'variants'),[{source:'variant',axis:'emphasis',values:['normal','featured']}]);
  assert.deepEqual(purposeSpecimens(family,'states'),[{source:'props',axis:'state',values:['default','disabled']}]);
  assert.deepEqual(purposeSpecimens(family,'sizes'),[{source:'props',axis:'size',values:['small','large']}]);
});
