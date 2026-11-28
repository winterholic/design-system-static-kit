/**
 * tests/actual-output.test.mjs
 *
 * TASK-TRG-02 / REQUEST §12.3: Actual Output Test
 * 재료 선택(팔레트, 서브토큰, 타이포, 컴포넌트 변형, 시각 패밀리, 레이아웃, 밀도, 표면, 모션)을
 * 대표 조합에서 한 축을 변경했을 때 실제 HTML/CSS 출력이 달라지는지 검증하고,
 * manifest의 선택 ID만 바뀌는 회귀(ADR 0012 §8 D1/D2)를 검사한다.
 */

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  REQUIRED_AXES,
  stripCssComments,
  stripHtmlComments,
  compareOutputs,
  INTENDED_IDENTICAL_CASES,
  getBaselineBlueprint,
  getDashboardBlueprint,
  verifyAllAxes,
} from '../scripts/actual-output-verify.mjs';
import {
  assembleDesign,
  compileBlueprint,
  validateBlueprint,
  assembleBlueprint,
} from '../src/service/index.mjs';

test('1. 9 required axes are registered, and the actual verification engine reports an omitted axis', () => {
  const EXPECTED = [
    'palette',
    'subtokenSet',
    'typeSystem',
    'componentVariant',
    'visualFamily',
    'layout',
    'density',
    'surface',
    'motion',
  ];
  assert.equal(REQUIRED_AXES.length, 9, 'must have exactly 9 required axes');
  for (const axis of EXPECTED) {
    assert.ok(REQUIRED_AXES.includes(axis), `Required axis missing: ${axis}`);
  }

  const report = verifyAllAxes({axes: EXPECTED.filter(a => a !== 'motion')});
  assert.equal(report.axisReports.motion.verified, false);
  assert.ok(report.defects.some(d => d.axis === 'motion' && d.defect === 'AXIS_NOT_VERIFIED'));
});

test('2. negative control: detects and fails regressions where only selection ID, comments, or metadata change without substantive output', () => {
  const baseBp = getBaselineBlueprint();
  const compiled = compileBlueprint(baseBp, {include: ['html', 'css', 'tokens', 'manifest']});
  assert.equal(compiled.ok, true);
  const baseOut = compiled.value;

  // 음성 대조 2A: manifest의 materials ID만 변경되고 HTML/CSS는 완전히 동일한 경우
  const tamperedManifest = {
    ...baseOut,
    manifest: {
      ...baseOut.manifest,
      platform: {
        ...baseOut.manifest.platform,
        materials: {
          ...baseOut.manifest.platform.materials,
          palette: 'palette:fake-tampered-id',
        },
      },
    },
  };
  const result2A = compareOutputs(baseOut, tamperedManifest);
  assert.equal(result2A.ok, false, 'must reject when only manifest ID changes');
  assert.equal(result2A.defect, 'METADATA_ONLY_CHANGE');
  assert.match(result2A.message, /ADR 0012 §8 D1\/D2 회귀/);

  // 음성 대조 2B: CSS 주석 헤더(선택 정보 표시)만 바뀌고 실질적인 CSS 규칙·값은 동일한 경우
  const tamperedCssComments = {
    ...baseOut,
    css: baseOut.css.replace(/palette:[a-z-]+/, 'palette:different-in-comment-only'),
  };
  assert.notEqual(tamperedCssComments.css, baseOut.css, 'raw css differs because comment changed');
  const result2B = compareOutputs(baseOut, tamperedCssComments);
  assert.equal(result2B.ok, false, 'must reject when only CSS comments change');
  assert.equal(result2B.defect, 'METADATA_ONLY_CHANGE');

  // 음성 대조 2C: HTML 주석만 추가·변경되고 실제 DOM 요소·속성은 동일한 경우
  const tamperedHtmlComments = {
    ...baseOut,
    html: `<!-- selection: palette:different -->\n` + baseOut.html,
  };
  assert.notEqual(tamperedHtmlComments.html, baseOut.html, 'raw html differs because comment was added');
  const result2C = compareOutputs(baseOut, tamperedHtmlComments);
  assert.equal(result2C.ok, false, 'must reject when only HTML comments change');
  assert.equal(result2C.defect, 'METADATA_ONLY_CHANGE');
});

test('2b. actual-output engine rejects motion ID-only changes, unused rules, formatting, missing outputs, and unregistered exceptions', () => {
  const base = {
    html: '<main data-motion="calm"><button class="action">Go</button></main>',
    css: 'main[data-motion="calm"] .action{transition:opacity 120ms}',
    tokens: {motion: 'calm'},
  };
  const expectRejected = (after, opts) => assert.equal(compareOutputs(base, after, opts).ok, false);

  assert.equal(compareOutputs(base, {...base, html: base.html.replace('calm', 'expressive')}, {axis: 'motion'}).defect, 'UNAPPLIED_DOM_SIGNAL');
  const bareValueBase = {html: '<main data-mode="calm"></main>', css: 'main[data-mode=calm]{display:grid}'};
  assert.equal(compareOutputs(bareValueBase, {...bareValueBase, html: '<main data-mode="expressive"></main>'}).defect, 'UNAPPLIED_DOM_SIGNAL', 'bare CSS values must be matched by value and remain unconsumed when no rule targets the new ID');
  assert.equal(compareOutputs(base, {...base, css: `${base.css}.never-used{color:red}`}, {axis: 'motion'}).defect, 'UNAPPLIED_CSS_CHANGE');
  assert.equal(compareOutputs(base, {...base, css: 'main[data-motion="calm"] .action { transition: opacity 120ms; }'}, {axis: 'motion'}).defect, 'UNAPPLIED_CSS_CHANGE');
  assert.equal(compareOutputs(base, {tokens: {motion: 'expressive'}}, {axis: 'motion'}).defect, 'OUTPUT_MISSING');
  expectRejected(base, {intended: true, expectedCase: 'unregistered', diagnostics: []});
  assert.equal(compareOutputs(base, base, {intended: true, expectedCase: 'profile-validation-only', diagnostics: []}).defect, 'INTENDED_CASE_UNVERIFIED');

  const unused = {html: '<main></main>', css: ':root{--paint:red}.missing{color:black}', tokens: {paint: 'red'}};
  const changedUnused = {...unused, css: unused.css.replace('red', 'blue'), tokens: {paint: 'blue'}};
  assert.equal(compareOutputs(unused, changedUnused).defect, 'UNUSED_TOKEN_CHANGE');

  const applied = {html: '<main class="painted"></main>', css: ':root{--paint:red}.painted{color:var(--paint)}', tokens: {paint: 'red'}};
  const appliedChanged = {...applied, css: applied.css.replace('red', 'blue'), tokens: {paint: 'blue'}};
  const appliedResult = compareOutputs(applied, appliedChanged);
  assert.equal(appliedResult.ok, true);
  assert.deepEqual(appliedResult.usedTokenDiff, ['--paint']);
});

test('2c. CSS needs a matching DOM relationship and a declaration change', () => {
  const unrelated = {html: '<main><section class="outer"></section><button class="action">Go</button></main>', css: '.action{color:black}'};
  assert.equal(compareOutputs(unrelated, {...unrelated, css: unrelated.css + '.outer .action{color:red}'}).ok, false);
  const nested = {...unrelated, html: '<main><section class="outer"><button class="action">Go</button></section></main>'};
  assert.equal(compareOutputs(nested, {...nested, css: nested.css + '.outer .action{color:red}'}).ok, true);
  const sameStyle = {html: '<main data-family="soft">Go</main>', css: '[data-family=soft]{color:black}[data-family=bold]{color:black}'};
  assert.equal(compareOutputs(sameStyle, {...sameStyle, html: sameStyle.html.replace('soft', 'bold')}).ok, false);
});

test('2d. actual verification engine surfaces rejected required candidates instead of skipping them', () => {
  const invalidBaseline = getBaselineBlueprint();
  invalidBaseline.materials.palette = 'palette:nonexistent-test-only';
  const report = verifyAllAxes({baselineBlueprint: invalidBaseline});
  const component = report.axisReports.componentVariant;
  assert.equal(component.verified, false);
  const rejected = report.defects.find(d => d.axis === 'componentVariant' && d.defect === 'CANDIDATE_COMPILE_REJECTED');
  assert.ok(rejected);
  assert.ok(rejected.errors.some(e => e.code === 'MATERIALS_UNKNOWN' && e.path === '$.materials.palette' && e.hint));
  assert.equal(report.skippedItems.length, 0);
});

test('3. intended identical output: legacy palette and validation-only profile must carry explicit cause and diagnostic evidence', () => {
  // 케이스 3A: Blueprint 2.7.0에서 materials가 있을 때 최상위 legacy palette 변경 -> 출력 무변화 & PALETTE_IGNORED 경고 발생
  const baseBp = getBaselineBlueprint();
  const bpPal1 = structuredClone(baseBp);
  const bpPal2 = structuredClone(baseBp);
  bpPal1.palette = 'ocean';
  bpPal2.palette = 'pearl';

  const v1 = validateBlueprint(bpPal1);
  const v2 = validateBlueprint(bpPal2);
  assert.ok(v1.warnings.some(w => w.code === 'PALETTE_IGNORED'), 'v1 must emit PALETTE_IGNORED');
  assert.ok(v2.warnings.some(w => w.code === 'PALETTE_IGNORED'), 'v2 must emit PALETTE_IGNORED');

  const c1 = compileBlueprint(bpPal1, {include: ['html', 'css']});
  const c2 = compileBlueprint(bpPal2, {include: ['html', 'css']});
  assert.equal(c1.ok && c2.ok, true);

  const cmpA = compareOutputs(c1.value, c2.value, {
    intended: true,
    expectedCase: 'legacy-palette-with-materials',
    diagnostics: [...v1.warnings, ...v2.warnings].map(w => w.code),
  });
  assert.equal(cmpA.ok, true);
  assert.equal(cmpA.intended, true);
  assert.equal(cmpA.evidence, 'PALETTE_IGNORED');
  assert.ok(cmpA.reason.includes('materials.palette가 색상을 결정'));

  // 케이스 3B: Blueprint 2.6.0 erp profile 변경 -> 출력 무변화 & PROFILE_NO_OUTPUT_EFFECT 경고 발생
  const erpDoc = assembleBlueprint({profile: 'erp'}).value.blueprint;
  const vErp = validateBlueprint(erpDoc);
  assert.ok(vErp.warnings.some(w => w.code === 'PROFILE_NO_OUTPUT_EFFECT'), 'must emit PROFILE_NO_OUTPUT_EFFECT');

  const {profile: _p, ...withoutProfile} = erpDoc;
  const cErp1 = compileBlueprint(withoutProfile, {include: ['html', 'css']});
  const cErp2 = compileBlueprint(erpDoc, {include: ['html', 'css']});
  assert.equal(cErp1.ok && cErp2.ok, true);

  const cmpB = compareOutputs(cErp1.value, cErp2.value, {
    intended: true,
    expectedCase: 'profile-validation-only',
    diagnostics: vErp.warnings.map(w => w.code),
  });
  assert.equal(cmpB.ok, true);
  assert.equal(cmpB.intended, true);
  assert.equal(cmpB.evidence, 'PROFILE_NO_OUTPUT_EFFECT');
  assert.ok(cmpB.reason.includes('검증 제약일 뿐'));

  // 의도된 동일 출력 실패 검증: 실제 출력이 변경되었는데 의도된 동일 출력 플래그를 넘긴 경우 실패해야 함
  const bpDiffMotion = structuredClone(baseBp);
  bpDiffMotion.materials.motion = 'motion:expressive';
  const cDiff = compileBlueprint(bpDiffMotion, {include: ['html', 'css']});
  const cmpFalseIntended = compareOutputs(c1.value, cDiff.value, {intended: true});
  assert.equal(cmpFalseIntended.ok, false);
  assert.equal(cmpFalseIntended.defect, 'UNEXPECTED_OUTPUT_CHANGE');
});

test('4. single-axis probes use applied output signals and expose unsupported material axes', () => {
  const baseBp = getBaselineBlueprint();
  const dashBp = getDashboardBlueprint();

  // (1) Palette: CSS 색상 토큰 변수 및 선언값 변경
  {
    const b1 = structuredClone(baseBp), b2 = structuredClone(baseBp);
    b1.materials.palette = 'palette:slate-neutral';
    b2.materials.palette = 'palette:ocean-cool';
    const c1 = compileBlueprint(b1, {include: ['html', 'css', 'tokens']});
    const c2 = compileBlueprint(b2, {include: ['html', 'css', 'tokens']});
    assert.equal(c1.ok && c2.ok, true);
    const cmp = compareOutputs(c1.value, c2.value);
    assert.equal(cmp.ok, true);
    assert.equal(cmp.cssDiff, true, 'palette change must change substantive CSS');
    assert.notEqual(stripCssComments(c1.value.css), stripCssComments(c2.value.css));
  }

  // (2) SubtokenSet: CSS 역할 매핑 변수 변경
  {
    const b1 = structuredClone(baseBp), b2 = structuredClone(baseBp);
    b1.materials.palette = 'palette:ocean-cool';
    b2.materials.palette = 'palette:ocean-cool';
    b1.materials.subtokenSet = 'subtoken-set:standard';
    b2.materials.subtokenSet = 'subtoken-set:tinted';
    const c1 = compileBlueprint(b1, {include: ['html', 'css', 'tokens']});
    const c2 = compileBlueprint(b2, {include: ['html', 'css', 'tokens']});
    assert.equal(c1.ok && c2.ok, true);
    const cmp = compareOutputs(c1.value, c2.value);
    assert.equal(cmp.ok, true);
    assert.equal(cmp.cssDiff, true, 'subtokenSet change must change substantive CSS');
    assert.notEqual(stripCssComments(c1.value.css), stripCssComments(c2.value.css));
  }

  // (3) Typography: 서체 스택 및 27개 역할 타이포 변수 변경
  {
    const b1 = structuredClone(baseBp), b2 = structuredClone(baseBp);
    b1.materials.typeSystem = 'type-system:mkt-launch';
    b2.materials.typeSystem = 'type-system:work-product-geometric';
    const c1 = compileBlueprint(b1, {include: ['html', 'css', 'tokens']});
    const c2 = compileBlueprint(b2, {include: ['html', 'css', 'tokens']});
    assert.equal(c1.ok && c2.ok, true);
    const cmp = compareOutputs(c1.value, c2.value);
    assert.equal(cmp.ok, true);
    assert.equal(cmp.cssDiff, true, 'typeSystem change must change substantive CSS');
    assert.notEqual(stripCssComments(c1.value.css), stripCssComments(c2.value.css));
  }

  // (4) Component Variant: 같은 랜딩 콘텐츠와 chart visual에서 hero 변형이 실제 데스크톱 규칙을 소비
  {
    const b1 = structuredClone(baseBp), b2 = structuredClone(baseBp);
    const hero1 = b1.tree.children.find(n => n.type === 'hero');
    const hero2 = b2.tree.children.find(n => n.type === 'hero');
    assert.ok(hero1 && hero2);
    assert.equal(hero1.visual, 'chart');
    assert.equal(hero2.visual, 'chart');
    for (const c of b2.tree.children) {
      if (c.type === 'hero' && c.variant === 'split') {
        c.variant = 'product';
        break;
      }
    }
    const c1 = compileBlueprint(b1, {include: ['html', 'css', 'tokens']});
    const c2 = compileBlueprint(b2, {include: ['html', 'css', 'tokens']});
    assert.equal(c1.ok && c2.ok, true);
    const cmp = compareOutputs(c1.value, c2.value, {requiredSignals: [
      {selector: '.kit-hero[data-variant=product][data-visual]', property: 'grid-template-columns'},
      {selector: '.kit-hero[data-variant=product] .kit-hero-visual', property: 'order'},
    ]});
    assert.equal(cmp.ok, true, 'product variant must change applied desktop hero layout rules');
    assert.equal(cmp.cssDiff, true);
    assert.deepEqual(cmp.appliedSignals, [
      {selector: '.kit-hero[data-variant=product][data-visual]', property: 'grid-template-columns', value: 'minmax(0,1fr)minmax(0,1fr)'},
      {selector: '.kit-hero[data-variant=product] .kit-hero-visual', property: 'order', value: '-1'},
    ]);
    assert.notEqual(stripHtmlComments(c1.value.html), stripHtmlComments(c2.value.html));
  }

  // (5) Visual Family: 실제 카드 두 개를 포함하는 공개 Blueprint에서 family 변경
  {
    const request = {
      purpose: 'work-dashboard', pattern: 'dashboard-grid',
      components: [
        {base: 'base-component:card-surface', content: {id: 'summary', title: '요약', body: '첫 카드'}},
        {base: 'base-component:card-surface', content: {id: 'activity', title: '활동', body: '둘째 카드'}},
      ],
    };
    const assembled = assembleDesign(request, {include: ['blueprint']});
    assert.equal(assembled.ok, true);
    const dashboard = assembled.value.candidates[0].value.blueprint;
    const b1 = structuredClone(dashboard), b2 = structuredClone(dashboard);
    b1.materials.families = {'base-component:card-surface': 'family:soft'};
    b2.materials.families = {'base-component:card-surface': 'family:bold'};
    const c1 = compileBlueprint(b1, {include: ['html', 'css', 'tokens']});
    const c2 = compileBlueprint(b2, {include: ['html', 'css', 'tokens']});
    assert.equal(c1.ok && c2.ok, true);
    assert.equal((c1.value.html.match(/class="kit-ctl-card"[^>]*data-family="soft"/g) ?? []).length, 2);
    assert.equal((c2.value.html.match(/class="kit-ctl-card"[^>]*data-family="bold"/g) ?? []).length, 2);
    const cmp = compareOutputs(c1.value, c2.value);
    assert.equal(cmp.ok, true, 'family rules must apply to the emitted card-surface nodes');
    assert.equal(cmp.cssDiff, true);

    // 음성 사례: 기존 랜딩에는 card-surface DOM이 없으므로 같은 family 변경은 적용되지 않아야 한다.
    const landingSoft = structuredClone(baseBp), landingBold = structuredClone(baseBp);
    landingSoft.materials.families = {'base-component:card-surface': 'family:soft'};
    landingBold.materials.families = {'base-component:card-surface': 'family:bold'};
    const l1 = compileBlueprint(landingSoft, {include: ['html', 'css', 'tokens']});
    const l2 = compileBlueprint(landingBold, {include: ['html', 'css', 'tokens']});
    assert.equal(l1.ok && l2.ok, true);
    assert.doesNotMatch(l1.value.html, /class="kit-ctl-card"[^>]*data-family=/);
    assert.equal(compareOutputs(l1.value, l2.value).defect, 'UNAPPLIED_CSS_CHANGE');
  }

  // (6) Layout: assembleDesign pattern 및 Blueprint width/columns 변경
  {
    const r1 = assembleDesign({purpose: 'work-dashboard', pattern: 'dashboard-grid', candidates: 1});
    const r2 = assembleDesign({purpose: 'work-dashboard', pattern: 'erp-workspace', candidates: 1});
    assert.equal(r1.ok && r2.ok, true);
    const cmpAssemble = compareOutputs(r1.value.candidates[0].value, r2.value.candidates[0].value);
    assert.equal(cmpAssemble.ok, true);
    assert.equal(cmpAssemble.htmlDiff, true, 'assembleDesign layout pattern change must change HTML');

    const b1 = structuredClone(dashBp), b2 = structuredClone(dashBp);
    b1.width = 'standard';
    b2.width = 'wide';
    const c1 = compileBlueprint(b1, {include: ['html', 'css', 'tokens']});
    const c2 = compileBlueprint(b2, {include: ['html', 'css', 'tokens']});
    assert.equal(c1.ok && c2.ok, true);
    const cmpWidth = compareOutputs(c1.value, c2.value);
    assert.equal(cmpWidth.ok, true);
    assert.equal(cmpWidth.htmlDiff, false, 'width metadata is not a DOM difference');
    assert.equal(cmpWidth.cssDiff, true, 'width change must alter the applied layout CSS');
  }

  // (7) Density: CSS spacing 토큰 및 여백 규칙 변경
  {
    const b1 = structuredClone(baseBp), b2 = structuredClone(baseBp);
    b1.density = 'compact';
    b2.density = 'spacious';
    const c1 = compileBlueprint(b1, {include: ['html', 'css', 'tokens']});
    const c2 = compileBlueprint(b2, {include: ['html', 'css', 'tokens']});
    assert.equal(c1.ok && c2.ok, true);
    const cmp = compareOutputs(c1.value, c2.value);
    assert.equal(cmp.ok, true);
    assert.equal(cmp.cssDiff, true, 'density change must change substantive CSS');
  }

  // (8) Surface: HTML shell data-surface 속성 및 CSS 표면 레이어 규칙 변경
  {
    const b1 = structuredClone(baseBp), b2 = structuredClone(baseBp);
    b1.materials.surface = 'surface:soft-layered';
    b2.materials.surface = 'surface:tonal-sheet';
    const c1 = compileBlueprint(b1, {include: ['html', 'css', 'tokens']});
    const c2 = compileBlueprint(b2, {include: ['html', 'css', 'tokens']});
    assert.equal(c1.ok && c2.ok, true);
    const cmp = compareOutputs(c1.value, c2.value);
    assert.equal(cmp.ok, true);
    assert.equal(cmp.htmlDiff, false, 'surface data attribute is not counted as a visual difference');
    assert.equal(cmp.cssDiff, true, 'surface change must change CSS surface rules');
  }

  // (9) Motion: HTML shell data-motion 속성 및 CSS 트랜지션/이징 규칙 변경
  {
    const b1 = structuredClone(baseBp), b2 = structuredClone(baseBp);
    b1.materials.motion = 'motion:calm';
    b2.materials.motion = 'motion:expressive';
    const c1 = compileBlueprint(b1, {include: ['html', 'css', 'tokens']});
    const c2 = compileBlueprint(b2, {include: ['html', 'css', 'tokens']});
    assert.equal(c1.ok && c2.ok, true);
    const cmp = compareOutputs(c1.value, c2.value);
    assert.equal(cmp.ok, true);
    assert.equal(cmp.htmlDiff, false, 'motion data attribute is not counted as a visual difference');
    assert.equal(cmp.cssDiff, true, 'motion change must change CSS motion rules');
  }
});

test('5. full verification engine aggregates traversal counts, comparison counts, and diagnostics cleanly', () => {
  const report = verifyAllAxes();
  assert.equal(report.totalAxes, 9);
  assert.equal(report.verifiedAxes, 9, 'All required axes must have applied output evidence');
  assert.equal(report.totalComparisons, 9, 'Use one deterministic representative comparison per required axis');
  assert.equal(report.totalSubstantiveDiffs, 9);
  assert.deepEqual(report.defects, []);
  assert.equal(report.skippedItems.length, 0, 'Rejected candidates must be recorded as defects, never skipped');
  assert.deepEqual(report.axisReports.layout.candidates, ['layout:bento', 'layout:equal-grid']);
  assert.equal(report.axisReports.layout.evidence.cssDiff, true);

  for (const axis of REQUIRED_AXES) {
    const r = report.axisReports[axis];
    assert.ok(r, `Report missing for axis ${axis}`);
    assert.equal(r.verified, true, `Required axis did not produce an applied output difference: ${axis}`);
    assert.ok(r.traversed >= 2, `Axis ${axis} should compare two candidates`);
    assert.equal(r.comparisons, 1, `Axis ${axis} should run one representative comparison`);
    assert.equal(r.diffs, r.verified ? r.comparisons : 0, `Only verified comparisons count as substantive diffs for ${axis}`);
  }
});
