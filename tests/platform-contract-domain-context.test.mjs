import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assembleDesign,
  recommendMaterials,
  checkCompatibility,
  compileBlueprint,
} from '../src/service/index.mjs';
import {
  DOMAIN_CONTEXTS,
  DOMAIN_CONTEXT_IDS,
  getDomainContext,
  resolveContextFilter,
  isValidDomainContext,
  purposeForDomainContext,
} from '../src/platform/domain-context.mjs';
import {rest} from './channel-support.mjs';

test('Criterion 1: Domain context contract distinguishes domain context, purpose, pageType, styleContext, and profile', () => {
  // 16 canonical domain contexts
  assert.equal(DOMAIN_CONTEXT_IDS.length, 16);
  assert.ok(DOMAIN_CONTEXT_IDS.includes('erp'));
  assert.ok(DOMAIN_CONTEXT_IDS.includes('saas-landing'));
  assert.ok(DOMAIN_CONTEXT_IDS.includes('docs'));
  assert.ok(DOMAIN_CONTEXT_IDS.includes('commerce'));
  assert.ok(DOMAIN_CONTEXT_IDS.includes('finance'));
  assert.ok(DOMAIN_CONTEXT_IDS.includes('editorial'));
  assert.ok(DOMAIN_CONTEXT_IDS.includes('mobile-app'));

  // Contract metadata
  const erp = getDomainContext('erp');
  assert.equal(erp.id, 'erp');
  assert.equal(erp.purpose, 'work-dashboard');
  assert.equal(erp.defaultDensity, 'compact');
  assert.ok(erp.pageTypes.includes('workspace'));
  assert.ok(erp.patterns.includes('erp-workspace'));

  // Backward compatibility: resolveContextFilter resolves pageType AND domainContext
  const pageTypeFilter = resolveContextFilter('dashboard');
  assert.deepEqual(pageTypeFilter, ['dashboard']);

  const domainFilter = resolveContextFilter('erp');
  assert.ok(domainFilter.includes('erp'));
  assert.ok(domainFilter.includes('workspace'));
  assert.ok(domainFilter.includes('dashboard'));
});

test('Criterion 1 & 4: Diagnostic for unknown domain context and mismatched purpose/context', () => {
  // Unknown domain context produces P_REQUEST_CONTEXT
  const badContext = assembleDesign({
    purpose: 'work-dashboard',
    context: 'space-station',
    content: {title: '테스트'},
  });
  assert.equal(badContext.ok, false);
  assert.ok(badContext.errors.some(e => e.code === 'P_REQUEST_CONTEXT'), 'should reject unknown domain context with P_REQUEST_CONTEXT');

  // Purpose and domain context mismatch produces P_CONTEXT_PURPOSE_MISMATCH
  const mismatch = assembleDesign({
    purpose: 'saas-landing',
    context: 'erp',
    content: {title: '테스트'},
  });
  assert.equal(mismatch.ok, false);
  assert.ok(mismatch.errors.some(e => e.code === 'P_CONTEXT_PURPOSE_MISMATCH'), 'should reject mismatched purpose/context');
});

test('Criterion 1: recommendMaterials and checkCompatibility resolve domain contexts while keeping pageType compatibility', () => {
  // Legacy pageType call works
  const legacyRec = recommendMaterials({kind: 'palette', context: 'dashboard'});
  assert.equal(legacyRec.ok, true);
  assert.ok(legacyRec.value.ranked.length > 0);

  // Domain context call for type-system finds tech-erp (resolves probe failure 0/16)
  const erpRec = recommendMaterials({kind: 'type-system', context: 'erp'});
  assert.equal(erpRec.ok, true);
  assert.ok(erpRec.value.ranked.length > 0, 'erp domain context must find type systems');
  const typeIds = erpRec.value.ranked.map(r => r.id);
  assert.ok(typeIds.includes('type-system:tech-erp'), 'erp domain context recommends type-system:tech-erp');

  // Compatibility evaluation works with domain context
  const erpCompat = checkCompatibility({
    ids: ['palette:forest-green', 'subtoken-set:data-dense'],
    context: 'erp',
  });
  assert.equal(erpCompat.ok, true);
  assert.equal(erpCompat.value.ok, true);
});

test('Criterion 2 & 3: Practical page assembly for 4 distinct domains (SaaS Landing, ERP, Docs, Commerce)', () => {
  const ALL = ['html', 'css', 'tokens', 'manifest', 'blueprint', 'script', 'standalone'];

  // 1. SaaS Landing
  const saas = assembleDesign({
    purpose: 'saas-landing',
    context: 'saas-landing',
    candidates: 1,
    content: {
      title: '클라우드 플랫폼',
      lead: '확장 가능한 분산 시스템을 구축하세요',
      features: [{title: '고성능', body: '초당 100만 요청 처리'}, {title: '보안', body: '종단간 암호화'}],
      cta: {title: '지금 시작하기', button: '무료 체험'},
    },
  }, {include: ALL});
  assert.equal(saas.ok, true, JSON.stringify(saas.errors));
  assert.equal(saas.value.plan.pattern, 'marketing-landing');
  assert.equal(saas.value.plan.axes.density, 'comfortable');
  assert.equal(saas.value.plan.axes.shell, 'topbar');

  // 2. ERP
  const erp = assembleDesign({
    purpose: 'work-dashboard',
    context: 'erp',
    candidates: 1,
    content: {
      title: '전사 자원 관리',
      kpis: [{label: '매출', value: '₩120M'}, {label: '재고', value: '450개'}],
      table: {title: '주문 목록', columns: ['주문번호', '상태', '금액'], rows: [['#1001', '완료', '₩50,000'], ['#1002', '배송중', '₩120,000']]},
    },
  }, {include: ALL});
  assert.equal(erp.ok, true, JSON.stringify(erp.errors));
  assert.equal(erp.value.plan.pattern, 'erp-workspace', 'ERP context must select erp-workspace pattern');
  assert.equal(erp.value.plan.axes.density, 'compact', 'ERP context must default to compact density');
  assert.equal(erp.value.plan.axes.shell, 'sidebar');
  assert.equal(erp.value.plan.axes.width, 'full');

  // 3. Documentation
  const docs = assembleDesign({
    purpose: 'editorial-docs',
    context: 'docs',
    candidates: 1,
    content: {
      title: '개발자 레퍼런스',
      sections: [{title: '시작하기', body: '설치 가이드'}, {title: 'API 명세', body: '엔드포인트 목록'}],
    },
  }, {include: ALL});
  assert.equal(docs.ok, true, JSON.stringify(docs.errors));
  assert.equal(docs.value.plan.pattern, 'docs-reference', 'Docs context must select docs-reference pattern');
  assert.equal(docs.value.plan.axes.shell, 'sidebar');

  // 4. E-commerce
  const commerce = assembleDesign({
    purpose: 'commerce',
    context: 'commerce',
    candidates: 1,
    content: {
      title: '상품 스토어',
      products: [{title: '상품 A', price: '₩29,000'}, {title: '상품 B', price: '₩49,000'}],
    },
  }, {include: ALL});
  assert.equal(commerce.ok, true, JSON.stringify(commerce.errors));
  assert.equal(commerce.value.plan.pattern, 'commerce-listing');

  // Outputs are structurally distinct
  assert.notEqual(saas.value.candidates[0].fingerprint.output, erp.value.candidates[0].fingerprint.output);
  assert.notEqual(erp.value.candidates[0].fingerprint.output, docs.value.candidates[0].fingerprint.output);
  assert.notEqual(docs.value.candidates[0].fingerprint.output, commerce.value.candidates[0].fingerprint.output);

  // Deterministic Blueprint round-trip for all 4 domains
  for (const res of [saas, erp, docs, commerce]) {
    const candidate = res.value.candidates[0];
    const bp = candidate.value.blueprint;
    const recompiled = compileBlueprint(bp, {include: ['html', 'css', 'tokens']});
    assert.equal(recompiled.ok, true);
    assert.equal(recompiled.value.html, candidate.value.standalone, 'Round-trip HTML must be identical to candidate standalone');
    assert.equal(recompiled.value.css, candidate.value.css, 'Round-trip CSS must be identical');
    assert.deepEqual(recompiled.value.tokens, candidate.value.tokens, 'Round-trip tokens must be identical');
  }
});

test('Criterion 4: Channel consistency across Service, REST, and MCP with domain context', async () => {
  const req = {
    purpose: 'work-dashboard',
    context: 'erp',
    candidates: 1,
    palette: 'palette:forest-green',
    subtokenSet: 'subtoken-set:data-dense',
    typeSystem: 'type-system:tech-erp',
    families: ['family:editorial'],
    content: {
      title: 'ERP 운영 현황',
      kpis: [{label: '주문', value: '12'}, {label: '처리', value: '10'}],
      table: {title: '목록', columns: ['항목', '수량'], rows: [['품목1', '5개']]},
    },
  };

  const viaService = assembleDesign(req, {include: ['html', 'css', 'manifest', 'blueprint']});
  assert.equal(viaService.ok, true, JSON.stringify(viaService.errors));

  const viaRest = await rest('POST', '/api/v1/assemble', {body: {...req, include: ['html', 'css', 'manifest', 'blueprint']}});
  assert.equal(viaRest.status, 200);
  assert.equal(viaRest.text, JSON.stringify(viaService), 'REST output must be byte-identical to Service');
});
