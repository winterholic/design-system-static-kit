import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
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
import {platformEnv} from '../src/platform/compile.mjs';
import {pageTypeIds} from '../src/catalog/pagetypes.mjs';
import {PURPOSES} from '../src/platform/page-content.mjs';
import {PATTERNS} from '../src/profiles/data.mjs';
import {rest, mcpConnect} from './channel-support.mjs';

const sha256 = text => createHash('sha256').update(text).digest('hex');

test('Criterion 1: Context-unspecified responses and deliverables byte-match c4e07be5d across all 4 purposes', () => {
  const kpis = n => Array.from({length: n}, (_, i) => ({label: `지표 ${i + 1}`, value: String(10 + i)}));
  const REQUESTS = [
    {
      purpose: 'work-dashboard',
      candidates: 1,
      palette: 'palette:forest-green',
      subtokenSet: 'subtoken-set:standard',
      typeSystem: 'type-system:work-insight',
      families: ['family:editorial'],
      content: {title: '운영 현황', kpis: kpis(4), table: {title: '작업', columns: ['작업', '담당'], rows: [['a', 'b']]}},
      expectedSha: '238b83cd3c151e4dbbb75b77fd66a27e89b135d1f7fef929ecc28ec98222a516',
      expectedBytes: 256908,
    },
    {
      purpose: 'saas-landing',
      candidates: 1,
      content: {features: [{title: 'A', body: 'a'}, {title: 'B', body: 'b'}]},
      expectedSha: 'f0d57954f660af7481415f120d1ce6ad1ba0045885a591828a616f5683415342',
      expectedBytes: 265384,
    },
    {
      purpose: 'editorial-docs',
      candidates: 1,
      content: {title: '글', sections: [{title: '하나', body: '본문'}]},
      expectedSha: '41b118626f44de018c66628795993e4973fa339e47bfc428e11264f0557e6566',
      expectedBytes: 182598,
    },
    {
      purpose: 'commerce',
      candidates: 1,
      content: {products: [{title: '가', price: '1원'}, {title: '나', price: '2원'}]},
      expectedSha: '1fba37b1f53835e805d21c03fc31a2e0048fb2d6618d48bfb241afa8e8c2da81',
      expectedBytes: 229952,
    },
  ];

  const INCLUDE = ['html', 'css', 'tokens', 'manifest', 'blueprint', 'script', 'standalone'];

  for (const {expectedSha, expectedBytes, ...req} of REQUESTS) {
    const res = assembleDesign(req, {include: INCLUDE});
    assert.equal(res.ok, true, `purpose ${req.purpose} must succeed: ${JSON.stringify(res.errors)}`);
    // Ensure domainContext is not leaked as null in plan
    assert.equal(res.value.plan.domainContext, undefined, `${req.purpose}: plan.domainContext must be omitted when unspecified`);

    const jsonText = JSON.stringify(res);
    assert.equal(jsonText.length, expectedBytes, `${req.purpose}: serialized response bytes must exactly match baseline`);
    assert.equal(sha256(jsonText), expectedSha, `${req.purpose}: SHA-256 must match c4e07be5d reference hash`);
  }
});

test('Criterion 1: Distinguish Docs and Commerce domain context vs existing pageType contract', () => {
  // Existing pageType contract is preserved:
  // When 'docs' or 'commerce' is passed as context without domain indication, it resolves only the pageType
  const pageTypeDocs = resolveContextFilter('docs');
  assert.deepEqual(pageTypeDocs, ['docs'], 'Legacy pageType docs must resolve strictly to [docs]');

  const pageTypeCommerce = resolveContextFilter('commerce');
  assert.deepEqual(pageTypeCommerce, ['commerce'], 'Legacy pageType commerce must resolve strictly to [commerce]');

  // Explicit domain context input:
  // Using 'domain:' prefix or domainContext option expands domain and all its pageTypes
  const domainDocs = resolveContextFilter('domain:docs');
  assert.ok(domainDocs.includes('docs'));
  assert.ok(domainDocs.includes('article'));

  const domainCommerce = resolveContextFilter('domain:commerce');
  assert.ok(domainCommerce.includes('commerce'));
  assert.ok(domainCommerce.includes('listing'));

  const domainDocsFlag = resolveContextFilter('docs', {isDomain: true});
  assert.deepEqual(domainDocsFlag, domainDocs);

  // recommendMaterials with existing pageType vs explicit domainContext
  const pageTypeRec = recommendMaterials({kind: 'type-system', context: 'docs'});
  assert.equal(pageTypeRec.ok, true);
  // Existing pageType call does not give domain prefers boost
  assert.ok(!pageTypeRec.value.ranked[0]?.reasons?.some(r => r.from === 'docs'));

  const domainRec = recommendMaterials({kind: 'type-system', domainContext: 'docs'});
  assert.equal(domainRec.ok, true);
  assert.ok(domainRec.value.ranked.length > 0);
  const preferredTs = domainRec.value.ranked.find(r => r.id === 'type-system:doc-dev-docs');
  assert.ok(preferredTs, 'type-system:doc-dev-docs must be recommended for docs domain context');
  assert.ok(preferredTs.reasons.some(r => r.from === 'docs' && r.type === 'prefers'));

  // checkCompatibility accepts domainContext
  const domainCompat = checkCompatibility({
    ids: ['palette:forest-green', 'subtoken-set:data-dense'],
    domainContext: 'erp',
  });
  assert.equal(domainCompat.ok, true);
  assert.equal(domainCompat.value.ok, true);
});

test('Criterion 2: Contrast SaaS, ERP, Docs, Commerce with context-unspecified assembly on same fixed content', () => {
  const kpis = n => Array.from({length: n}, (_, i) => ({label: `지표 ${i + 1}`, value: String(10 + i)}));
  const PAIRS = [
    {
      name: 'SaaS',
      purpose: 'saas-landing',
      context: 'saas-landing',
      content: {title: '클라우드 플랫폼', features: [{title: '고성능', body: '초당 100만 요청'}, {title: '보안', body: '암호화'}]},
    },
    {
      name: 'ERP',
      purpose: 'work-dashboard',
      context: 'erp',
      content: {title: '전사 자원 관리', kpis: kpis(4), table: {title: '주문', columns: ['주문번호', '금액'], rows: [['#101', '₩50,000']]}},
    },
    {
      name: 'Docs',
      purpose: 'editorial-docs',
      context: 'docs',
      content: {title: '개발자 레퍼런스', sections: [{title: '시작하기', body: '설치 가이드'}, {title: 'API 명세', body: '엔드포인트 목록'}]},
    },
    {
      name: 'Commerce',
      purpose: 'commerce',
      context: 'commerce',
      content: {title: '상품 스토어', products: [{title: '상품 A', price: '₩29,000'}, {title: '상품 B', price: '₩49,000'}]},
    },
  ];

  const ALL = ['html', 'css', 'tokens', 'manifest', 'blueprint', 'script', 'standalone'];

  for (const pair of PAIRS) {
    const withCtx = assembleDesign({purpose: pair.purpose, context: pair.context, candidates: 1, content: pair.content}, {include: ALL});
    const noCtx = assembleDesign({purpose: pair.purpose, candidates: 1, content: pair.content}, {include: ALL});

    assert.equal(withCtx.ok, true, `${pair.name} withCtx failed: ${JSON.stringify(withCtx.errors)}`);
    assert.equal(noCtx.ok, true, `${pair.name} noCtx failed: ${JSON.stringify(noCtx.errors)}`);

    const candWith = withCtx.value.candidates[0];
    const candNo = noCtx.value.candidates[0];

    const htmlDiff = candWith.value.html !== candNo.value.html;
    const cssDiff = candWith.value.css !== candNo.value.css;

    assert.ok(htmlDiff || cssDiff, `${pair.name} must show actual HTML or CSS output difference between with-context and without-context`);

    // Deterministic Blueprint round-trip check
    const bp = candWith.value.blueprint;
    const recompiled = compileBlueprint(bp, {include: ['html', 'css', 'tokens']});
    assert.equal(recompiled.ok, true, `${pair.name} round-trip compilation must succeed`);
    assert.equal(recompiled.value.html, candWith.value.standalone, `${pair.name} round-trip HTML must be identical`);
    assert.equal(recompiled.value.css, candWith.value.css, `${pair.name} round-trip CSS must be identical`);
    assert.deepEqual(recompiled.value.tokens, candWith.value.tokens, `${pair.name} round-trip tokens must be identical`);
  }

  // Explicit material selection and validation are preserved
  const explicit = assembleDesign({
    purpose: 'work-dashboard',
    context: 'erp',
    palette: 'palette:forest-green',
    subtokenSet: 'subtoken-set:data-dense',
    typeSystem: 'type-system:tech-erp',
    families: ['family:editorial'],
    candidates: 1,
    content: {title: '명시 재료 검증', kpis: kpis(2)},
  }, {include: ['manifest']});
  assert.equal(explicit.ok, true);
  assert.equal(explicit.value.candidates[0].selection.palette, 'palette:forest-green');
  assert.equal(explicit.value.candidates[0].selection.subtokenSet, 'subtoken-set:data-dense');
  assert.equal(explicit.value.candidates[0].selection.typeSystem, 'type-system:tech-erp');
});

test('Criterion 3: Contract audit - registered materials, pageTypes, unsupported patterns, mobile state, and deep immutability', () => {
  const {registry} = platformEnv();

  // 1. All preferred materials in DOMAIN_CONTEXTS must be registered (no dangling IDs like subtoken-set:brand-tinted)
  for (const [id, ctx] of Object.entries(DOMAIN_CONTEXTS)) {
    for (const ts of ctx.preferredTypeSystems ?? []) {
      assert.ok(registry.has(ts), `${id}: preferred type system ${ts} must be registered in platform registry`);
    }
    for (const st of ctx.preferredSubtokenSets ?? []) {
      assert.ok(registry.has(st), `${id}: preferred subtoken set ${st} must be registered in platform registry`);
      assert.notEqual(st, 'subtoken-set:brand-tinted', `${id}: subtoken-set:brand-tinted is unregistered, must be subtoken-set:tinted`);
    }
    for (const f of ctx.preferredFamilies ?? []) {
      assert.ok(registry.has(f), `${id}: preferred family ${f} must be registered in platform registry`);
    }
  }

  // 2. Audit known unregistered pageTypes in domainContexts vs registered pageTypes
  const knownUnregisteredPageTypes = new Set(['workspace', 'detail', 'checkout', 'feed']);
  for (const [id, ctx] of Object.entries(DOMAIN_CONTEXTS)) {
    for (const pt of ctx.pageTypes ?? []) {
      const isRegistered = pageTypeIds.includes(pt);
      const isKnownUnregistered = knownUnregisteredPageTypes.has(pt);
      assert.ok(isRegistered || isKnownUnregistered, `${id}: unexpected unregistered pageType ${pt}`);
    }
  }

  // 3. Audit known unsupported pattern declarations across domains
  const knownUnconnectedPatterns = new Set(['admin-settings', 'mobile-navigation', 'mobile-form', 'dashboard-grid']);
  for (const [id, ctx] of Object.entries(DOMAIN_CONTEXTS)) {
    const purpose = PURPOSES[ctx.purpose];
    for (const pat of ctx.patterns ?? []) {
      assert.ok(PATTERNS[pat], `${id}: pattern ${pat} must exist in PATTERNS registry`);
      const isConnected = purpose.patterns.includes(pat);
      const isKnownUnconnected = knownUnconnectedPatterns.has(pat);
      assert.ok(isConnected || isKnownUnconnected, `${id}: pattern ${pat} must either be in purpose or a known unconnected pattern`);
    }
  }

  // 4. Mobile app reflects current state (partial, not implemented, non-null deficiencies)
  const mobile = getDomainContext('mobile-app');
  assert.equal(mobile.status, 'partial', 'mobile-app status must reflect current state (partial)');
  assert.ok(typeof mobile.deficiencies === 'string' && mobile.deficiencies.length > 0, 'mobile-app deficiencies must document lack of mobile-only templates');

  // 5. Original 16 domain contexts preserved
  assert.equal(DOMAIN_CONTEXT_IDS.length, 16);
  const expected16 = [
    'saas-landing', 'marketing', 'erp', 'crm', 'pms', 'admin', 'finance', 'analytics',
    'commerce', 'editorial', 'docs', 'devtool', 'mobile-app', 'social', 'education', 'wellness',
  ];
  assert.deepEqual([...DOMAIN_CONTEXT_IDS].sort(), [...expected16].sort());

  // Preserved deficiencies for partial domains
  for (const id of ['marketing', 'crm', 'pms', 'admin', 'analytics', 'devtool', 'social', 'education', 'wellness']) {
    const ctx = getDomainContext(id);
    assert.equal(ctx.status, 'partial', `${id} must remain partial`);
    assert.ok(ctx.deficiencies, `${id} must preserve documented deficiency`);
  }

  // 6. Deep immutability of DOMAIN_CONTEXTS
  assert.ok(Object.isFrozen(DOMAIN_CONTEXTS), 'DOMAIN_CONTEXTS must be frozen');
  for (const ctx of Object.values(DOMAIN_CONTEXTS)) {
    assert.ok(Object.isFrozen(ctx), `${ctx.id} object must be deeply frozen`);
    assert.ok(Object.isFrozen(ctx.pageTypes), `${ctx.id}.pageTypes must be frozen`);
    assert.ok(Object.isFrozen(ctx.patterns), `${ctx.id}.patterns must be frozen`);
    assert.ok(Object.isFrozen(ctx.allowedDensities), `${ctx.id}.allowedDensities must be frozen`);
    assert.ok(Object.isFrozen(ctx.preferredThemes), `${ctx.id}.preferredThemes must be frozen`);
    assert.ok(Object.isFrozen(ctx.preferredTypeSystems), `${ctx.id}.preferredTypeSystems must be frozen`);
    assert.ok(Object.isFrozen(ctx.preferredSubtokenSets), `${ctx.id}.preferredSubtokenSets must be frozen`);
    assert.ok(Object.isFrozen(ctx.preferredFamilies), `${ctx.id}.preferredFamilies must be frozen`);
  }

  assert.throws(() => {
    DOMAIN_CONTEXTS.erp.id = 'mutated';
  }, /Cannot (?:assign to read only property|set property|add property)/);

  assert.throws(() => {
    DOMAIN_CONTEXTS.erp.patterns.push('mutated-pattern');
  }, /Cannot (?:add property|push)/);
});

test('Criterion 4: Channel consistency across Core, REST, and MCP SDK with positive and negative domain context requests', async () => {
  const client = await mcpConnect('modern');
  const json = x => JSON.stringify(x);

  // 1. Positive domain context request across Core, REST, and MCP SDK
  const positiveReq = {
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
  const positiveOpts = {include: ['html', 'css', 'manifest', 'blueprint']};

  const viaCore = assembleDesign(positiveReq, positiveOpts);
  assert.equal(viaCore.ok, true, JSON.stringify(viaCore.errors));

  const viaRest = await rest('POST', '/api/v1/assemble', {body: {...positiveReq, ...positiveOpts}});
  assert.equal(viaRest.status, 200);
  assert.equal(viaRest.text, json(viaCore), 'Positive REST output must match Core byte for byte');

  const viaMcp = await client.callTool({name: 'assemble_design', arguments: {...positiveReq, ...positiveOpts}});
  assert.equal(viaMcp.isError, false);
  assert.equal(json(viaMcp.structuredContent), json(viaCore), 'Positive MCP output must match Core byte for byte');

  // 2. Negative request: Unknown domain context produces P_REQUEST_CONTEXT on Core, REST, and MCP
  const badContextReq = {
    purpose: 'work-dashboard',
    context: 'space-station',
    content: {title: '테스트'},
  };

  const badCore = assembleDesign(badContextReq);
  assert.equal(badCore.ok, false);
  assert.ok(badCore.errors.some(e => e.code === 'P_REQUEST_CONTEXT'), 'Core must reject unknown domain context with P_REQUEST_CONTEXT');

  const badRest = await rest('POST', '/api/v1/assemble', {body: badContextReq});
  assert.ok([400, 422].includes(badRest.status));
  assert.equal(badRest.text, json(badCore), 'REST must return identical P_REQUEST_CONTEXT diagnostic');

  const badMcp = await client.callTool({name: 'assemble_design', arguments: badContextReq});
  assert.equal(badMcp.isError, true);
  assert.equal(json(badMcp.structuredContent), json(badCore), 'MCP must return identical P_REQUEST_CONTEXT diagnostic');

  // 3. Negative request: Purpose and domain context mismatch produces P_CONTEXT_PURPOSE_MISMATCH on Core, REST, and MCP
  const mismatchReq = {
    purpose: 'saas-landing',
    context: 'erp',
    content: {title: '테스트'},
  };

  const mismatchCore = assembleDesign(mismatchReq);
  assert.equal(mismatchCore.ok, false);
  assert.ok(mismatchCore.errors.some(e => e.code === 'P_CONTEXT_PURPOSE_MISMATCH'), 'Core must reject mismatch with P_CONTEXT_PURPOSE_MISMATCH');

  const mismatchRest = await rest('POST', '/api/v1/assemble', {body: mismatchReq});
  assert.ok([400, 422].includes(mismatchRest.status));
  assert.equal(mismatchRest.text, json(mismatchCore), 'REST must return identical P_CONTEXT_PURPOSE_MISMATCH diagnostic');

  const mismatchMcp = await client.callTool({name: 'assemble_design', arguments: mismatchReq});
  assert.equal(mismatchMcp.isError, true);
  assert.equal(json(mismatchMcp.structuredContent), json(mismatchCore), 'MCP must return identical P_CONTEXT_PURPOSE_MISMATCH diagnostic');
});

test('Criterion 5: Reject constructor and __proto__ across Core, REST, and MCP SDK', async () => {
  const client = await mcpConnect('modern');
  const json = x => JSON.stringify(x);

  for (const malicious of ['constructor', '__proto__']) {
    // 1. assembleDesign rejects with P_REQUEST_CONTEXT
    const reqCore = assembleDesign({
      purpose: 'work-dashboard',
      context: malicious,
      content: {title: '보안 테스트'},
    });
    assert.equal(reqCore.ok, false);
    assert.ok(reqCore.errors.some(e => e.code === 'P_REQUEST_CONTEXT'), `${malicious} in context must produce P_REQUEST_CONTEXT`);

    const reqDomainCore = assembleDesign({
      purpose: 'work-dashboard',
      domainContext: malicious,
      content: {title: '보안 테스트'},
    });
    assert.equal(reqDomainCore.ok, false);
    assert.ok(reqDomainCore.errors.some(e => e.code === 'P_REQUEST_CONTEXT'), `${malicious} in domainContext must produce P_REQUEST_CONTEXT`);

    // REST and MCP parity for assemble
    const restRes = await rest('POST', '/api/v1/assemble', {body: {purpose: 'work-dashboard', context: malicious, content: {title: 't'}}});
    assert.equal(restRes.text, json(reqCore));

    const mcpRes = await client.callTool({name: 'assemble_design', arguments: {purpose: 'work-dashboard', context: malicious, content: {title: 't'}}});
    assert.equal(mcpRes.isError, true);
    assert.equal(json(mcpRes.structuredContent), json(reqCore));

    // 2. recommendMaterials produces identical BAD_REQUEST diagnosis as other unknown contexts
    const recCore = recommendMaterials({kind: 'type-system', domainContext: malicious});
    assert.equal(recCore.ok, false);
    assert.equal(recCore.errors[0].code, 'BAD_REQUEST');
    assert.equal(recCore.errors[0].path, '$args.domainContext');
    assert.match(recCore.errors[0].message, new RegExp(`알 수 없는 domainContext: ${malicious}`));

    const recRest = await rest('POST', '/api/v1/recommend', {body: {kind: 'type-system', domainContext: malicious}});
    assert.equal(recRest.text, json(recCore));

    const recMcp = await client.callTool({name: 'recommend_materials', arguments: {kind: 'type-system', domainContext: malicious}});
    assert.equal(recMcp.isError, true);
    assert.equal(json(recMcp.structuredContent), json(recCore));

    // 3. checkCompatibility produces identical BAD_REQUEST diagnosis
    const compCore = checkCompatibility({ids: ['type-system:work-console', 'style-context:workspace'], domainContext: malicious});
    assert.equal(compCore.ok, false);
    assert.equal(compCore.errors[0].code, 'BAD_REQUEST');
    assert.equal(compCore.errors[0].path, '$args.domainContext');
    assert.match(compCore.errors[0].message, new RegExp(`알 수 없는 domainContext: ${malicious}`));

    const compRest = await rest('POST', '/api/v1/compatibility', {body: {ids: ['type-system:work-console', 'style-context:workspace'], domainContext: malicious}});
    assert.equal(compRest.text, json(compCore));

    const compMcp = await client.callTool({name: 'check_compatibility', arguments: {ids: ['type-system:work-console', 'style-context:workspace'], domainContext: malicious}});
    assert.equal(compMcp.isError, true);
    assert.equal(json(compMcp.structuredContent), json(compCore));
  }
});

test('Criterion 6: Parity between domainContext:erp and context:domain:erp in relations, recommend, and compatibility', async () => {
  const client = await mcpConnect('modern');
  const json = x => JSON.stringify(x);

  // 1. Core compatibility parity
  const compDomain = checkCompatibility({ids: ['type-system:work-console', 'style-context:workspace'], domainContext: 'erp'});
  const compContext = checkCompatibility({ids: ['type-system:work-console', 'style-context:workspace'], context: 'domain:erp'});
  assert.equal(compDomain.ok, true);
  assert.equal(compContext.ok, true);
  assert.equal(json(compDomain.value.applied), json(compContext.value.applied));
  // Verify the conditional toWorkspace edge is applied (when.context matched ERP domain)
  const toWsDomain = compDomain.value.applied.find(e => e.from === 'type-system:work-console' && e.to === 'style-context:workspace');
  assert.ok(toWsDomain, 'toWorkspace relation must be applied under domainContext:erp');
  assert.equal(toWsDomain.priority, 30);

  // REST and MCP parity for compatibility
  const restCompDomain = await rest('POST', '/api/v1/compatibility', {body: {ids: ['type-system:work-console', 'style-context:workspace'], domainContext: 'erp'}});
  assert.equal(restCompDomain.text, json(compDomain));
  const mcpCompDomain = await client.callTool({name: 'check_compatibility', arguments: {ids: ['type-system:work-console', 'style-context:workspace'], domainContext: 'erp'}});
  assert.equal(json(mcpCompDomain.structuredContent), json(compDomain));

  // 2. Core recommendation parity
  const recDomain = recommendMaterials({kind: 'type-system', styleContext: 'style-context:workspace', domainContext: 'erp'});
  const recContext = recommendMaterials({kind: 'type-system', styleContext: 'style-context:workspace', context: 'domain:erp'});
  assert.equal(recDomain.ok, true);
  assert.equal(recContext.ok, true);

  const wcDomain = recDomain.value.ranked.find(r => r.id === 'type-system:work-console');
  const wcContext = recContext.value.ranked.find(r => r.id === 'type-system:work-console');
  assert.ok(wcDomain && wcContext);
  assert.equal(wcDomain.score, wcContext.score);
  assert.equal(wcDomain.score, 75); // 10 (styleContext) + 30 (toWorkspace) + 35 (erp preference)
  assert.equal(json(wcDomain.reasons), json(wcContext.reasons));

  // REST and MCP parity for recommend
  const restRecDomain = await rest('POST', '/api/v1/recommend', {body: {kind: 'type-system', styleContext: 'style-context:workspace', domainContext: 'erp'}});
  assert.equal(restRecDomain.text, json(recDomain));
  const mcpRecDomain = await client.callTool({name: 'recommend_materials', arguments: {kind: 'type-system', styleContext: 'style-context:workspace', domainContext: 'erp'}});
  assert.equal(json(mcpRecDomain.structuredContent), json(recDomain));
});

test('Criterion 7: Consistency check when both existing pageType and domain are provided', async () => {
  const client = await mcpConnect('modern');
  const json = x => JSON.stringify(x);

  // 1. Positive case: pageType dashboard is part of ERP domain pageTypes
  const validAssemble = assembleDesign({
    purpose: 'work-dashboard',
    domainContext: 'erp',
    context: 'dashboard',
    content: {title: '일관성 테스트'},
  });
  assert.equal(validAssemble.ok, true);

  const validRec = recommendMaterials({kind: 'type-system', domainContext: 'erp', context: 'dashboard'});
  assert.equal(validRec.ok, true);

  const validComp = checkCompatibility({ids: ['type-system:work-console', 'style-context:workspace'], domainContext: 'erp', context: 'dashboard'});
  assert.equal(validComp.ok, true);

  // 2. Negative case: pageType landing does not belong to ERP domain
  const mismatchAssemble = assembleDesign({
    purpose: 'work-dashboard',
    domainContext: 'erp',
    context: 'landing',
    content: {title: '불일치 테스트'},
  });
  assert.equal(mismatchAssemble.ok, false);
  assert.ok(mismatchAssemble.errors.some(e => e.code === 'P_REQUEST_CONTEXT' && e.path === '$.context'));

  const mismatchAssembleRest = await rest('POST', '/api/v1/assemble', {body: {purpose: 'work-dashboard', domainContext: 'erp', context: 'landing', content: {title: 't'}}});
  assert.equal(mismatchAssembleRest.text, json(mismatchAssemble));

  const mismatchRec = recommendMaterials({kind: 'type-system', domainContext: 'erp', context: 'landing'});
  assert.equal(mismatchRec.ok, false);
  assert.equal(mismatchRec.errors[0].code, 'BAD_REQUEST');
  assert.equal(mismatchRec.errors[0].path, '$args.context');

  const mismatchRecRest = await rest('POST', '/api/v1/recommend', {body: {kind: 'type-system', domainContext: 'erp', context: 'landing'}});
  assert.equal(mismatchRecRest.text, json(mismatchRec));

  const mismatchComp = checkCompatibility({ids: ['type-system:work-console', 'style-context:workspace'], domainContext: 'erp', context: 'landing'});
  assert.equal(mismatchComp.ok, false);
  assert.equal(mismatchComp.errors[0].code, 'BAD_REQUEST');
  assert.equal(mismatchComp.errors[0].path, '$args.context');

  const mismatchCompRest = await rest('POST', '/api/v1/compatibility', {body: {ids: ['type-system:work-console', 'style-context:workspace'], domainContext: 'erp', context: 'landing'}});
  assert.equal(mismatchCompRest.text, json(mismatchComp));
});
