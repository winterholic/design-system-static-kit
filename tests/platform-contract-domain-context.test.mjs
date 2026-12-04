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
import {pagePatternsFor} from '../src/platform/page-content.mjs';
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

test('Criterion 3: Contract audit - registered materials, pageTypes, connected patterns, mobile state, and deep immutability', () => {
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
  const knownUnregisteredPageTypes = new Set(['workspace', 'detail', 'checkout']);
  for (const [id, ctx] of Object.entries(DOMAIN_CONTEXTS)) {
    for (const pt of ctx.pageTypes ?? []) {
      const isRegistered = pageTypeIds.includes(pt);
      const isKnownUnregistered = knownUnregisteredPageTypes.has(pt);
      assert.ok(isRegistered || isKnownUnregistered, `${id}: unexpected unregistered pageType ${pt}`);
    }
  }

  // 3. All declared patterns must be assembleable in their domain.
  for (const [id, ctx] of Object.entries(DOMAIN_CONTEXTS)) {
    for (const pat of ctx.patterns ?? []) {
      assert.ok(PATTERNS[pat], `${id}: pattern ${pat} must exist in PATTERNS registry`);
      assert.ok(pagePatternsFor(ctx.purpose, id).includes(pat), `${id}: pattern ${pat} must be connected`);
    }
  }

  // 4. Mobile app still has settings and general-form gaps.
  const mobile = getDomainContext('mobile-app');
  assert.equal(mobile.status, 'partial', 'mobile-app status must reflect current state (partial)');
  assert.match(mobile.deficiencies, /설정과 일반 폼/);

  // 5. Original 16 domain contexts preserved
  assert.equal(DOMAIN_CONTEXT_IDS.length, 16);
  const expected16 = [
    'saas-landing', 'marketing', 'erp', 'crm', 'pms', 'admin', 'finance', 'analytics',
    'commerce', 'editorial', 'docs', 'devtool', 'mobile-app', 'social', 'education', 'wellness',
  ];
  assert.deepEqual([...DOMAIN_CONTEXT_IDS].sort(), [...expected16].sort());

  // Preserved deficiencies for partial domains (admin is now implemented!)
  for (const id of ['marketing', 'crm', 'pms', 'analytics', 'devtool', 'social', 'education', 'wellness']) {
    const ctx = getDomainContext(id);
    assert.equal(ctx.status, 'partial', `${id} must remain partial`);
    assert.ok(ctx.deficiencies, `${id} must preserve documented deficiency`);
  }
  const adminCtx = getDomainContext('admin');
  assert.equal(adminCtx.status, 'implemented');
  assert.equal(adminCtx.deficiencies, null);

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
  const compContextReq = {ids: ['type-system:work-console', 'style-context:workspace'], context: 'domain:erp'};
  const restCompContext = await rest('POST', '/api/v1/compatibility', {body: compContextReq});
  assert.equal(restCompContext.text, json(compContext));
  const mcpCompContext = await client.callTool({name: 'check_compatibility', arguments: compContextReq});
  assert.equal(json(mcpCompContext.structuredContent), json(compContext));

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
  const recContextReq = {kind: 'type-system', styleContext: 'style-context:workspace', context: 'domain:erp'};
  const restRecContext = await rest('POST', '/api/v1/recommend', {body: recContextReq});
  assert.equal(restRecContext.text, json(recContext));
  const mcpRecContext = await client.callTool({name: 'recommend_materials', arguments: recContextReq});
  assert.equal(json(mcpRecContext.structuredContent), json(recContext));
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

test('Criterion 8: Disambiguate overlapping pageType and domainContext names ({context: "docs", domainContext: "devtool"} vs {context: "domain:docs", domainContext: "devtool"}) across Core, REST, and MCP SDK', async () => {
  const client = await mcpConnect('modern');
  const json = x => JSON.stringify(x);

  // 1. A registered pageType constrains materials and the selected assembly pattern.
  const docsAssembleReq = {
    purpose: 'work-dashboard',
    domainContext: 'devtool',
    context: 'docs',
    content: {title: '개발자 도구 문서'},
  };
  const docsCoreAssemble = assembleDesign(docsAssembleReq, {include: ['html', 'css', 'manifest', 'blueprint']});
  assert.equal(docsCoreAssemble.ok, false);
  const unavailable = docsCoreAssemble.errors.find(e => e.code === 'P_PAGE_TYPE_UNAVAILABLE');
  assert.ok(unavailable, `devtool/docs must report the missing registered assembly path: ${JSON.stringify(docsCoreAssemble.errors)}`);
  assert.equal(unavailable.path, '$.context');
  assert.deepEqual(unavailable.fix.alternatives, ['dashboard', 'listing']);
  assert.match(unavailable.message, /가능한 페이지 유형: dashboard·listing/);
  assert.match(unavailable.message, /docs-reference는 현재 editorial-docs 목적에 연결/);

  const docsRestAssemble = await rest('POST', '/api/v1/assemble', {body: docsAssembleReq});
  assert.equal(docsRestAssemble.status, 422);
  assert.equal(docsRestAssemble.text, json(docsCoreAssemble), 'REST assemble must match Core byte for byte');

  const docsMcpAssemble = await client.callTool({name: 'assemble_design', arguments: docsAssembleReq});
  assert.equal(docsMcpAssemble.isError, true);
  assert.equal(json(docsMcpAssemble.structuredContent), json(docsCoreAssemble), 'MCP assemble must match Core byte for byte');

  const dashboardReq = {...docsAssembleReq, context: 'dashboard'};
  const dashboardOpts = {include: ['html', 'css', 'manifest', 'blueprint']};
  const dashboardCoreAssemble = assembleDesign(dashboardReq, dashboardOpts);
  assert.equal(dashboardCoreAssemble.ok, true, JSON.stringify(dashboardCoreAssemble.errors));
  assert.equal(dashboardCoreAssemble.value.plan.context, 'dashboard');
  assert.equal(dashboardCoreAssemble.value.plan.domainContext, 'devtool');
  assert.equal(dashboardCoreAssemble.value.plan.pageType, 'dashboard');
  assert.equal(dashboardCoreAssemble.value.candidates[0].value.blueprint.pageType, 'dashboard');
  assert.match(dashboardCoreAssemble.value.candidates[0].value.html, /data-page="dashboard"/);
  assert.ok(dashboardCoreAssemble.value.candidates[0].value.css.length > 0);
  const dashboardType = platformEnv().registry.get(dashboardCoreAssemble.value.candidates[0].selection.typeSystem);
  assert.ok(dashboardType.contexts.includes('dashboard'), `${dashboardType.id} must be registered for the explicit page type`);
  const dashboardRestAssemble = await rest('POST', '/api/v1/assemble', {body: {...dashboardReq, ...dashboardOpts}});
  assert.equal(dashboardRestAssemble.status, 200);
  assert.equal(dashboardRestAssemble.text, json(dashboardCoreAssemble));
  const dashboardMcpAssemble = await client.callTool({name: 'assemble_design', arguments: {...dashboardReq, ...dashboardOpts}});
  assert.equal(dashboardMcpAssemble.isError, false);
  assert.equal(json(dashboardMcpAssemble.structuredContent), json(dashboardCoreAssemble));

  // recommendMaterials with {context: 'docs', domainContext: 'devtool'}
  const validRecReq = {kind: 'type-system', domainContext: 'devtool', context: 'docs'};
  const validCoreRec = recommendMaterials(validRecReq);
  assert.equal(validCoreRec.ok, true, `Core recommendMaterials must succeed: ${JSON.stringify(validCoreRec.errors)}`);
  assert.ok(!validCoreRec.value.ranked.some(r => r.id === 'type-system:work-console'), 'work-console is not a docs page type');
  assert.ok(!validCoreRec.value.ranked.some(r => r.id === 'type-system:work-dev-console'), 'work-dev-console is not a docs page type');
  assert.ok(validCoreRec.value.ranked.every(r => platformEnv().registry.get(r.id).contexts.includes('docs')));

  const validRestRec = await rest('POST', '/api/v1/recommend', {body: validRecReq});
  assert.equal(validRestRec.status, 200);
  assert.equal(validRestRec.text, json(validCoreRec), 'REST recommend must match Core byte for byte');

  const validMcpRec = await client.callTool({name: 'recommend_materials', arguments: validRecReq});
  assert.equal(validMcpRec.isError, false);
  assert.equal(json(validMcpRec.structuredContent), json(validCoreRec), 'MCP recommend must match Core byte for byte');

  const dashboardRecReq = {kind: 'type-system', styleContext: 'style-context:workspace', domainContext: 'devtool', context: 'dashboard'};
  const dashboardCoreRec = recommendMaterials(dashboardRecReq);
  const workConsole = dashboardCoreRec.value.ranked.find(r => r.id === 'type-system:work-console');
  assert.equal(workConsole.score, 40);
  assert.ok(workConsole.reasons.some(r => r.from === 'type-system:work-console' && r.priority === 30));
  assert.ok(dashboardCoreRec.value.ranked.every(r => platformEnv().registry.get(r.id).contexts.includes('dashboard')));
  const dashboardRestRec = await rest('POST', '/api/v1/recommend', {body: dashboardRecReq});
  assert.equal(dashboardRestRec.text, json(dashboardCoreRec));
  const dashboardMcpRec = await client.callTool({name: 'recommend_materials', arguments: dashboardRecReq});
  assert.equal(json(dashboardMcpRec.structuredContent), json(dashboardCoreRec));

  // checkCompatibility with {context: 'docs', domainContext: 'devtool'}
  const validCompReq = {ids: ['type-system:work-dev-console', 'subtoken-set:data-dense'], domainContext: 'devtool', context: 'docs'};
  const validCoreComp = checkCompatibility(validCompReq);
  assert.equal(validCoreComp.ok, true, `Core checkCompatibility must succeed: ${JSON.stringify(validCoreComp.errors)}`);

  const validRestComp = await rest('POST', '/api/v1/compatibility', {body: validCompReq});
  assert.equal(validRestComp.status, 200);
  assert.equal(validRestComp.text, json(validCoreComp), 'REST compatibility must match Core byte for byte');

  const validMcpComp = await client.callTool({name: 'check_compatibility', arguments: validCompReq});
  assert.equal(validMcpComp.isError, false);
  assert.equal(json(validMcpComp.structuredContent), json(validCoreComp), 'MCP compatibility must match Core byte for byte');

  // 2. Negative case: {context: 'domain:docs', domainContext: 'devtool'} is rejected with conflicting domain diagnostic
  const conflictAssembleReq = {
    purpose: 'work-dashboard',
    domainContext: 'devtool',
    context: 'domain:docs',
    content: {title: '상충 테스트'},
  };
  const conflictCoreAssemble = assembleDesign(conflictAssembleReq);
  assert.equal(conflictCoreAssemble.ok, false);
  assert.ok(conflictCoreAssemble.errors.some(e => e.code === 'P_REQUEST_CONTEXT' && e.path === '$.context' && e.message.includes("context 'domain:docs'와 domainContext 'devtool'가 서로 다른 도메인 맥락입니다")));

  const conflictRestAssemble = await rest('POST', '/api/v1/assemble', {body: conflictAssembleReq});
  assert.ok([400, 422].includes(conflictRestAssemble.status));
  assert.equal(conflictRestAssemble.text, json(conflictCoreAssemble));

  const conflictMcpAssemble = await client.callTool({name: 'assemble_design', arguments: conflictAssembleReq});
  assert.equal(conflictMcpAssemble.isError, true);
  assert.equal(json(conflictMcpAssemble.structuredContent), json(conflictCoreAssemble));

  // recommendMaterials with {context: 'domain:docs', domainContext: 'devtool'}
  const conflictRecReq = {kind: 'type-system', domainContext: 'devtool', context: 'domain:docs'};
  const conflictCoreRec = recommendMaterials(conflictRecReq);
  assert.equal(conflictCoreRec.ok, false);
  assert.equal(conflictCoreRec.errors[0].code, 'BAD_REQUEST');
  assert.equal(conflictCoreRec.errors[0].path, '$args.context');
  assert.equal(conflictCoreRec.errors[0].message, "context 'domain:docs'와 domainContext 'devtool'가 서로 다른 도메인 맥락입니다.");

  const conflictRestRec = await rest('POST', '/api/v1/recommend', {body: conflictRecReq});
  assert.equal(conflictRestRec.status, 400);
  assert.equal(conflictRestRec.text, json(conflictCoreRec));

  const conflictMcpRec = await client.callTool({name: 'recommend_materials', arguments: conflictRecReq});
  assert.equal(conflictMcpRec.isError, true);
  assert.equal(json(conflictMcpRec.structuredContent), json(conflictCoreRec));

  // checkCompatibility with {context: 'domain:docs', domainContext: 'devtool'}
  const conflictCompReq = {ids: ['type-system:work-dev-console', 'subtoken-set:data-dense'], domainContext: 'devtool', context: 'domain:docs'};
  const conflictCoreComp = checkCompatibility(conflictCompReq);
  assert.equal(conflictCoreComp.ok, false);
  assert.equal(conflictCoreComp.errors[0].code, 'BAD_REQUEST');
  assert.equal(conflictCoreComp.errors[0].path, '$args.context');
  assert.equal(conflictCoreComp.errors[0].message, "context 'domain:docs'와 domainContext 'devtool'가 서로 다른 도메인 맥락입니다.");

  const conflictRestComp = await rest('POST', '/api/v1/compatibility', {body: conflictCompReq});
  assert.equal(conflictRestComp.status, 400);
  assert.equal(conflictRestComp.text, json(conflictCoreComp));

  const conflictMcpComp = await client.callTool({name: 'check_compatibility', arguments: conflictCompReq});
  assert.equal(conflictMcpComp.isError, true);
  assert.equal(json(conflictMcpComp.structuredContent), json(conflictCoreComp));

  // 3. Negative case: bare conflicting domain name without domain: prefix {context: 'erp', domainContext: 'devtool'}
  const bareConflictRec = recommendMaterials({kind: 'type-system', domainContext: 'devtool', context: 'erp'});
  assert.equal(bareConflictRec.ok, false);
  assert.equal(bareConflictRec.errors[0].message, "context 'erp'와 domainContext 'devtool'가 서로 다른 도메인 맥락입니다.");

  const bareConflictAssemble = assembleDesign({purpose: 'work-dashboard', domainContext: 'devtool', context: 'erp', content: {title: 't'}});
  assert.equal(bareConflictAssemble.ok, false);
  assert.ok(bareConflictAssemble.errors.some(e => e.message.includes("context 'erp'와 domainContext 'devtool'가 서로 다른 도메인 맥락입니다")));

  // 4. Negative case: pageType landing not belonging to devtool
  const mismatchDevtoolRec = recommendMaterials({kind: 'type-system', domainContext: 'devtool', context: 'landing'});
  assert.equal(mismatchDevtoolRec.ok, false);
  assert.ok(mismatchDevtoolRec.errors[0].message.includes("'landing' 페이지 유형은 '개발자 도구'(devtool) 도메인 맥락에 속하지 않습니다"));
  const mismatchDevtoolRest = await rest('POST', '/api/v1/recommend', {body: {kind: 'type-system', domainContext: 'devtool', context: 'landing'}});
  assert.equal(mismatchDevtoolRest.text, json(mismatchDevtoolRec));
  const mismatchDevtoolMcp = await client.callTool({name: 'recommend_materials', arguments: {kind: 'type-system', domainContext: 'devtool', context: 'landing'}});
  assert.equal(mismatchDevtoolMcp.isError, true);
  assert.equal(json(mismatchDevtoolMcp.structuredContent), json(mismatchDevtoolRec));

  // 5. Existing standalone calls and ERP dual notation remain preserved
  const standalonePageTypeDocs = recommendMaterials({kind: 'type-system', context: 'docs'});
  assert.equal(standalonePageTypeDocs.ok, true);
  assert.ok(!standalonePageTypeDocs.value.ranked[0]?.reasons?.some(r => r.from === 'docs'));

  const standaloneDomainDocs = recommendMaterials({kind: 'type-system', context: 'domain:docs'});
  assert.equal(standaloneDomainDocs.ok, true);
  assert.ok(standaloneDomainDocs.value.ranked.some(r => r.reasons?.some(e => e.from === 'docs' && e.type === 'prefers')));

  const standaloneCommerce = recommendMaterials({kind: 'type-system', context: 'commerce'});
  assert.equal(standaloneCommerce.ok, true);
  assert.ok(!standaloneCommerce.value.ranked[0]?.reasons?.some(r => r.from === 'commerce'));

  const standaloneDomainCommerce = recommendMaterials({kind: 'type-system', context: 'domain:commerce'});
  assert.equal(standaloneDomainCommerce.ok, true);
  assert.ok(standaloneDomainCommerce.value.ranked.some(r => r.reasons?.some(e => e.from === 'commerce' && e.type === 'prefers')));

  for (const [context, expected] of [
    ['docs', standalonePageTypeDocs], ['domain:docs', standaloneDomainDocs],
    ['commerce', standaloneCommerce], ['domain:commerce', standaloneDomainCommerce],
  ]) {
    const args = {kind: 'type-system', context};
    const restResult = await rest('POST', '/api/v1/recommend', {body: args});
    assert.equal(restResult.text, json(expected), `REST standalone ${context} must match Core`);
    const mcpResult = await client.callTool({name: 'recommend_materials', arguments: args});
    assert.equal(mcpResult.isError, false);
    assert.equal(json(mcpResult.structuredContent), json(expected), `MCP standalone ${context} must match Core`);
  }

  const aliasReq = {kind: 'type-system', context: 'domain:developer-tool'};
  const canonicalReq = {kind: 'type-system', domainContext: 'devtool'};
  const aliasCore = recommendMaterials(aliasReq);
  const canonicalCore = recommendMaterials(canonicalReq);
  assert.equal(json(aliasCore), json(canonicalCore));
  const aliasRest = await rest('POST', '/api/v1/recommend', {body: aliasReq});
  assert.equal(aliasRest.text, json(aliasCore));
  const aliasMcp = await client.callTool({name: 'recommend_materials', arguments: aliasReq});
  assert.equal(json(aliasMcp.structuredContent), json(aliasCore));
});

test('Criterion 2: CRM, Admin, Analytics, Social preferred type systems scoring, candidate selection, explanation, and soft recommendation comparison', () => {
  const kpis = [
    {label: '전환율', value: '4.8%'},
    {label: '활성 사용자', value: '1,240'},
  ];
  const table = {title: '목록', columns: ['이름', '상태'], rows: [['항목 1', '완료']]};
  const sections = [{title: '소식', body: '커뮤니티 새 소식입니다.'}];

  const TARGETS = [
    {
      id: 'crm',
      purpose: 'work-dashboard',
      content: {title: '고객 관리 CRM', kpis, table},
      expectedPreferred: ['type-system:work-insight', 'type-system:work-product-neutral'],
      alternativeNonPreferred: 'type-system:mobile-app',
    },
    {
      id: 'admin',
      purpose: 'work-dashboard',
      content: {title: '관리자 콘솔', kpis, table},
      expectedPreferred: ['type-system:work-dev-console', 'type-system:work-console'],
      alternativeNonPreferred: 'type-system:mobile-feed',
    },
    {
      id: 'analytics',
      purpose: 'work-dashboard',
      content: {title: '데이터 분석 대시보드', kpis, table},
      expectedPreferred: ['type-system:work-insight', 'type-system:work-finance-numeric'],
      alternativeNonPreferred: 'type-system:tech-erp',
    },
    {
      id: 'social',
      purpose: 'editorial-docs',
      content: {title: '소셜 커뮤니티', sections},
      expectedPreferred: ['type-system:mobile-feed', 'type-system:doc-modern'],
      alternativeNonPreferred: 'type-system:mobile-app',
    },
  ];

  for (const {id, purpose, content, expectedPreferred, alternativeNonPreferred} of TARGETS) {
    const domain = getDomainContext(id);
    const res = assembleDesign({purpose, context: id, candidates: 3, content});
    assert.equal(res.ok, true, `${id} assembly failed: ${JSON.stringify(res.errors)}`);

    // 1. Preferred type systems enter candidate pool and are selected in top candidates
    const cand1 = res.value.candidates[0];
    assert.ok(
      expectedPreferred.includes(cand1.selection.typeSystem),
      `${id}: candidate 1 typeSystem ${cand1.selection.typeSystem} must be one of preferred [${expectedPreferred.join(', ')}]`
    );

    // 2. Score and decision carry domain preference boost (+35) and explanation
    const tsDecision = cand1.decisions.find(d => d.slot === 'typeSystem');
    assert.ok(tsDecision, `${id}: typeSystem decision must exist`);
    assert.ok(tsDecision.score >= 35, `${id}: typeSystem decision score must reflect domain bonus (>= 35)`);
    const domainReason = tsDecision.reasons.find(r => r.from === id && r.type === 'prefers');
    assert.ok(domainReason, `${id}: domain preference reason must be present in typeSystem decision`);
    assert.equal(domainReason.priority, 35);
    assert.equal(domainReason.reason, `${domain.label} 맥락에 권장되는 타이포 시스템`);
    assert.ok(cand1.reasons.includes(domainReason.reason), `${id}: candidate reasons must include domain explanation`);

    // 3. Comparison advantages reflect domain recommendation against alternative
    if (res.value.candidates.length > 1) {
      assert.ok(res.value.comparison, `${id}: comparison object must be present`);
    }

    // 4. Soft preference: non-preferred fonts can still be selected explicitly without ban/error
    const explicitRes = assembleDesign({
      purpose,
      context: id,
      typeSystem: alternativeNonPreferred,
      candidates: 1,
      content,
    });
    assert.equal(explicitRes.ok, true, `${id}: explicit non-preferred font must not be banned`);
    assert.equal(explicitRes.value.candidates[0].selection.typeSystem, alternativeNonPreferred);
    // Explicit non-preferred font does not receive the domain prefers reason
    const altDecision = explicitRes.value.candidates[0].decisions.find(d => d.slot === 'typeSystem');
    assert.ok(!altDecision.reasons.some(r => r.from === id && r.type === 'prefers'));
  }
});

test('Criterion 3: Wellness specimen calibration - compatibility constraint explanation and two verified actual outputs', () => {
  const content = {
    title: '웰니스 건강 관리',
    kpis: [
      {label: '심박수', value: '72 bpm'},
      {label: '수면 시간', value: '8.2h'},
    ],
    table: {title: '기록', columns: ['시간', '항목'], rows: [['07:00', '아침 식사']]},
  };

  // 1. Actual compatibility constraint:
  // Declared preferredTypeSystems in wellness ('type-system:work-product-soft', 'type-system:mobile-friendly')
  // have registered contexts ('general', 'form', 'community', 'settings') that do not include
  // wellness's work-dashboard pageTypes ('dashboard', 'data', 'listing').
  // Therefore explicit requests produce P_ATTR_CONTEXT.
  for (const ts of ['type-system:work-product-soft', 'type-system:mobile-friendly']) {
    const declaredRes = assembleDesign({
      purpose: 'work-dashboard',
      context: 'wellness',
      typeSystem: ts,
      candidates: 1,
      content,
    });
    assert.equal(declaredRes.ok, false, `${ts} must be blocked by P_ATTR_CONTEXT`);
    const err = declaredRes.errors.find(e => e.code === 'P_ATTR_CONTEXT' && e.path === '$.typeSystem');
    assert.ok(err, `${ts} must yield P_ATTR_CONTEXT diagnostic on $.typeSystem`);
    assert.ok(err.message.includes('wellness 맥락용이 아닙니다'));
  }

  // 2. Verified actual outputs:
  // Reusing existing registered materials matching work-dashboard in the wellness context
  // yields 2 distinct, fully valid outputs.
  const COMPATIBLE_TYPE_SYSTEMS = [
    'type-system:work-product-neutral',
    'type-system:mobile-app',
  ];
  const outputs = [];
  for (const ts of COMPATIBLE_TYPE_SYSTEMS) {
    const res = assembleDesign({
      purpose: 'work-dashboard',
      context: 'wellness',
      typeSystem: ts,
      candidates: 1,
      content,
    }, {include: ['html', 'css', 'tokens', 'manifest', 'blueprint', 'standalone']});
    assert.equal(res.ok, true, `Compatible type system ${ts} must assemble successfully for wellness: ${JSON.stringify(res.errors)}`);
    const cand = res.value.candidates[0];
    assert.equal(cand.selection.typeSystem, ts);
    assert.ok(cand.value.html.length > 0);
    assert.ok(cand.value.css.length > 0);
    assert.equal(cand.value.manifest.request.purpose, 'work-dashboard');
    outputs.push(cand);
  }

  // Verify the two actual outputs are distinct in typography and styles
  assert.notEqual(outputs[0].value.css, outputs[1].value.css, 'Two wellness outputs must have distinct CSS');
  assert.notEqual(outputs[0].fingerprint.face, outputs[1].fingerprint.face, 'Two wellness outputs must have distinct face fingerprints');

  // 3. Default assembly of Wellness succeeds and applies domain preference bonuses for subtoken set and families
  const defaultRes = assembleDesign({
    purpose: 'work-dashboard',
    context: 'wellness',
    candidates: 1,
    content,
  });
  assert.equal(defaultRes.ok, true);
  const defCand = defaultRes.value.candidates[0];
  assert.equal(defCand.selection.subtokenSet, 'subtoken-set:standard');
  const subtokenDec = defCand.decisions.find(d => d.slot === 'subtokenSet');
  assert.ok(subtokenDec.reasons.some(r => r.from === 'wellness' && r.type === 'prefers' && r.priority === 25));
});

test('Criterion 4: Representative §10.3 output across all 16 domain contexts', () => {
  const kpis = [
    {label: '주요 지표 1', value: '100'},
    {label: '주요 지표 2', value: '200'},
  ];
  const table = {title: '데이터', columns: ['항목', '값'], rows: [['A', '1']]};
  const features = [{title: '특징 1', body: '설명 1'}, {title: '특징 2', body: '설명 2'}];
  const products = [{title: '상품 1', price: '10,000원'}, {title: '상품 2', price: '20,000원'}];
  const sections = [{title: '섹션 1', body: '내용 1'}];

  const CONTENTS = {
    'work-dashboard': {title: '대시보드', kpis, table},
    'saas-landing': {title: '랜딩', features},
    commerce: {title: '스토어', products},
    'editorial-docs': {title: '문서', sections},
    admin: {title: '관리자 콘솔'},
    'mobile-app': {title: '나의 지도', list: {title: '저장한 장소', items: [{title: '북쪽 산책길'}]}},
  };

  const assemblyRecords = [];

  for (const domainId of DOMAIN_CONTEXT_IDS) {
    const domain = getDomainContext(domainId);
    const content = CONTENTS[domainId] ?? CONTENTS[domain.purpose];
    const res = assembleDesign({
      purpose: domain.purpose,
      context: domainId,
      candidates: 1,
      content,
    }, {include: ['html', 'css', 'blueprint', 'manifest']});

    assert.equal(res.ok, true, `${domainId} must assemble successfully: ${JSON.stringify(res.errors)}`);
    const cand = res.value.candidates[0];
    const plan = res.value.plan;

    assert.ok(cand.value.html.length > 500, `${domainId}: HTML must be generated`);
    assert.ok(cand.value.css.length > 500, `${domainId}: CSS must be generated`);
    assert.ok(cand.value.blueprint, `${domainId}: Blueprint must be generated`);

    assert.equal(plan.pattern, domain.patterns[0], `${domainId}: representative content uses the primary pattern`);

    assemblyRecords.push({
      id: domainId,
      purpose: domain.purpose,
      status: domain.status,
      pattern: plan.pattern,
      typeSystem: cand.selection.typeSystem,
      subtokenSet: cand.selection.subtokenSet,
      families: cand.selection.families,
    });
  }

  assert.equal(assemblyRecords.length, 16, 'All 16 domain contexts must be verified');

  // Verify that Studio UI files and visual workbench components are cleanly distinguished as follow-up work
  const partialDomains = assemblyRecords.filter(r => r.status === 'partial');
  assert.equal(partialDomains.length, 9, '9 domain contexts are marked as partial due to domain-specific templates/components');
});

test('Criterion 1: Admin context connects admin-settings template with backward compatibility for dashboard requests', () => {
  // 1. Positive assembly of valid settings content in Admin context
  const adminSettingsReq = {
    purpose: 'work-dashboard',
    context: 'admin',
    candidates: 1,
    content: {
      title: '관리자 환경 설정',
      description: '보안 및 시스템 설정을 관리합니다.',
      notice: {title: '정기 점검', body: '일요일 새벽 2시 시스템 점검이 있습니다.'},
    },
  };
  const res = assembleDesign(adminSettingsReq, {include: ['html', 'css', 'blueprint', 'manifest']});
  assert.equal(res.ok, true, `admin settings assembly must succeed: ${JSON.stringify(res.errors)}`);
  assert.equal(res.value.plan.pattern, 'admin-settings', 'admin settings request must choose admin-settings pattern');
  assert.equal(res.value.plan.template, 'settings', 'admin-settings pattern must use settings template');
  assert.equal(res.value.plan.pageType, 'settings', 'pageType must be settings');

  const slotIds = res.value.plan.slots.map(s => s.id);
  assert.deepEqual(slotIds, ['header', 'panels', 'status'], 'slots must match admin-settings pattern definition');

  const cand = res.value.candidates[0];
  assert.ok(cand.value.html.includes('관리자 환경 설정'), 'HTML must include custom title');
  assert.ok(cand.value.html.includes('정기 점검'), 'HTML must include custom status notice');

  // 2. Default representative Admin request without extra content uses admin-settings
  const defaultAdminReq = {
    purpose: 'work-dashboard',
    context: 'admin',
    candidates: 1,
    content: {title: '관리자 콘솔'},
  };
  const defaultRes = assembleDesign(defaultAdminReq);
  assert.equal(defaultRes.ok, true);
  assert.equal(defaultRes.value.plan.pattern, 'admin-settings', 'default admin path must use admin-settings');

  // 3. Backward compatibility: existing dashboard requests with KPIs/tables gracefully fall back to dashboard-grid
  const legacyDashboardReq = {
    purpose: 'work-dashboard',
    context: 'admin',
    candidates: 1,
    content: {
      title: '관리 대시보드',
      kpis: [{label: '활성 사용자', value: '1,200'}, {label: '오류율', value: '0.01%'}],
      table: {title: '서버 상태', columns: ['서버', '상태'], rows: [['node-1', '정상'], ['node-2', '정상']]},
    },
  };
  const legacyRes = assembleDesign(legacyDashboardReq);
  assert.equal(legacyRes.ok, true);
  assert.equal(legacyRes.value.plan.pattern, 'dashboard-grid', 'dashboard requests with KPIs/table must fall back to dashboard-grid');
  const patDecision = legacyRes.value.decisions.find(d => d.slot === 'layout.pattern');
  assert.ok(patDecision.reason.includes('admin-settings: 놓지 못한 것') || patDecision.reason.includes('dashboard-grid'), 'decisions must reflect fallback reasons');
});

test('Criterion 2: 5-axis independent selection in Admin context Core public route', () => {
  const placedButton = {base: 'base-component:button-control', content: {label: '설정 저장'}};
  const baseReq = {
    purpose: 'work-dashboard',
    context: 'admin',
    candidates: 1,
    content: {title: '관리자 콘솔'},
    components: [placedButton],
  };
  const baseRes = assembleDesign(baseReq, {include: ['html', 'css', 'blueprint', 'manifest']});
  assert.equal(baseRes.ok, true);
  const baseCand = baseRes.value.candidates[0];
  const basePalette = baseCand.selection.palette;
  const baseType = baseCand.selection.typeSystem;
  const baseShell = baseRes.value.plan.axes.shell;

  // Axis 1: Color (independent palette change)
  const colorReq = {...baseReq, palette: 'palette:forest-green'};
  const colorRes = assembleDesign(colorReq, {include: ['html', 'css', 'blueprint', 'manifest']});
  assert.equal(colorRes.ok, true);
  assert.equal(colorRes.value.candidates[0].selection.palette, 'palette:forest-green');
  assert.notEqual(colorRes.value.candidates[0].selection.palette, basePalette);
  assert.notEqual(colorRes.value.candidates[0].value.css, baseCand.value.css, 'CSS must reflect color change');

  // Axis 2: Typography (independent type system change)
  const typeReq = {...baseReq, typeSystem: 'type-system:work-dev-console'};
  const typeRes = assembleDesign(typeReq, {include: ['html', 'css', 'blueprint', 'manifest']});
  assert.equal(typeRes.ok, true);
  assert.equal(typeRes.value.candidates[0].selection.typeSystem, 'type-system:work-dev-console');
  assert.notEqual(typeRes.value.candidates[0].selection.typeSystem, baseType);
  assert.notEqual(typeRes.value.candidates[0].value.css, baseCand.value.css, 'CSS must reflect typography change');

  // Axis 3: Component (independent component in panels slot)
  const compReq = {...baseReq, components: []};
  const compRes = assembleDesign(compReq, {include: ['html', 'css', 'blueprint', 'manifest']});
  assert.equal(compRes.ok, true, `component assembly must succeed: ${JSON.stringify(compRes.errors)}`);
  assert.deepEqual(compRes.value.candidates[0].selection.families, {});
  assert.ok(baseCand.value.html.includes('설정 저장'), 'baseline Admin settings must contain the placed component');
  assert.ok(!compRes.value.candidates[0].value.html.includes('설정 저장'), 'removing the component must remove its content');
  assert.notEqual(compRes.value.candidates[0].value.html, baseCand.value.html, 'HTML must reflect component change');

  // Reproduce the no-op request: with no compatible component, a family cannot affect output.
  const emptyFamilyReq = {...baseReq, components: [], families: ['family:editorial']};
  const emptyFamilyRes = assembleDesign(emptyFamilyReq, {include: ['html', 'css', 'blueprint', 'manifest']});
  assert.equal(emptyFamilyRes.ok, true);
  assert.deepEqual(emptyFamilyRes.value.candidates[0].selection.families, {});
  assert.equal(emptyFamilyRes.value.candidates[0].value.html, compRes.value.candidates[0].value.html);
  assert.equal(emptyFamilyRes.value.candidates[0].value.css, compRes.value.candidates[0].value.css);
  assert.ok(emptyFamilyRes.warnings.some(d => d.code === 'P_FAMILY_UNUSED' && d.severity === 'info'));

  // Family is an independent axis when the same supported component is actually placed.
  const quietReq = {...baseReq, families: ['family:quiet']};
  const editorialReq = {...baseReq, families: ['family:editorial']};
  const quietRes = assembleDesign(quietReq, {include: ['html', 'css', 'blueprint', 'manifest']});
  const editorialRes = assembleDesign(editorialReq, {include: ['html', 'css', 'blueprint', 'manifest']});
  assert.equal(quietRes.ok, true);
  assert.equal(editorialRes.ok, true);
  const quietCand = quietRes.value.candidates[0], editorialCand = editorialRes.value.candidates[0];
  assert.deepEqual(quietCand.selection.families, {'base-component:button-control': 'family:quiet'});
  assert.deepEqual(editorialCand.selection.families, {'base-component:button-control': 'family:editorial'});
  assert.ok(quietCand.decisions.some(d => d.slot === 'family(base-component:button-control)' && d.id === 'family:quiet'));
  assert.ok(editorialCand.decisions.some(d => d.slot === 'family(base-component:button-control)' && d.id === 'family:editorial'));
  assert.ok(quietCand.value.html.includes('설정 저장') && editorialCand.value.html.includes('설정 저장'));
  assert.notEqual(quietCand.value.css, editorialCand.value.css, 'CSS must reflect the selected visual family');

  // Axis 5: Layout (independent shell & density change)
  const layoutReq = {...baseReq, shell: 'topbar', density: 'comfortable'};
  const layoutRes = assembleDesign(layoutReq, {include: ['html', 'css', 'blueprint', 'manifest']});
  assert.equal(layoutRes.ok, true);
  assert.equal(layoutRes.value.plan.axes.shell, 'topbar');
  assert.equal(layoutRes.value.plan.axes.density, 'comfortable');
  assert.notEqual(layoutRes.value.plan.axes.shell, baseShell);
  assert.ok(layoutRes.value.candidates[0].value.html.includes('data-shell="topbar"'), 'HTML data-shell must match topbar');
  assert.ok(layoutRes.value.candidates[0].value.html.includes('data-density="comfortable"'), 'HTML data-density must match comfortable');
});

test('Criterion 3: Admin decisions, schema, REST/MCP adapters, and Blueprint recompilation parity', async () => {
  const req = {
    purpose: 'work-dashboard',
    context: 'admin',
    candidates: 1,
    content: {
      title: '관리자 보안 센터',
      notice: {title: '보안 알림', body: '2단계 인증이 활성화되었습니다.'},
    },
  };
  const opts = {include: ['html', 'css', 'blueprint', 'manifest', 'standalone']};

  // 1. Core assembly
  const coreRes = assembleDesign(req, opts);
  assert.equal(coreRes.ok, true);
  const cand = coreRes.value.candidates[0];

  // Verify decision reasons
  const domainDecision = coreRes.value.decisions.find(d => d.slot === 'context.domain');
  assert.ok(domainDecision, 'context.domain decision must exist');
  assert.ok(domainDecision.reason.includes('admin-settings'), 'domain decision must mention admin-settings');

  const patternDecision = coreRes.value.decisions.find(d => d.slot === 'layout.pattern');
  assert.ok(patternDecision, 'layout.pattern decision must exist');
  assert.equal(patternDecision.id, 'admin-settings');

  // 2. Blueprint recompilation idempotency: compileBlueprint reproduces identical HTML & CSS
  const compiled = compileBlueprint(cand.value.blueprint);
  assert.equal(compiled.ok, true, `Blueprint recompilation must succeed: ${JSON.stringify(compiled.errors)}`);
  assert.equal(compiled.value.html, cand.value.standalone, 'Recompiled blueprint HTML must match standalone HTML exactly');
  assert.equal(compiled.value.css, cand.value.css, 'Recompiled blueprint CSS must match assembled CSS exactly');

  // 3. REST adapter parity
  const restRes = await rest('POST', '/api/v1/assemble', {body: {...req, ...opts}});
  assert.equal(restRes.status, 200);
  assert.equal(restRes.text, JSON.stringify(coreRes), 'REST response must match Core response byte for byte');

  // 4. MCP SDK adapter parity
  const client = await mcpConnect('modern');
  const mcpRes = await client.callTool({name: 'assemble_design', arguments: {...req, ...opts}});
  assert.equal(mcpRes.isError, false);
  assert.equal(JSON.stringify(mcpRes.structuredContent), JSON.stringify(coreRes), 'MCP response must match Core response byte for byte');

  // 5. Admin domain status is implemented and deficiencies is null
  const adminCtx = getDomainContext('admin');
  assert.equal(adminCtx.status, 'implemented');
  assert.equal(adminCtx.deficiencies, null);
});

test('W5 integration regression: Admin charts object is rejected instead of silently disappearing', async () => {
  const request = {purpose: 'work-dashboard', context: 'admin', pattern: 'admin-settings', content: {title: '설정', charts: {title: '오류 추이', kind: 'bar', categories: ['월'], series: [{name: '오류', values: [2]}]}}};
  const core = assembleDesign(request);
  assert.equal(core.ok, false, `charts object must fail: ${core.errors?.map(e => `${e.code}:${e.path}`).join(', ')}`);
  assert.ok(core.errors.some(e => e.code === 'P_PAGE_CHART' && e.path === '$.content.charts'));
  const restResult = await rest('POST', '/api/v1/assemble', {body: request});
  assert.equal(restResult.text, JSON.stringify(core));
  const client = await mcpConnect('modern');
  const mcpResult = await client.callTool({name: 'assemble_design', arguments: request});
  assert.equal(mcpResult.isError, true);
  assert.equal(JSON.stringify(mcpResult.structuredContent), JSON.stringify(core));
});

test('W5 integration regression: null Admin list returns a structured content error, not INTERNAL', async () => {
  const request = {purpose: 'work-dashboard', context: 'admin', pattern: 'admin-settings', content: {title: '설정', list: null}};
  const core = assembleDesign(request);
  assert.equal(core.ok, false, `null list must fail: ${core.errors?.map(e => `${e.code}:${e.path}`).join(', ')}`);
  assert.ok(core.errors.some(e => e.code === 'P_PAGE_CONTENT' && e.path === '$.content.list'));
  const restResult = await rest('POST', '/api/v1/assemble', {body: request});
  assert.equal(restResult.text, JSON.stringify(core));
  const client = await mcpConnect('modern');
  const mcpResult = await client.callTool({name: 'assemble_design', arguments: request});
  assert.equal(mcpResult.isError, true);
  assert.equal(JSON.stringify(mcpResult.structuredContent), JSON.stringify(core));
});

test('W5 integration regression: Admin KPI and settings sections are both retained or diagnosed', async () => {
  const client = await mcpConnect('modern');
  const mixed = {
    purpose: 'work-dashboard', context: 'admin', candidates: 1,
    content: {title: '관리자 환경 설정', kpis: [{label: '활성 사용자', value: '120'}, {label: '오류율', value: '0.2%'}], sections: [{title: '보안 정책', body: '2단계 인증을 설정합니다.'}]},
  };
  const core = assembleDesign(mixed, {include: ['html', 'css', 'blueprint', 'manifest']});
  if (core.ok) {
    const html = core.value.candidates[0].value.html;
    assert.ok(html.includes('보안 정책') && html.includes('2단계 인증을 설정합니다.'), 'successful alternative must preserve all settings sections');
    assert.ok(html.includes('활성 사용자') && html.includes('오류율'), 'successful alternative must preserve KPI content');
  } else {
    assert.ok(core.errors.some(e => ['P_PAGE_SLOT', 'P_PAGE_CONTENT'].includes(e.code)), `must explain the unsupported combination: ${JSON.stringify(core.errors)}`);
  }
  const restResult = await rest('POST', '/api/v1/assemble', {body: {...mixed, include: ['html', 'css', 'blueprint', 'manifest']}});
  assert.equal(restResult.text, JSON.stringify(core));
  const mcpResult = await client.callTool({name: 'assemble_design', arguments: {...mixed, include: ['html', 'css', 'blueprint', 'manifest']}});
  assert.equal(JSON.stringify(mcpResult.structuredContent), JSON.stringify(core));
});

test('W5 integration regression: invalid or disallowed pattern keeps P_PAGE_PATTERN with an explicit pageType', async () => {
  const client = await mcpConnect('modern');
  const base = {purpose: 'work-dashboard', context: 'dashboard', domainContext: 'devtool', content: {title: '개발자 도구'}};
  for (const pattern of ['missing-pattern', 'commerce-listing']) {
    const request = {...base, pattern};
    const core = assembleDesign(request);
    assert.equal(core.ok, false);
    assert.ok(core.errors.some(e => e.code === 'P_PAGE_PATTERN'), `${pattern}: ${core.errors?.map(e => e.code).join(', ')}`);
    const restResult = await rest('POST', '/api/v1/assemble', {body: request});
    assert.equal(restResult.text, JSON.stringify(core));
    const mcpResult = await client.callTool({name: 'assemble_design', arguments: request});
    assert.equal(mcpResult.isError, true);
    assert.equal(JSON.stringify(mcpResult.structuredContent), JSON.stringify(core));
  }
});

test('W5 integration regression: valid allowed pattern with a different pageType reports P_PAGE_TYPE_UNAVAILABLE', async () => {
  const request = {purpose: 'work-dashboard', context: 'settings', domainContext: 'admin', pattern: 'dashboard-grid', content: {title: '관리자 설정'}};
  const core = assembleDesign(request);
  assert.equal(core.ok, false);
  assert.ok(core.errors.some(e => e.code === 'P_PAGE_TYPE_UNAVAILABLE'), `${core.errors?.map(e => e.code).join(', ')}`);
  const restResult = await rest('POST', '/api/v1/assemble', {body: request});
  assert.equal(restResult.text, JSON.stringify(core));
  const client = await mcpConnect('modern');
  const mcpResult = await client.callTool({name: 'assemble_design', arguments: request});
  assert.equal(mcpResult.isError, true);
  assert.equal(JSON.stringify(mcpResult.structuredContent), JSON.stringify(core));
});

test('W5 integration: Admin settings and KPI/table fallback match across Core, REST, and MCP', async () => {
  const client = await mcpConnect('modern');
  const settingsReq = {
    purpose: 'work-dashboard', context: 'settings', domainContext: 'admin', candidates: 1,
    content: {title: '관리자 환경 설정', list: {title: '설정 메뉴', items: [{title: '보안'}, {title: '알림'}]}, sections: [{title: '보안 정책', body: '2단계 인증을 사용합니다.'}]},
  };
  const settingsCore = assembleDesign(settingsReq, {include: ['html', 'css', 'blueprint', 'manifest']});
  assert.equal(settingsCore.ok, true);
  assert.equal(settingsCore.value.plan.pageType, 'settings');
  assert.equal(settingsCore.value.plan.pattern, 'admin-settings');
  assert.match(settingsCore.value.candidates[0].value.html, /보안 정책/);
  assert.match(settingsCore.value.candidates[0].value.html, /2단계 인증을 사용합니다/);
  const settingsRest = await rest('POST', '/api/v1/assemble', {body: {...settingsReq, include: ['html', 'css', 'blueprint', 'manifest']}});
  assert.equal(settingsRest.text, JSON.stringify(settingsCore));
  const settingsMcp = await client.callTool({name: 'assemble_design', arguments: {...settingsReq, include: ['html', 'css', 'blueprint', 'manifest']}});
  assert.equal(JSON.stringify(settingsMcp.structuredContent), JSON.stringify(settingsCore));

  const dashboardReq = {
    purpose: 'work-dashboard', context: 'dashboard', domainContext: 'admin', candidates: 1,
    content: {title: '운영 지표', kpis: [{label: '활성 사용자', value: '120'}, {label: '오류율', value: '0.2%'}], table: {title: '서비스 상태', columns: ['서비스', '상태'], rows: [['API', '정상'], ['웹', '정상']]}},
  };
  const dashboardCore = assembleDesign(dashboardReq, {include: ['html', 'css', 'blueprint', 'manifest']});
  assert.equal(dashboardCore.ok, true, `KPI/table fallback must succeed: ${dashboardCore.errors?.map(e => e.code).join(', ')}`);
  assert.equal(dashboardCore.value.plan.pattern, 'dashboard-grid');
  assert.match(dashboardCore.value.candidates[0].value.html, /활성 사용자/);
  assert.match(dashboardCore.value.candidates[0].value.html, /서비스 상태/);
  const dashboardRest = await rest('POST', '/api/v1/assemble', {body: {...dashboardReq, include: ['html', 'css', 'blueprint', 'manifest']}});
  assert.equal(dashboardRest.text, JSON.stringify(dashboardCore));
  const dashboardMcp = await client.callTool({name: 'assemble_design', arguments: {...dashboardReq, include: ['html', 'css', 'blueprint', 'manifest']}});
  assert.equal(JSON.stringify(dashboardMcp.structuredContent), JSON.stringify(dashboardCore));
});

const MOBILE_LIST = {title: '저장한 장소', items: [{title: '북쪽 산책길', description: '저장한 산책 코스입니다.'}]};
const MOBILE_FORM = {title: '연락처 등록', fields: [{id: 'phone', label: '휴대전화', type: 'tel'}], submitLabel: '연락처 저장'};

function assertDomainOutput(request, pattern, pageType, expectedText) {
  const result = assembleDesign({...request, candidates: 1}, {include: ['html', 'css', 'blueprint', 'standalone']});
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.value.plan.pattern, pattern);
  assert.equal(result.value.plan.pageType, pageType);
  const output = result.value.candidates[0].value;
  for (const value of expectedText) assert.ok(output.html.includes(value), value);
  const compiled = compileBlueprint(output.blueprint, {include: ['html', 'css']});
  assert.equal(compiled.ok, true, JSON.stringify(compiled.errors));
  assert.equal(compiled.value.html, output.standalone);
  assert.equal(compiled.value.css, output.css);
  return {output, result};
}

async function assertAssemblyChannels(request, result) {
  const body = {...request, candidates: 1, include: ['html', 'css', 'blueprint', 'standalone']};
  const response = await rest('POST', '/api/v1/assemble', {body});
  assert.equal(response.text, JSON.stringify(result));
  const client = await mcpConnect('modern');
  const message = await client.callTool({name: 'assemble_design', arguments: body});
  assert.equal(JSON.stringify(message.structuredContent), JSON.stringify(result));
}

test('Mobile App listing uses the registered dock pattern and renders the supplied list', async () => {
  const request = {purpose: 'work-dashboard', domainContext: 'mobile-app', context: 'listing', pattern: 'pattern:mobile-navigation', content: {title: '나의 지도', list: MOBILE_LIST}};
  const {output, result} = assertDomainOutput(request, 'mobile-navigation', 'listing', ['나의 지도', '저장한 장소', '북쪽 산책길', '저장한 산책 코스입니다.']);
  assert.equal(output.blueprint.shell, 'dock');
  assert.ok(!output.html.includes('가을 마켓 데이 일정'));

  const unrelated = assembleDesign({...request, domainContext: undefined, context: undefined});
  assert.equal(unrelated.errors?.[0]?.code, 'P_PAGE_PATTERN');
  await assertAssemblyChannels(request, result);
});

test('Mobile App auth renders caller-supplied fields and submission copy in the registered form', async () => {
  const request = {purpose: 'work-dashboard', domainContext: 'mobile-app', context: 'auth', pattern: 'mobile-form', content: {title: '연락처 추가', form: MOBILE_FORM}};
  const {output, result} = assertDomainOutput(request, 'mobile-form', 'auth', ['연락처 등록', '휴대전화', 'type="tel"', '연락처 저장']);
  assert.equal(output.blueprint.shell, 'minimal');
  assert.ok(!output.html.includes('이메일만 있으면 시작할 수 있어요.'));

  const incompatible = assembleDesign({...request, pattern: 'mobile-navigation'});
  assert.equal(incompatible.errors?.[0]?.code, 'P_PAGE_TYPE_UNAVAILABLE');
  const unplaced = assembleDesign({...request, context: undefined, pattern: 'dashboard-grid'});
  assert.ok(unplaced.errors?.some(error => error.path === '$.content.form'));
  const automatic = assembleDesign({...request, context: undefined, pattern: undefined});
  assert.equal(automatic.value?.plan.pattern, 'mobile-form');
  await assertAssemblyChannels(request, result);
});

test('Social article retains caller-supplied posts and surrounding editorial content in the compiled output', async () => {
  const request = {purpose: 'editorial-docs', domainContext: 'social', context: 'article', content: {
    title: '동네를 가꾸는 사람들',
    sections: [{title: '모임 소개', body: '함께 나눈 기록입니다.'}],
    list: {title: '최근 게시물', items: [{title: '텃밭 준비', description: '토요일에 모종을 나눕니다.'}, {title: '씨앗 나눔', meta: '정원 모임'}]},
  }};
  const {output, result} = assertDomainOutput(request, 'editorial-article', 'article', ['모임 소개', '함께 나눈 기록입니다.', '최근 게시물', '텃밭 준비', '토요일에 모종을 나눕니다.', '씨앗 나눔', '정원 모임']);
  assert.ok(output.html.indexOf('텃밭 준비') < output.html.indexOf('씨앗 나눔'));
  const missingProse = assembleDesign({...request, content: {title: request.content.title, list: request.content.list}});
  assert.ok(missingProse.errors?.some(({path}) => path === '$.content.list'));
  await assertAssemblyChannels(request, result);
});

test('Mobile App preserves requested dashboard data and diagnoses unsupported content', () => {
  const request = {purpose: 'work-dashboard', domainContext: 'mobile-app', candidates: 1};
  const table = {title: '실측 기록', columns: ['이름', '상태'], rows: [['산책', '완료']]};
  assertDomainOutput({...request, content: {table}}, 'dashboard-grid', 'dashboard', ['실측 기록', '산책']);
  const unsupported = assembleDesign({...request, content: {hero: {title: '첫 화면'}}});
  assert.ok(unsupported.errors?.some(({path}) => path === '$.content.hero'));
});
