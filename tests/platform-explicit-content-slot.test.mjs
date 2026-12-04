import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlatform, assemblePage} from '../src/platform/index.mjs';
import {getPurposeFamily} from '../src/platform/families/index.mjs';
import {compileBlueprint} from '../src/service/index.mjs';

const env = createPlatform();
const component = (id, slot, uid) => {
  const f = getPurposeFamily(id);
  return {purpose: id, slot, id: uid, variant: f.example.variant, props: f.example.props, content: f.example.content};
};

test('explicit editorial body supports registered information components without replacing prose', () => {
  const request = {purpose: 'editorial-docs', pattern: 'editorial-article', candidates: 1,
    content: {title: '사용 안내', sections: [{title: '기존 설명', body: '기존 본문은 보존됩니다.'}]},
    components: [component('purpose:info.accordion', 'body', 'help-accordion')]};
  const r = assemblePage(request, env);
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.ok(r.value.html.includes('기존 본문은 보존됩니다.'));
  assert.match(r.value.html, /data-purpose="info\.accordion"/);
  assert.ok(r.value.blueprint.materials.purposes.some(p => p.id === 'purpose:info.accordion' && p.uid === 'help-accordion'));
  const replay = compileBlueprint(r.value.blueprint, {include: ['html', 'css']});
  assert.equal(replay.ok, true, JSON.stringify(replay.errors));
  assert.equal(replay.value.html, r.value.standalone);
  assert.equal(replay.value.css, r.value.css);
});

test('explicit KPI cards in insights do not suppress the existing KPI content', () => {
  const request = {purpose: 'work-dashboard', pattern: 'dashboard-grid', candidates: 1,
    content: {kpis: [{label: '기존 지표 A', value: '11'}, {label: '기존 지표 B', value: '22'}]},
    components: [component('purpose:card.kpi', 'insights', 'extra-kpi-a'), component('purpose:card.kpi', 'insights', 'extra-kpi-b')]};
  const r = assemblePage(request, env);
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.match(r.value.html, /기존 지표 A/);
  assert.match(r.value.html, /기존 지표 B/);
  assert.equal(r.value.blueprint.materials.purposes.filter(p => p.id === 'purpose:card.kpi').length, 4);
});

test('section fallback does not bypass explicit header placement restrictions', () => {
  const r = assemblePage({purpose: 'editorial-docs', pattern: 'editorial-article', candidates: 1,
    content: {sections: [{title: '본문', body: '설명'}]},
    components: [component('purpose:info.accordion', 'header', 'invalid-header')]}, env);
  assert.equal(r.ok, false);
  assert.ok(r.diagnostics.some(d => d.code === 'P_PAGE_SLOT'));
});
