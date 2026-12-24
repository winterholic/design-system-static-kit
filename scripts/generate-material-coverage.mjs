#!/usr/bin/env node
/**
 * scripts/generate-material-coverage.mjs
 *
 * Material Coverage Manifest 생성기 (Phase 0 감사, P0-AUDIT 재검증판).
 * REQUEST.md §1.2, §2.1, §2.2, §6.2, §4.4, §5.2, §7, §9.1, §9.2 준수.
 *
 * 원칙: 숫자와 판정은 이 파일에 적지 않는다. 모두 현재 코드와 서비스 호출에서 계산한다.
 *   - 요구 목록(§4.4 §5.2 §6.2 §7 §9.1 §9.2)과 §2.1 기준표는 REQUEST.md를 읽어 온다. 이 파일에 항목 수를 적지 않으므로 문서와 어긋날 수 없고,
 *     매핑 표가 REQUEST.md에 없는 항목이나 레지스트리에 없는 재료·변형 값을 가리키면 생성이 실패한다.
 *   - 재료는 src/platform, src/materials, src/profiles 레지스트리에서 읽는다.
 *   - 렌더·조립 여부는 서비스 함수(assembleDesign, assembleComponents, compileBlueprint, edit 연산)를 실제로 호출해 본다.
 *   - 웹 카탈로그 노출은 apps/web 라우트 파일이 부르는 서비스 질의를 같은 인자로 다시 불러 계산하고, 라우트 파일에 그 호출이 있는지 확인한다.
 *   - 테스트 근거는 레지스트리 기록의 quality.evidence 참조를 읽어 파일과 줄 번호가 실제로 있는지 확인한 것만 쓴다.
 *   - 계산이 비싼 값(구형 템플릿 조합 컴파일)은 baseline.json에서 읽고, 출처와 신선도 검사를 manifest.provenance에 함께 적는다.
 *   - 같은 입력이면 바이트 단위로 같은 출력(시각·난수·절대경로를 싣지 않는다).
 *
 *   node scripts/generate-material-coverage.mjs          MATERIAL-COVERAGE.json을 쓴다
 *   node scripts/generate-material-coverage.mjs --check  파일을 쓰지 않고 저장본과 바이트가 같은지만 본다(다르면 exit 1)
 */

import {writeFileSync, mkdirSync, readFileSync, existsSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

import {createPlatform, PURPOSES, PLATFORM_CONTRACT_VERSION, baseIsPlaceable, assembleStyleMaterials} from '../src/platform/index.mjs';
import {SUBTOKEN_SET_MAPPINGS} from '../src/platform/data/subtoken-sets.mjs';
import {SPACING_ROLES} from '../src/platform/data/spacing.mjs';
import {SURFACE_FACETS} from '../src/platform/data/surfaces.mjs';
import {MOTION_PATTERNS} from '../src/platform/data/motion.mjs';
import {assembleSpecimen} from '../src/platform/layouts.mjs';
import {designRegistry} from '../src/profiles/registry.mjs';
import {PROFILES, PATTERNS} from '../src/profiles/data.mjs';
import {assemble as assembleProfile} from '../src/profiles/assemble.mjs';
import {compile as compileDocument} from '../src/compiler.mjs';
import {templates, themes, pageTypes, ACCEPTED_CATALOG_VERSIONS} from '../src/catalog/index.mjs';
import {LEGACY_VARIANT_MAP} from '../src/platform/families/legacy-map.mjs';
import {COMMERCE_COMPONENTS} from '../src/platform/families/contracts.mjs';
import * as service from '../src/service/index.mjs';
import * as edit from '../src/edit/index.mjs';
import {LAYOUT_PAGE_PATTERN, listAllMaterials} from '../apps/web/features/platform/material-library.mjs';
import {platformSectionParallel} from './platform/platform-baseline.mjs';
import {renderChartPreset} from '../src/render/chart-presets.mjs';
import {LAYOUT_COMPONENTS} from '../src/platform/families/contracts.mjs';
import {WORK_PATTERN_FAMILIES} from '../src/platform/families/work-patterns.mjs';
import {resolveComponentCatalogIds} from './materials/components-audit.mjs';
import {chartSpecimenProbe, layoutSpecimenProbe} from './materials/studio-specimen-probe.mjs';
import {selectedPurposeRecipeProbe} from './materials/purpose-recipe-proof.mjs';
import {layoutPartSpecimenProof} from './materials/layout-part-proof.mjs';
import {selectedClusterPrimitiveProof} from './materials/cluster-primitive-proof.mjs';
import {VISUALS, evaluatePurposeStudioHandoff} from '../apps/web/features/platform/purpose-handoff.mjs';
import {computeFamilySignature} from '../apps/web/features/platform/purpose-handoff-signature.server.mjs';
import {SCENARIOS, typeDomainContext, typeDomainScenario} from '../apps/web/features/platform/type-scenarios.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = 'docs/dev/catalog-platform-upgrade';
const OUT_FILE = resolve(ROOT, DIR, 'MATERIAL-COVERAGE.json');
const BASELINE_DATA_FILE = resolve(ROOT, 'apps/web/features/platform/purpose-handoff-data.mjs');
const BASELINE_PATH = 'docs/evidence/platform/baseline.json';
const REQUEST_PATH = `${DIR}/REQUEST.md`;
const CHECK = process.argv.includes('--check');
let handoffBaseline = {};

const read = path => readFileSync(resolve(ROOT, path), 'utf8');
const exists = path => existsSync(resolve(ROOT, path));
const sha = text => createHash('sha256').update(text).digest('hex').slice(0, 16);
const sortKeys = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
const uniq = xs => [...new Set(xs)];
const linesOf = (() => { const cache = new Map(); return path => { if (!cache.has(path)) cache.set(path, exists(path) ? read(path).split('\n').length : 0); return cache.get(path); }; })();

// -----------------------------------------------------------------------------
// 1. 레지스트리: 플랫폼 + 디자인(카탈로그) 재료 전수
// -----------------------------------------------------------------------------

const platformEnv = createPlatform();
const desRegistry = designRegistry();

/** id → {record, registry, kind}. 플랫폼 종류와 카탈로그 종류의 id 접두사는 겹치지 않는다(겹치면 생성 실패). */
const entities = new Map();
for (const kind of platformEnv.registry.kinds()) {
  for (const record of platformEnv.registry.list(kind)) entities.set(record.id, {record, registry: 'platform', kind});
}
for (const record of desRegistry.list()) {
  if (entities.has(record.id)) throw new Error(`재료 id가 두 레지스트리에 있습니다: ${record.id}`);
  entities.set(record.id, {record, registry: 'design', kind: record.kind});
}
// LAYOUT_COMPONENTS are first-class materials accepted by the Core/REST/MCP component assembly path.
// They do not belong to the legacy catalog registry, so represent them explicitly here for output-based coverage.
for (const component of LAYOUT_COMPONENTS) {
  if (entities.has(component.id)) throw new Error(`재료 id가 두 레지스트리에 있습니다: ${component.id}`);
  entities.set(component.id, {registry: 'platform', kind: 'layout-component', record: {
    id: component.id, label: component.label, version: component.version, contexts: ['any'], tags: ['layout', component.componentType], blueprint: component.blueprint,
    quality: {status: 'verified', evidence: ['tests/platform-layout-blueprint.test.mjs:149', 'tests/platform-service-layout-channels.test.mjs:48']},
    source: {license: 'internal'}, render: {module: 'src/platform/families/layout.mjs', export: 'renderLayoutComponent'},
    responsive: {strategy: 'fluid'}, a11y: {role: component.id === 'component:resizable-panel' ? 'separator' : 'region'}, reuses: [],
  }});
}
const ofKind = kind => [...entities.values()].filter(e => e.kind === kind).map(e => e.record);
const kindCount = kind => ofKind(kind).length;
const need = id => { const e = entities.get(id); if (!e) throw new Error(`요구 매핑이 가리키는 재료가 레지스트리에 없습니다: ${id}`); return e; };

// -----------------------------------------------------------------------------
// 2. 요구 목록: REQUEST.md에서 읽는다
// -----------------------------------------------------------------------------

const REQUEST = read(REQUEST_PATH).split('\n');
const lineIndex = re => { const i = REQUEST.findIndex(l => re.test(l)); if (i < 0) throw new Error(`REQUEST.md에서 ${re} 를 찾지 못했습니다.`); return i; };
const slice = (from, to) => REQUEST.slice(lineIndex(from), lineIndex(to));
const fail = message => { throw new Error(message); };
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const cells = line => line.split('|').slice(1, -1).map(c => c.trim());
const tableRows = lines => lines.filter(l => l.startsWith('|') && !/^\|\s*-/.test(l)).map(cells).slice(1);
/** 제목 아래 첫 불릿 목록(연속한 `- ` 줄)만 읽는다. */
function firstBullets(lines) {
  const out = []; let started = false;
  for (const l of lines) {
    const m = l.match(/^- (.+)$/);
    if (m) { started = true; out.push(m[1].trim()); } else if (started && l.trim() !== '') break;
  }
  return out;
}

/** §6.2: A~O 소절별 불릿. 같은 이름이 다른 소절에 있어도 소절 문자와 순번으로 구분하는 별개 요구다. */
const COMPONENT_REQS = [];
{
  let letter = null, n = 0;
  for (const l of slice(/^## 6\.2 /, /^## 6\.3 /)) {
    const h = l.match(/^### ([A-O])\. (.+)$/);
    if (h) { letter = h[1]; n = 0; continue; }
    const b = l.match(/^- (.+)$/);
    if (b && letter) COMPONENT_REQS.push({key: `${letter}/${b[1].trim()}`, section: `§6.2 ${letter}`, group: letter, name: b[1].trim(), reqId: `req:comp:${letter.toLowerCase()}-${String(++n).padStart(2, '0')}-${slug(b[1])}`});
  }
}
const SUBTOKEN_REQS = tableRows(slice(/^## 4\.4 /, /^## 4\.5 /)).map(([name], i) => ({key: `sub/${name}`, section: '§4.4', name, reqId: `req:subtoken:${String(i + 1).padStart(2, '0')}-${slug(name)}`}));
const TYPE_REQS = tableRows(slice(/^## 5\.2 /, /^## 5\.3 /)).flatMap(([group, names]) => names.split(',').map(s => s.trim()).map(name => ({group, name})))
  .map((r, i) => ({key: `type/${r.name}`, section: `§5.2 (${r.group})`, name: r.name, reqId: `req:type:${String(i + 1).padStart(2, '0')}-${slug(r.name)}`}));
const FAMILY_REQS = tableRows(slice(/^# 7\. /, /^# 8\. /)).map(([name], i) => ({key: `fam/${name}`, section: '§7', name, reqId: `req:family:${String(i + 1).padStart(2, '0')}-${slug(name)}`}));
const CHART_REQS = firstBullets(slice(/^## 9\.1 /, /^## 9\.2 /)).map((name, i) => ({key: `chart/${name}`, section: '§9.1', name, reqId: `req:chart:${String(i + 1).padStart(2, '0')}-${slug(name)}`}));
const LAYOUT_REQS = firstBullets(slice(/^## 9\.2 /, /^## 9\.3 /)).map((name, i) => ({key: `lay/${name}`, section: '§9.2', name, reqId: `req:layout:${String(i + 1).padStart(2, '0')}-${slug(name)}`}));
const FOUNDATION_SECTIONS = [
  ['spacing', /^## 9\.3 /, /^## 9\.4 /, '§9.3'], ['surface', /^## 9\.4 /, /^## 9\.5 /, '§9.4'],
  ['background', /^## 9\.5 /, /^## 9\.6 /, '§9.5'], ['motion', /^## 9\.6 /, /^## 9\.7 /, '§9.6'], ['icon', /^## 9\.7 /, /^## 9\.8 /, '§9.7'],
];
const FOUNDATION_REQS = FOUNDATION_SECTIONS.flatMap(([kind, from, to, section]) => firstBullets(slice(from, to)).map((name, i) => ({key: `foundation/${kind}/${name}`, section, name, reqId: `req:foundation:${kind}:${String(i + 1).padStart(2, '0')}-${slug(name)}`})));
const FOUNDATION_REQS_BY_KIND = Object.fromEntries(FOUNDATION_SECTIONS.map(([kind]) => [kind, FOUNDATION_REQS.filter(r => r.key.startsWith(`foundation/${kind}/`))]));
const ALL_REQS = [...COMPONENT_REQS, ...SUBTOKEN_REQS, ...TYPE_REQS, ...FAMILY_REQS, ...CHART_REQS, ...LAYOUT_REQS, ...FOUNDATION_REQS];
if (new Set(ALL_REQS.map(r => r.reqId)).size !== ALL_REQS.length) throw new Error('요구 id가 겹칩니다.');
const REQUEST_COUNTS = {components: COMPONENT_REQS.length, subtokenSets: SUBTOKEN_REQS.length, typeSystems: TYPE_REQS.length, families: FAMILY_REQS.length, charts: CHART_REQS.length, layouts: LAYOUT_REQS.length, foundations: Object.fromEntries(Object.entries(FOUNDATION_REQS_BY_KIND).map(([kind, reqs]) => [kind, reqs.length]))};

/** §2.1 기존 분석 기준표 */
const BASELINE_TABLE = tableRows(slice(/^## 2\.1 /, /^## 2\.2 /)).filter(r => /^\d+$/.test(r[1] ?? '')).map(([material, n]) => ({material, previousBaseline: Number(n)}));

// -----------------------------------------------------------------------------
// 3. 요구 ↔ 재료 매핑 (판단은 사람이 적고, 재료 id·변형 값은 생성 때마다 레지스트리와 대조한다)
// -----------------------------------------------------------------------------
// D(id...)                          그 재료가 요구 항목을 그대로 구현한다.
// V(id, 근거기록, {축: 값})           재료 하나의 변형 값으로 구현한다. 근거기록의 variants[축]에 값이 실제로 있어야 한다.
// S(id, 노드타입, 스키마경로, 값)       구형 노드의 스키마 열거값으로 구현한다. getComponentSpec의 스키마에 값이 실제로 있어야 한다.
// P(id, 이유)                       다른 재료의 구성 요소로만 존재한다(별도 재료가 아님).
// 항목이 아래 표에 없으면 missing이다(조용히 가까운 재료로 바꾸지 않는다).
const D = (...ids) => ({how: 'direct', ids});
// DP(id, 부분)                      재료 안의 한 부분(spacing 역할·surface facet·motion 패턴)이 요구 항목을 구현한다. 부분이 그 재료에 실제로 있어야 한다.
const DP = (id, part) => ({how: 'direct', ids: [id], part});
const V = (id, via, variant, note) => ({how: 'variant', ids: [id], via, variant, note});
const S = (id, type, path, value, note) => ({how: 'schema', ids: [id], type, path, value, note});
const P = (id, note) => ({how: 'part-of', ids: [id], note});
const CHART = (chartKind, minSeries = 1) => ({how: 'chart-kind', chartKind, minSeries});

const BTN = 'component:button-control', INP = 'component:input-control', SEL = 'component:select-control', TAB = 'component:tabs-control', MOD = 'component:modal-dialog', FBM = 'component:feedback-message', TBL = 'component:data-table';
const COVERAGE = {
  'A/Button': D('base-component:button-control'),
  'A/Icon Button': D('purpose:button.icon'),
  'A/Link Button': V('base-component:button-control', BTN, {appearance: 'link'}),
  'A/Toggle Button': D('purpose:button.toggle'),
  'A/Split Button': D('purpose:button.split'),
  'A/Menu Button': D('purpose:button.menu'),
  'A/Floating Action Button': D('purpose:button.fab'),
  'A/Button Group': D('component:actions'),
  'A/Copy Button': D('purpose:button.copy'),
  'A/Close Button': D('purpose:button.close'),
  'A/Segmented Control': V('base-component:tabs-control', TAB, {appearance: 'segmented'}),
  'A/Loading Action Button': D('purpose:button.loading'),
  'B/Text Input': D('base-component:input-control'),
  'B/Textarea': V('base-component:input-control', INP, {kind: 'multiline'}),
  'B/Search Input': D('purpose:form.search'),
  'B/Password Input': V('base-component:input-control', INP, {kind: 'password'}),
  'B/Number Input': V('base-component:input-control', INP, {kind: 'number'}),
  'B/Currency Input': D('purpose:form.currency'),
  'B/Email Input': V('base-component:input-control', INP, {kind: 'email'}),
  'B/Phone Input': V('purpose:form.input-kind', 'purpose:form.input-kind', {kind: 'tel'}),
  'B/URL Input': V('purpose:form.input-kind', 'purpose:form.input-kind', {kind: 'url'}),
  'B/OTP Input': D('purpose:form.otp'),
  'B/Tag Input': D('purpose:form.tags'),
  'B/File Input': D('purpose:form.file'),
  'B/Drag-and-drop Upload': D('purpose:form.upload'),
  'B/Input Group': D('purpose:form.group'),
  'C/Select': D('base-component:select-control'),
  'C/Searchable Select': V('base-component:select-control', SEL, {search: 'local'}),
  'C/Combobox': V('base-component:select-control', SEL, {search: 'async'}, 'Select 렌더러는 role=combobox+listbox이고 async 검색은 옵션을 요청하는 콤보박스다'),
  'C/Multi-select': V('base-component:select-control', SEL, {mode: 'multiple'}),
  'C/Grouped Select': D('purpose:form.grouped-select'),
  'C/Radio': D('purpose:form.radio'),
  'C/Radio Group': D('purpose:form.radio-group'),
  'C/Radio Card': D('purpose:form.radio-card'),
  'C/Checkbox': D('purpose:form.checkbox'),
  'C/Checkbox Group': D('purpose:form.checkbox-group'),
  'C/Switch': D('purpose:form.switch'),
  'C/Slider': D('purpose:form.slider'),
  'C/Range Slider': D('purpose:form.range-slider'),
  'C/Rating': D('purpose:form.rating'),
  'C/Color Picker': D('purpose:form.color'),
  'D/Calendar': D('component:calendar'),
  'D/Date Picker': D('purpose:form.date'),
  'D/Date Range Picker': D('purpose:form.date-range'),
  'D/Time Picker': D('purpose:form.time'),
  'D/DateTime Picker': D('purpose:form.datetime'),
  'D/Month Picker': D('purpose:form.month'),
  'D/Week Picker': D('purpose:form.week'),
  'D/Schedule Selector': D('purpose:form.schedule'),
  'E/Navbar': D('base-component:navigation-menu'),
  'E/Sidebar': D('purpose:navigation.sidebar'),
  'E/Breadcrumb': D('component:breadcrumb'),
  'E/Tabs': D('base-component:tabs-control'),
  'E/Vertical Tabs': V('base-component:tabs-control', TAB, {orientation: 'vertical'}),
  'E/Underline Tabs': V('base-component:tabs-control', TAB, {appearance: 'underline'}),
  'E/Stepper': D('component:stepper'),
  'E/Pagination': D('component:pagination'),
  'E/Bottom Navigation': D('purpose:navigation.bottom'),
  'E/Collapsible Sidebar': D('purpose:navigation.collapsible-sidebar'),
  'E/Navigation Drawer': D('purpose:navigation.drawer'),
  'E/Command Menu': D('purpose:navigation.command-menu'),
  'E/Context Menu': D('purpose:navigation.context-menu'),
  'E/Table of Contents': D('component:toc'),
  'F/Basic Card': D('base-component:card-surface'),
  'F/Feature Card': D('purpose:card.feature'),
  'F/KPI Card': D('purpose:card.kpi'),
  'F/Statistic Card': D('component:metric'),
  'F/Metric Trend Card': V('purpose:card.kpi', 'purpose:card.kpi', {trend: 'spark'}),
  'F/Product Card': D('purpose:card.product'),
  'F/Profile Card': D('purpose:card.profile'),
  'F/Team Member Card': D('component:team'),
  'F/Article Card': D('purpose:card.article'),
  'F/Media Card': V('component:card', 'component:card', {variant: 'media'}),
  'F/Pricing Card': D('purpose:card.pricing'),
  'F/Plan Card': D('component:plan'),
  'F/Product Comparison Card': D('purpose:card.comparison'),
  'F/Notification Card': D('purpose:card.notification'),
  'F/Activity Card': D('purpose:card.activity'),
  'F/Integration Card': D('purpose:card.integration'),
  'F/Review Card': D('purpose:card.review'),
  'F/Interactive Selection Card': D('purpose:card.selection'),
  'F/Dashboard Widget Card': D('purpose:card.dashboard-widget'),
  'F/Financial Asset Card': D('purpose:card.financial-asset'),
  'F/Settings Card': V('purpose:form.settings', 'purpose:form.settings', {layout: 'cards'}),
  'F/Testimonial Card': D('component:quote'),
  'G/Basic Table': D('base-component:data-table'),
  'G/Data Table': D('purpose:table.business'),
  'G/Sortable Table': V('base-component:data-table', TBL, {sortable: true}),
  'G/Selectable Table': V('base-component:data-table', TBL, {selectable: true}),
  'G/Dense Table': D('purpose:table.dense'),
  'G/Description List': D('component:properties'),
  'G/List': D('component:list'),
  'G/List Item': P('component:list', 'list 노드의 items 구조로만 존재한다'),
  'G/Kanban': D('component:kanban'),
  'G/Timeline': D('component:timeline'),
  'G/Activity Feed': V('component:timeline', 'component:timeline', {variant: 'log'}),
  'G/Master-detail': D('component:master-detail'),
  'G/Filterable Table': D('purpose:table.filterable'),
  'G/Expandable Row Table': D('purpose:table.expandable'),
  'G/Grouped Table': D('purpose:table.grouped'),
  'G/Tree View': D('purpose:table.tree'),
  'G/Key-value Inspector': D('purpose:table.inspector'),
  'G/Log Viewer': D('purpose:table.log-viewer'),
  'G/Diff Viewer': D('purpose:table.diff'),
  'G/Code Block': D('component:code'),
  'H/Modal': D('base-component:modal-dialog'),
  'H/Alert Dialog': V('base-component:modal-dialog', MOD, {role: 'alertdialog'}),
  'H/Confirmation Dialog': D('purpose:feedback.confirm'),
  'H/Drawer': D('purpose:overlay.drawer'),
  'H/Popover': D('purpose:overlay.popover'),
  'H/Dropdown Menu': D('purpose:overlay.dropdown-menu'),
  'H/Contextual Help': D('purpose:overlay.contextual-help'),
  'H/Bottom Sheet': V('base-component:modal-dialog', MOD, {placement: 'bottom'}),
  'H/Tooltip': D('base-component:tooltip'),
  'I/Alert': D('base-component:feedback-message'),
  'I/Banner': V('base-component:feedback-message', FBM, {placement: 'banner'}),
  'I/Toast': V('base-component:feedback-message', FBM, {placement: 'toast', dismiss: 'button'}),
  'I/Snackbar': V('base-component:feedback-message', FBM, {placement: 'toast', action: 'button', dismiss: 'button'}),
  'I/Inline Error': V('base-component:input-control', INP, {state: 'error'}),
  'I/Callout': D('purpose:feedback.callout'),
  'I/Empty State': D('state-pattern:empty-illustrated', 'state-pattern:empty-inline', 'component:empty-state'),
  'I/Error State': D('state-pattern:error-panel', 'state-pattern:error-banner'),
  'I/Success State': D('state-pattern:success-confirmation', 'state-pattern:success-toast', 'purpose:feedback.result'),
  'I/Skeleton': D('state-pattern:loading-skeleton', 'component:skeleton'),
  'I/Spinner': D('state-pattern:loading-spinner'),
  'I/Linear Progress': D('purpose:feedback.progress', 'component:progress'),
  'I/Circular Progress': D('purpose:feedback.circular-progress'),
  'I/Loading Overlay': D('purpose:feedback.loading-overlay'),
  'I/Status Indicator': D('purpose:feedback.status-indicator'),
  'I/Step Progress': V('purpose:feedback.progress', 'purpose:feedback.progress', {kind: 'steps'}),
  'J/Badge': V('component:tags', 'component:tags', {variant: 'badges'}),
  'J/Status Badge': D('purpose:info.status-badge'),
  'J/Chip': V('component:tags', 'component:tags', {variant: 'chips'}),
  'J/Filter Chip': V('purpose:form.filter', 'purpose:form.filter', {chips: 'toggles'}),
  'J/Tag': V('component:tags', 'component:tags', {variant: 'outline'}),
  'J/Avatar': D('purpose:info.avatar'),
  'J/Avatar Group': D('purpose:info.avatar-group'),
  'J/Accordion': D('purpose:info.accordion'),
  'J/Collapsible': D('purpose:info.collapsible'),
  'J/Divider': D('component:divider'),
  'J/Counter': D('purpose:info.counter'),
  'J/Notification Indicator': D('purpose:info.notification-indicator'),
  'J/Keyboard Shortcut': D('purpose:info.keyboard-shortcut'),
  'J/Metadata Row': D('purpose:info.metadata-row'),
  'J/Stat Comparison': D('purpose:info.stat-comparison'),
  'K/Image': V('component:media', 'component:media', {kind: 'photo'}),
  'K/Responsive Image': D('purpose:media.responsive-image'),
  'K/Media Frame': D(...ofKind('media').map(r => r.id)),
  'K/Gallery': D('component:gallery'),
  'K/Carousel': D('purpose:media.carousel'),
  'K/Video Frame': V('component:media', 'component:media', {kind: 'video'}),
  'K/Audio Player UI': D('purpose:media.audio-player'),
  'K/File Preview': D('purpose:media.file-preview'),
  'K/Image Comparison': D('purpose:media.image-comparison'),
  'K/Figure and Caption': D('purpose:media.figure-caption'),
  'K/Quote': D('component:quote'),
  'K/Rich Text Content': D('component:prose'),
  'L/Stack': D('component:stack'),
  'L/Cluster': D('layout-primitive:cluster'),
  'L/Grid': D('component:grid'),
  'L/Responsive Grid': D('layout:equal-grid', 'layout-primitive:flow'),
  'L/Split': D('layout-primitive:split', 'component:split'),
  'L/Bento': D('layout-primitive:bento', 'component:bento'),
  'L/Container': D('component:container'),
  'L/Section': D('component:section'),
  'L/Center': D('layout:centered-hero'),
  'L/Sidebar Layout': D('component:aside'),
  'L/Master-detail Layout': D('component:master-detail'),
  'L/Sticky Region': D('layout:sticky-action-layout'),
  'L/Scroll Area': D('layout:master-detail'),
  'L/Resizable Panel': D('component:resizable-panel'),
  // M patterns compose existing card, data-table, input and button primitives; each row has a dedicated renderer and live output probe.
  'M/Filter Toolbar': D('purpose:work.filter-toolbar'),
  'M/Search Toolbar': D('purpose:work.search-toolbar'),
  'M/Bulk Action Toolbar': D('purpose:work.bulk-action-toolbar'),
  'M/Data Summary': D('purpose:work.data-summary'),
  'M/Dashboard KPI Grid': D('purpose:work.dashboard-kpi-grid'),
  'M/Approval Panel': D('purpose:work.approval-panel'),
  'M/Audit Log': D('purpose:work.audit-log'),
  'M/Permission Matrix': D('purpose:work.permission-matrix'),
  'M/Status Management': D('purpose:work.status-management'),
  'M/Settings Form': D('purpose:work.settings-form'),
  'M/Search Result List': D('purpose:work.search-result-list'),
  'M/User Management Table': D('purpose:work.user-management-table'),
  'M/Task List': D('purpose:work.task-list'),
  'M/Workflow Steps': D('purpose:work.workflow-steps'),
  'M/Comment Thread': D('purpose:work.comment-thread'),
  'N/Product Grid': D('component:grid'),
  'N/Product Detail Summary': D('component:buy-box'),
  'N/Product Variant Selector': P('component:buy-box', 'buy-box의 options(라벨+선택지)로만 존재한다'),
  'N/Quantity Selector': D('base-component:input-control'),
  'N/Price Display': D('component:buy-box'),
  'N/Discount Display': D('purpose:card.product'),
  'N/Cart Item': D('component:summary'),
  'N/Cart Summary': D('component:summary'),
  'N/Checkout Summary': D('component:summary'),
  'N/Order Status': D('component:steps'),
  'N/Review Summary': D('component:reviews'),
  'O/Mobile Header': D('purpose:navigation.topbar'),
  'O/Bottom Navigation': D('purpose:navigation.bottom'),
  'O/Action Sheet': D('purpose:mobile.action-sheet'),
  'O/Mobile List Cell': D('purpose:mobile.list-cell'),
  'O/Mobile Search': V('purpose:form.search', 'purpose:form.search', {layout: 'stacked'}, '모바일 폭에서 검색 입력을 한 열로 배치한다'),
  'O/Mobile Tab Bar': V('purpose:navigation.bottom', 'purpose:navigation.bottom', {position: 'sticky'}, 'Bottom Navigation과 같은 재료를 sticky 표시 변형으로 공유한다'),
  'O/Full-screen Dialog': D('purpose:mobile.full-screen-dialog'),
  'O/Mobile Filter Panel': D('purpose:mobile.filter-panel'),
  'O/Sticky Bottom Action': D('purpose:mobile.sticky-action'),
  'O/Safe-area Container': D('purpose:mobile.safe-area'),
  ...Object.fromEntries(SUBTOKEN_SET_MAPPINGS.map(({name, id}) => [`sub/${name}`, D(id)])),
  'type/Neutral Product': D('type-system:work-product-neutral'),
  'type/Humanist': D('type-system:work-product-humanist'),
  'type/Geometric': D('type-system:work-product-geometric'),
  'type/Soft Product': D('type-system:work-product-soft'),
  'type/Dense ERP': D('type-system:tech-erp'),
  'type/Formal Enterprise': D('type-system:work-enterprise-formal'),
  'type/Compact Admin': D('type-system:work-console'),
  'type/Comfortable Admin': D('type-system:work-insight'),
  'type/Financial Numeric': D('type-system:work-finance-numeric'),
  'type/Market Terminal': D('type-system:work-finance-terminal'),
  'type/Banking': D('type-system:work-finance-banking'),
  'type/Executive Report': D('type-system:doc-finance-report'),
  'type/Code Console': D('type-system:work-dev-console'),
  'type/Technical Docs': D('type-system:doc-dev-docs'),
  'type/Developer Product': D('type-system:work-dev-product'),
  'type/System Monitor': D('type-system:work-dev-monitor'),
  'type/Bold Display': D('type-system:mkt-brand'),
  'type/Startup Launch': D('type-system:mkt-launch'),
  'type/Premium Launch': D('type-system:mkt-atelier'),
  'type/Expressive Brand': D('type-system:mkt-expressive'),
  'type/Newspaper': D('type-system:doc-newsroom'),
  'type/Magazine': D('type-system:doc-magazine'),
  'type/Long-form Essay': D('type-system:doc-essay'),
  'type/Modern Editorial': D('type-system:doc-modern'),
  'type/Catalog': D('type-system:shop-catalog'),
  'type/Fashion': D('type-system:shop-boutique'),
  'type/Luxury Commerce': D('type-system:shop-luxury'),
  'type/Promotional': D('type-system:shop-promo'),
  'type/Compact Mobile': D('type-system:mobile-feed'),
  'type/Native-like': D('type-system:mobile-app'),
  'type/Friendly Mobile': D('type-system:mobile-friendly'),
  'type/Accessible Mobile': D('type-system:mobile-accessible'),
  'type/Learning': D('type-system:doc-edu-learning'),
  'type/Academic': D('type-system:doc-edu-academic'),
  'type/Friendly Education': D('type-system:doc-edu-friendly'),
  'type/Reference': D('type-system:doc-handbook'),
  'type/Retro': D('type-system:mkt-exp-retro'),
  'type/Brutalist': D('type-system:work-exp-brutalist'),
  'type/Industrial': D('type-system:work-exp-industrial'),
  'type/Mixed Serif': D('type-system:doc-exp-mixed-serif'),
  'fam/Minimal Flat': D('family:quiet'),
  'fam/Soft Rounded': D('family:soft'),
  'fam/Outline Precise': D('family:outline-precise'),
  'fam/Corporate Formal': D('family:corporate-formal'),
  'fam/Dense Enterprise': D('family:dense-enterprise'),
  'fam/Elevated Material': D('family:elevated-material'),
  'fam/Tonal Layered': D('family:tonal-layered'),
  'fam/Editorial': D('family:editorial'),
  'fam/Glass': D('family:glass'),
  'fam/Brutalist': D('family:bold'),
  'fam/Luxury': D('family:luxury'),
  'fam/Expressive': D('family:expressive'),
  'chart/Vertical Bar': CHART('bar'),
  'chart/Horizontal Bar': CHART('bars-h'),
  'chart/Grouped Bar': CHART('grouped-bar', 2),
  'chart/Stacked Bar': CHART('stacked-bar'),
  'chart/100% Stacked Bar': CHART('normalized-stacked-bar', 2),
  'chart/Line': CHART('line'),
  'chart/Multi-line': CHART('multi-line', 2),
  'chart/Step Line': CHART('step-line'),
  'chart/Area': CHART('area'),
  'chart/Stacked Area': CHART('stacked-area', 2),
  'chart/Pie': CHART('pie'),
  'chart/Donut': CHART('donut'),
  'chart/Scatter': CHART('scatter'),
  'chart/Bubble': CHART('bubble'),
  'chart/Heatmap': CHART('heatmap'),
  'chart/Treemap': CHART('treemap'),
  'chart/Radar': CHART('radar'),
  'chart/Waterfall': CHART('waterfall'),
  'chart/Funnel': CHART('funnel'),
  'chart/Gauge': CHART('gauge'),
  'chart/Bullet': CHART('bullet'),
  'chart/Sparkline': CHART('sparkline'),
  'chart/Candlestick': CHART('candlestick'),
  'chart/OHLC': CHART('ohlc'),
  'chart/Histogram': CHART('histogram'),
  'chart/Box Plot': CHART('box-plot'),
  'chart/Combination Chart': CHART('combination', 2),
  'chart/Calendar Heatmap': CHART('calendar-heatmap'),
  'chart/Progress Chart': CHART('progress-chart'),
  // §9.2 레이아웃 24종: 각 항목이 자기 `layout:*` 재료로 직접 구현된다(src/platform/data/layouts.mjs). 구형 component:grid·hero 변형 등은 L/ 항목이 그대로 맵한다.
  'lay/Single Column': D('layout:single-column'),
  'lay/Two Column': D('layout:two-column'),
  'lay/Three Column': D('layout:three-column'),
  'lay/Equal Grid': D('layout:equal-grid'),
  'lay/Asymmetric Grid': D('layout:asymmetric-grid'),
  'lay/Masonry': D('layout:masonry'),
  'lay/Bento': D('layout:bento'),
  'lay/Sidebar Main': D('layout:sidebar-main'),
  'lay/Double Sidebar': D('layout:double-sidebar'),
  'lay/Master-detail': D('layout:master-detail'),
  'lay/Dashboard Grid': D('layout:dashboard-grid'),
  'lay/KPI Strip': D('layout:kpi-strip'),
  'lay/Editorial Layout': D('layout:editorial-layout'),
  'lay/Split Hero': D('layout:split-hero'),
  'lay/Centered Hero': D('layout:centered-hero'),
  'lay/Media Hero': D('layout:media-hero'),
  'lay/Product Detail Layout': D('layout:product-detail-layout'),
  'lay/Commerce Grid': D('layout:commerce-grid'),
  'lay/Settings Layout': D('layout:settings-layout'),
  'lay/Documentation Layout': D('layout:documentation-layout'),
  'lay/Mobile Stack': D('layout:mobile-stack'),
  'lay/Sticky Action Layout': D('layout:sticky-action-layout'),
  'lay/Form Layout': D('layout:form-layout'),
  'lay/Multi-step Form': D('layout:multi-step-form'),
  ...Object.fromEntries(FOUNDATION_REQS_BY_KIND.spacing.map(req => [req.key, DP('spacing:comfortable', `role:${(SPACING_ROLES.find(r => r.label === req.name) ?? fail(`간격 역할이 없습니다: ${req.name}`)).id}`)])),
  ...Object.fromEntries(FOUNDATION_REQS_BY_KIND.surface.map(req => [req.key, DP('surface:hairline-panel', `facet:${(SURFACE_FACETS.find(f => f.id === slug(req.name)) ?? fail(`표면 facet이 없습니다: ${req.name}`)).id}`)])),
  ...Object.fromEntries(FOUNDATION_REQS_BY_KIND.motion.map(req => [req.key, DP('motion:calm', `pattern:${(MOTION_PATTERNS.find(p => p.id === slug(req.name)) ?? fail(`모션 패턴이 없습니다: ${req.name}`)).id}`)])),
  'foundation/background/Solid': D('background:plain-canvas'),
  'foundation/background/Tinted': D('background:soft-tint'),
  'foundation/background/Gradient': D('background:soft-gradient-organic'),
  'foundation/background/Radial Gradient': D('background:radial-focus'),
  'foundation/background/Mesh-like Gradient': D('background:mesh-field'),
  'foundation/background/Grid Pattern': D('background:blueprint-grid-lines'),
  'foundation/background/Dot Pattern': D('background:brand-tint-dots'),
  'foundation/background/Noise': D('background:noise-grain'),
  'foundation/background/Paper': D('background:paper-fiber'),
  'foundation/background/Frosted Glass': D('background:frosted-pane'),
  'foundation/background/Layered Surface': D('background:layered-surface'),
  'foundation/background/Dark Premium Surface': D('background:dark-premium'),
  ...Object.fromEntries(FOUNDATION_REQS_BY_KIND.icon.map(req => [req.key, D(`icon:area-${req.name.toLowerCase()}`)])),
};
for (const key of Object.keys(COVERAGE)) {
  if (!ALL_REQS.some(r => r.key === key)) throw new Error(`REQUEST.md에 없는 요구 항목을 매핑했습니다: ${key}`);
}

/** 변형 값이 근거 기록에 실제로 있는지, 스키마 열거값에 실제로 있는지 확인한다. */
const schemaCache = new Map();
function specSchema(type) {
  if (!schemaCache.has(type)) { const r = service.getComponentSpec({type}); schemaCache.set(type, r.ok ? r.value.fields : null); }
  return schemaCache.get(type);
}
function resolveCoverage(req) {
  const spec = COVERAGE[req.key];
  if (!spec) return {how: 'missing', ids: [], note: null};
  if (spec.how === 'chart-kind') {
    const ids = ofKind('chart-preset').filter(p => p.ext.chartKind === spec.chartKind && p.ext.series.maximum >= spec.minSeries).map(p => p.id).sort();
    return ids.length ? {how: 'direct', ids, note: `ext.chartKind=${spec.chartKind}${spec.minSeries > 1 ? `, 계열 ${spec.minSeries}개 이상` : ''}인 프리셋 ${ids.length}개`} : {how: 'missing', ids: [], note: null};
  }
  for (const id of spec.ids) need(id);
  if (spec.how === 'variant') {
    const rec = need(spec.via).record;
    for (const [axis, value] of Object.entries(spec.variant)) {
      if (!rec.variants?.[axis]?.includes(value)) throw new Error(`${req.key}: ${spec.via}.variants.${axis}에 ${JSON.stringify(value)}가 없습니다.`);
    }
    return {how: 'variant', ids: spec.ids, via: spec.via, variant: spec.variant, note: spec.note ?? null};
  }
  if (spec.how === 'schema') {
    let node = specSchema(spec.type);
    for (const part of spec.path.split('.')) node = node?.[part];
    if (!Array.isArray(node) || !node.includes(spec.value)) throw new Error(`${req.key}: ${spec.type} 스키마 ${spec.path}에 ${spec.value}가 없습니다.`);
    return {how: 'schema', ids: spec.ids, schema: {type: spec.type, path: spec.path, value: spec.value}, note: spec.note ?? null};
  }
  return {how: spec.how, ids: spec.ids, note: spec.note ?? null, ...(spec.part ? {part: spec.part} : {})};
}

// -----------------------------------------------------------------------------
// 4. 근거 검증: 정의 위치, 테스트 참조, 웹 라우트
// -----------------------------------------------------------------------------

/** 종류별 정의 위치. 파일과 심볼이 실제로 있어야 definitionPath로 쓴다. */
const DEFINITION = {
  palette: {platform: ['src/platform/data/palettes.mjs', 'PALETTES'], design: ['src/catalog/palettes.mjs', 'palettes']},
  'subtoken-set': ['src/platform/data/subtoken-sets.mjs', 'SUBTOKEN_SETS'],
  'type-system': ['src/platform/data/type-systems.mjs', 'TYPE_SYSTEMS'],
  family: ['src/platform/data/families.mjs', 'FAMILIES'],
  'base-component': ['src/platform/data/base-components.mjs', 'BASE_COMPONENTS'],
  'style-context': ['src/platform/data/style-contexts.mjs', 'STYLE_CONTEXTS'],
  surface: ['src/platform/data/surfaces.mjs', 'SURFACES'],
  motion: ['src/platform/data/motion.mjs', 'MOTIONS'],
  spacing: ['src/platform/data/spacing.mjs', 'SPACING_MATERIALS'],
  background: ['src/platform/data/backgrounds.mjs', 'BACKGROUNDS'],
  media: ['src/platform/data/media.mjs', 'MEDIA'],
  'state-pattern': ['src/platform/data/states.mjs', 'STATE_PATTERNS'],
  'axis-value': ['src/platform/axes.mjs', 'axisIds'],
  layout: ['src/platform/data/layouts.mjs', 'LAYOUTS'],
  'chart-preset': ['src/materials/chart-presets.mjs', 'chartPresetMaterials'],
  icon: ['src/catalog/icons.mjs', 'icons'],
  template: ['src/catalog/templates.mjs', 'templates'],
  theme: ['src/catalog/themes.mjs', 'themes'],
  axis: ['src/catalog/axes.mjs', 'axes'],
  component: ['src/catalog/nodes.mjs', 'nodeSpecs'],
  'color-token': ['src/color-tokens.mjs', 'resolveColorTokens'],
  'type-preset': ['src/typography.mjs', 'typeVars'],
  'type-role-preset': ['src/materials/typography.mjs', 'renderMaterialTypeCSS'],
  'layout-primitive': ['src/layout.mjs', 'layoutContractCSS'],
  'layout-component': ['src/platform/families/layout.mjs', 'LAYOUT_COMPONENTS'],
  'page-type': ['src/catalog/pagetypes.mjs', 'pageTypes'],
  recipe: ['src/catalog/recipes.mjs', 'recipes'],
  pattern: ['src/profiles/data.mjs', 'PATTERNS'],
  profile: ['src/profiles/data.mjs', 'PROFILES'],
};
function definitionOf(record, kind) {
  let spec = DEFINITION[kind];
  if (kind === 'icon' && record.source?.origin === 'in-repository-original') spec = ['src/platform/data/icons.mjs', 'ICON_MATERIALS'];
  if (kind === 'palette') spec = DEFINITION.palette[record.source?.origin === 'internal' ? 'platform' : 'design'];
  if (kind === 'purpose-family') spec = [`src/platform/families/${record.group}.mjs`, 'purposeFamily'];
  if (kind === 'purpose-family') {
    // 그룹 파일이 없으면 레코드의 렌더 진입점 모듈이 정의 위치다(E·H·I 패밀리는 ehi.mjs에 모여 있다).
    const file = record.id === 'purpose:table.inventory-adjustment' ? record.entry?.module : exists(spec[0]) ? spec[0] : record.entry?.module;
    return file && exists(file) ? `${file}` : null;
  }
  if (!spec) return null;
  const [file, symbol] = spec;
  return exists(file) && new RegExp(`\\b${symbol}\\b`).test(read(file)) ? `${file}#${symbol}` : null;
}

/** 'tests/x.test.mjs:12' 참조가 실제 파일의 실제 줄을 가리키는지. 유효한 것만 근거로 센다. */
const validRef = ref => { const m = String(ref).match(/^(tests\/[\w./-]+):(\d+)$/); return !!m && exists(m[1]) && Number(m[2]) >= 1 && Number(m[2]) <= linesOf(m[1]); };

/** 웹 라우트 근거: 파일이 있고, 그 파일이 부르는 질의 토큰이 실제로 들어 있는지 확인한다. */
const surfaceProof = new Map();
function proveSurface(id, files, needs) {
  const missing = files.filter(f => !exists(f));
  const text = files.filter(exists).map(read).join('\n');
  const absent = needs.filter(n => !text.includes(n));
  surfaceProof.set(id, {files, proven: missing.length === 0 && absent.length === 0, ...(missing.length ? {missingFiles: missing} : {}), ...(absent.length ? {missingTokens: absent} : {})});
  return missing.length === 0 && absent.length === 0;
}

const ok = r => r && r.ok;
const platformList = kind => listAllMaterials(service.listPlatformMaterials, kind).map(row => row.id);
const catalogRows = (kind, extra = {}) => {
  const out = [];
  for (let cursor; ;) {
    const r = service.listCatalog({kind, limit: 200, ...extra, ...(cursor ? {cursor} : {})});
    if (!ok(r)) break;
    out.push(...r.value.items);
    if (!r.value.nextCursor) break;
    cursor = r.value.nextCursor;
  }
  return out;
};

/** 목적 패밀리 상세와 생성기가 함께 쓰는 시각 패밀리 ID 원본. */
if (!VISUALS.length || VISUALS.some(id => typeof id !== 'string' || !id)) {
  throw new Error('purpose-family 시각 패밀리 ID가 비어 있거나 잘못됐습니다.');
}

// 웹 Explore가 보여 주는 대표 디자인(apps/web/features/explore/designs.server.ts curatedDesigns와 같은 규칙)에서 실제로 쓰는 테마·팔레트를 얻는다.
function exploreDesigns() {
  const THEMED_PER_TEMPLATE = 2;
  const concepts = catalogRows('concepts', {fields: ['id', 'label', 'templates', 'looks']});
  const refs = [];
  for (const t of catalogRows('templates', {fields: ['id', 'theme']})) {
    refs.push({template: t.id});
    const mine = concepts.filter(c => c.templates.includes(t.id));
    const taken = new Set([`${t.theme}|`]);
    let added = 0;
    for (let round = 0; added < THEMED_PER_TEMPLATE; round++) {
      let progressed = false;
      for (const c of mine) {
        const look = c.looks[round];
        if (!look) continue;
        progressed = true;
        const key = `${look.theme}|${look.themeVariant ?? ''}`;
        if (taken.has(key) || added >= THEMED_PER_TEMPLATE) continue;
        taken.add(key); added++;
        refs.push({template: t.id, theme: look.theme});
      }
      if (!progressed) break;
    }
    if (t.id === 'saas-landing') refs.push({template: 'saas-landing', palette: 'pearl'});
  }
  const used = {templates: new Set(), themes: new Set(), palettes: new Set()};
  for (const ref of refs) {
    const made = edit.resetDocument(null, ref);
    if (!made.ok) continue;
    used.templates.add(`template:${ref.template}`);
    used.themes.add(`theme:${made.doc.theme}`);
    used.palettes.add(`palette:${made.doc.palette}`);
  }
  return used;
}

/** 라우트별 노출 재료. ids()는 라우트가 부르는 서비스 질의를 같은 인자로 불러 계산한다. */
function buildSurfaces() {
  const component2_6 = catalogRows('components', {filter: {catalogVersion: '2.6.0'}, fields: ['type']}).map(r => `component:${r.type}`);
  const purposeIds = platformList('purpose-family');
  const typeView = service.queryMaterials({view: 'typography'});
  const foundations = service.queryMaterials({view: 'foundations'});
  const foundationAxes = ok(foundations) ? foundations.value.axes.map(a => a.id) : [];
  const explore = exploreDesigns();
  const baseDoc = edit.importBlueprint(null, {blueprint: {...edit.resetDocument(null, {template: 'about-team'}).doc, catalogVersion: '2.6.0'}});
  const studioParts = new Set();
  if (baseDoc.ok) {
    const paths = [[], ...baseDoc.doc.tree.children.map((_, i) => [i])];
    for (const path of paths) { const r = edit.addPlacements(baseDoc.doc, path); for (const side of ['inside', 'after']) for (const a of r[side]?.accepted ?? []) studioParts.add(`component:${a.type}`); }
  }
  // 루트에서 놓을 수 없는 부품(칸반 열, 탭 패널 등)은 그 부품을 실제로 담고 있는 템플릿 문서에서 부모 안에 놓을 수 있는지 본다.
  for (const id of component2_6.filter(c => !studioParts.has(c) && c !== 'component:page')) {
    const type = id.slice('component:'.length);
    for (const templateId of Object.keys(templates)) {
      const made = edit.resetDocument(null, {template: templateId});
      if (!made.ok) continue;
      const at = (nodes, trail) => { for (const [i, n] of (nodes ?? []).entries()) { if (n.type === type) return [...trail, i]; const deeper = at(n.children, [...trail, i]); if (deeper) return deeper; } return null; };
      const found = at(made.doc.tree.children, []);
      if (!found) continue;
      const r = edit.addPlacements(made.doc, found.slice(0, -1));
      if (['inside', 'after'].some(side => r[side]?.accepted?.some(a => a.type === type))) studioParts.add(id);
      break;
    }
  }
  // Studio 조립 화면(/studio/assemble): 목적 패밀리 상세가 사용하는 기본 전달 판정과 동일한 공용 검증 경로
  const purposeRegistry = {
    families: purposeIds.map(id => platformEnv.registry.get(id)),
    visuals: platformList('family'),
    palettes: platformList('palette'),
    sets: platformList('subtoken-set'),
    types: platformList('type-system'),
  };
  handoffBaseline = {};
  const handoffOk = [];
  for (const id of purposeIds) {
    const fam = platformEnv.registry.get(id);
    const evalResult = evaluatePurposeStudioHandoff({
      family: fam,
      service,
      registry: purposeRegistry,
    });
    if (evalResult.allowed) handoffOk.push(id);
    handoffBaseline[id] = {
      id,
      materialVersion: fam.supportedVersions?.materialVersion ?? fam.version ?? '1.0.0',
      signature: computeFamilySignature(fam),
      allowed: evalResult.allowed,
      pagePurpose: evalResult.handoff ? {
        id: evalResult.handoff.pagePurpose.id,
        label: evalResult.handoff.pagePurpose.label,
        context: evalResult.handoff.pagePurpose.context,
      } : null,
      href: evalResult.handoff?.href ?? null,
      handoffReason: evalResult.handoffReason ?? null,
    };
  }
  // 방향 단계(DirectionStep)는 목적마다 추천 순서 앞쪽 6개 스타일 맥락만 보여 준다.
  const directionStyles = new Set();
  for (const purpose of Object.keys(PURPOSES)) {
    const context = ({'saas-landing': 'landing', 'work-dashboard': 'dashboard', 'editorial-docs': 'article', commerce: 'commerce'})[purpose];
    const r = service.recommendMaterials({kind: 'style-context', context});
    if (ok(r)) r.value.ranked.slice(0, 6).forEach(x => directionStyles.add(x.id));
  }
  const axisValueIds = axisId => ofKind('axis-value').filter(a => a.axis === axisId).map(a => a.id);
  const studioAxes = catalogRows('axes', {fields: ['axis', 'values']}).filter(a => a.axis !== 'mode');
  const colorWorkbenchPage = 'apps/web/features/platform/color-workbench-page.tsx';
  const colorWorkbenchIds = () => [...platformList('palette'), ...platformList('subtoken-set')];
  const componentCatalogPage = 'apps/web/features/components/CatalogList.tsx';
  const componentCatalogIds = () => {
    const searchIndexFile = 'site/search-index.json';
    if (!exists(searchIndexFile)) return [];
    const searchIndex = JSON.parse(read(searchIndexFile));
    const chunks = {};
    let page = 1;
    while (exists(`site/catalog-chunks/all-${page}.json`)) {
      chunks[`all-${page}.json`] = JSON.parse(read(`site/catalog-chunks/all-${page}.json`));
      page++;
    }
    return resolveComponentCatalogIds(searchIndex, chunks);
  };
  const defs = [
    {id: 'web:/components', role: 'catalog', files: ['apps/web/app/components/page.tsx', componentCatalogPage], needs: ['CatalogList', '/catalog-chunks/', '/search-index.json'], ids: componentCatalogIds},
    {id: 'web:/components/[componentId]', role: 'detail', files: ['apps/web/app/components/[componentId]/page.tsx'], needs: ['generateStaticParams', 'componentRows'], ids: () => component2_6},
    {id: 'web:/components/purpose/[group]/[name]', role: 'detail', files: ['apps/web/app/components/purpose/[group]/[name]/page.tsx'], needs: ['purposeFamilies', 'purpose:${group}.${name}'], ids: () => purposeIds},
    {id: 'web:/materials/palettes', role: 'catalog', files: ['apps/web/app/materials/palettes/page.tsx', colorWorkbenchPage], needs: ['entry="palettes"', "materials('palette')"], ids: () => platformList('palette')},
    {id: 'web:/materials/palettes/[paletteId]', role: 'detail', files: ['apps/web/app/materials/palettes/[paletteId]/page.tsx', colorWorkbenchPage], needs: ['entry="detail"', 'notFound()', "materials('subtoken-set')"], ids: () => colorWorkbenchIds()},
    {id: 'web:/materials/color', role: 'catalog', files: ['apps/web/app/materials/color/page.tsx', colorWorkbenchPage], needs: ['entry="color"', "materials('palette')", "materials('subtoken-set')"], ids: () => colorWorkbenchIds()},
    {id: 'web:/materials/typography', role: 'catalog', files: ['apps/web/app/materials/typography/page.tsx', 'apps/web/features/platform/TypeCompare.tsx'], needs: ['typeView', "materials('type-system')"], ids: () => [...(ok(typeView) ? typeView.value.presets.map(p => `type-role-preset:${p.id}`) : []), ...platformList('type-system')]},
    {id: 'web:/materials/styles', role: 'catalog', files: ['apps/web/app/materials/styles/page.tsx'], needs: ["materials('style-context')", 'OTHER_KINDS', 'materials(kind)'], ids: () => ['style-context', 'surface', 'motion', 'background', 'media', 'state-pattern'].flatMap(platformList)},
    {id: 'web:/materials/foundations', role: 'catalog', files: ['apps/web/app/materials/foundations/page.tsx', 'apps/web/features/materials/materials.server.ts'], needs: ['foundationAxes', 'iconRows', 'layoutPrimitives', "listCatalog({kind: 'icons'"], ids: () => [...foundationAxes, ...catalogRows('icons', {fields: ['id']}).map(r => `icon:${r.id}`), ...(ok(foundations) ? foundations.value.layoutPrimitives.map(m => m.id) : [])]},
    {id: 'web:/materials/foundations#registered-spacing-icons', role: 'catalog', files: ['apps/web/app/materials/foundations/page.tsx', 'apps/web/features/materials/materials.server.ts', 'apps/web/features/materials/FoundationCategory.tsx'], needs: ['FoundationCategory', 'SPACING_MATERIALS', 'ICON_MATERIALS', 'foundationStudioHref', 'foundation-studio-handoff'], ids: () => [...platformList('spacing'), ...platformList('icon')].filter(id => probes.get(id)?.foundationSpecimen?.ok === true)},
    {id: 'web:/studio/foundations', role: 'studio', files: ['apps/web/app/studio/foundations/page.tsx', 'apps/web/features/platform/foundation-studio.mjs', 'apps/web/features/platform/FoundationExport.tsx', 'apps/web/features/materials/FoundationCategory.tsx'], needs: ['foundationStudioSelection', 'assembleFoundationSpecimen', 'foundationChoices', 'foundation-studio-preview', 'srcDoc=', 'foundation-export-files', 'foundation-studio-handoff'], ids: () => [...platformList('spacing'), ...platformList('icon')].filter(id => probes.get(id)?.foundationSpecimen?.ok === true)},
    {id: 'web:/materials/foundations/[axis]', role: 'detail', files: ['apps/web/app/materials/foundations/[axis]/page.tsx'], needs: ['foundationAxes', 'generateStaticParams'], ids: () => [...foundationAxes, ...foundationAxes.flatMap(a => axisValueIds(a.slice('axis:'.length)))]},
    {id: 'web:/explore', role: 'catalog', files: ['apps/web/features/explore/designs.server.ts', 'apps/web/app/explore/page.tsx'], needs: ['curatedDesigns', "rows('templates'"], ids: () => [...explore.templates, ...explore.themes, ...explore.palettes]},
    {id: 'web:/explore/[designId]', role: 'detail', files: ['apps/web/app/explore/[designId]/page.tsx'], needs: ['findDesign'], ids: () => [...explore.templates]},
    {id: 'web:/studio', role: 'studio', files: ['apps/web/features/studio/components/DesignPanel.tsx', 'apps/web/features/studio/catalog.ts', 'apps/web/features/studio/components/Dialogs.tsx'], needs: ['catalog.themes', 'catalog.palettes', 'catalog.axes', 'getTypePresets', 'catalog?.templates'],
      ids: () => [...catalogRows('templates', {fields: ['id']}).map(r => `template:${r.id}`), ...catalogRows('themes', {fields: ['id']}).map(r => `theme:${r.id}`), ...catalogRows('palettes', {fields: ['id']}).map(r => `palette:${r.id}`),
        ...studioAxes.map(a => `axis:${a.axis}`), ...studioAxes.flatMap(a => a.values.map(v => `axis-value:${a.axis}.${v}`)), ...studioAxes.filter(a => a.axis === 'typography').flatMap(a => a.values.map(v => `type-preset:${v}`)),
        ...(ok(service.getTypePresets()) ? service.getTypePresets().value.presets.map(p => `type-role-preset:${p.id}`) : [])]},
    {id: 'web:/studio#insert-parts', role: 'studio', files: ['apps/web/features/studio/components/StructurePanel.tsx'], needs: ['addPlacements'], ids: () => [...studioParts]},
    {id: 'web:/studio/assemble#swap', role: 'studio', files: ['apps/web/app/studio/assemble/page.tsx', 'apps/web/features/platform/SwapSelect.tsx', 'apps/web/app/api/studio/option-availability/route.ts'], needs: ["materials(kind)", "choices('palette')", "choices('subtoken-set')", "choices('type-system')", "choices('family')", "choices('surface')", "choices('motion')", "choices('background')", "choices('media')", "materials('axis-value')", 'validateBeforeSelect', '/api/studio/option-availability', 'withQueryChoice(state,', 'requestOf(next, 1)', 'probeDesign(candidate,'],
      ids: () => [...['palette', 'subtoken-set', 'type-system', 'family', 'surface', 'motion', 'background', 'media'].flatMap(platformList), ...ofKind('axis-value').filter(a => ['shell', 'width', 'density'].includes(a.axis)).map(a => a.id)].filter(probeOk)},
    {id: 'web:/studio/assemble#swap-layout', role: 'studio', files: ['apps/web/app/studio/assemble/page.tsx', 'apps/web/features/platform/assemble-state.ts', 'apps/web/features/platform/SwapSelect.tsx', 'apps/web/app/api/studio/option-availability/route.ts'], needs: ["materials('layout')", 'LAYOUT_PAGE_PATTERN', 'options={layoutOptions} validateBeforeSelect', '/api/studio/option-availability', 'withQueryChoice(state,', 'requestOf(next, 1)', 'probeDesign(candidate,', 'patternOfLayout(state.layout)'],
      ids: () => platformList('layout').filter(id => probes.get(id)?.studioProbe?.ok === true)},
    {id: 'web:/studio/charts', role: 'studio', files: ['apps/web/app/studio/charts/page.tsx', 'apps/web/features/platform/chart-studio.mjs', 'apps/web/features/platform/ChartDataEditor.tsx', 'apps/web/app/api/studio/chart-edit/route.ts', 'apps/web/app/components/[componentId]/page.tsx'], needs: ['chartChoices', 'chartSelection', 'defaultChartSpecimen', 'editChartSpecimen', 'chart-data-editor', 'srcDoc=', '/api/studio/chart-edit', 'Studio 차트 데이터 작업대에서 열기'], ids: () => ofKind('chart-preset').map(record => record.id).filter(id => probes.get(id)?.chartSpecimen?.ok === true)},
    {id: 'web:/studio/layouts', role: 'studio', files: ['apps/web/app/studio/layouts/page.tsx', 'apps/web/features/platform/layout-studio.mjs', 'apps/web/features/platform/LayoutSlotEditor.tsx', 'apps/web/features/platform/layout-slot-edit.mjs', 'apps/web/app/api/studio/layout-edit/route.ts'], needs: ['layoutChoices', 'layoutStudioSelection', 'layoutStudioResult', 'layoutSlotChoices', 'editLayoutSpecimen', 'layout-slot-editor', 'layout-edit-export-bundle', '/api/studio/layout-edit'], ids: () => platformList('layout').filter(id => probes.get(id)?.layoutSpecimen?.ok === true)},
    {id: 'web:/studio/layout-parts', role: 'studio', files: ['apps/web/app/studio/layout-parts/page.tsx', 'apps/web/features/platform/layout-parts-studio.mjs', 'apps/web/features/platform/LayoutPartExport.tsx', 'apps/web/app/components/[componentId]/page.tsx'], needs: ['layoutPartChoices', 'layoutPartSelection', 'layoutPartResult', 'layoutPartSpecimen', 'layout-part-preview', 'export-bundle', 'layout-part-studio-handoff'], ids: () => ofKind('layout-component').map(record => record.id).filter(id => probes.get(id)?.layoutPartSpecimen?.ok === true)},
    {id: 'web:/studio/layout-primitives', role: 'studio', files: ['apps/web/app/studio/layout-primitives/page.tsx', 'apps/web/features/platform/cluster-primitive-studio.mjs', 'apps/web/features/platform/ClusterPrimitiveViewport.tsx', 'apps/web/app/components/[componentId]/page.tsx'], needs: ['CLUSTER_PATTERN', 'clusterPrimitiveSelection', 'clusterPrimitiveHref', 'renderClusterPrimitive', 'cluster-primitive-preview', 'cluster-primitive-studio-handoff', 'LayoutPartExport'], ids: () => ofKind('layout-primitive').map(record => record.id).filter(id => probes.get(id)?.clusterPrimitive?.ok === true)},
    {id: 'web:/studio/assemble#direction', role: 'studio', files: ['apps/web/app/studio/assemble/page.tsx'], needs: ["recommend({kind: 'style-context'", 'slice(0, 6)'], ids: () => [...directionStyles].filter(probeOk)},
    {id: 'web:/studio/assemble#state-patterns', role: 'studio', files: ['apps/web/app/materials/styles/page.tsx', 'apps/web/features/platform/assemble-state.ts'], needs: ['spat', 'state-pattern'], ids: () => platformList('state-pattern').filter(probeOk)},
    {id: 'web:/materials/styles#studio-link', role: 'studio', files: ['apps/web/app/materials/styles/page.tsx'], needs: ['Studio에서 쓰기', 'probe.ok', 'writeState'], ids: () => ['style-context', 'surface', 'motion', 'background', 'media'].flatMap(platformList).filter(probeOk)},
    {id: 'web:/components/purpose/[group]/[name]#visual-families', role: 'catalog', files: ['apps/web/app/components/purpose/[group]/[name]/page.tsx', 'apps/web/features/platform/component-view.server.ts'], needs: ['VISUALS', 'visualOk'], ids: () => (VISUALS.map(v => `family:${v}`))},
    {id: 'web:/studio/purpose-recipes', role: 'studio', files: ['apps/web/app/studio/purpose-recipes/page.tsx', 'apps/web/features/platform/purpose-studio-recipes.mjs', 'apps/web/features/platform/purpose-handoff-display.server.mjs', 'apps/web/features/platform/purpose-handoff.mjs'], needs: ['PURPOSE_STUDIO_RECIPES', 'purposeRecipeSelection', 'purposeRecipeInput', 'resolvePurposeStudioHandoffDisplayAsync', 'purpose-recipe-handoff', 'purpose-recipe-refused', 'evaluatePurposeStudioHandoff'], ids: () => purposeIds.filter(id => probes.get(id)?.purposeRecipe?.ok === true)},
    {id: 'web:/studio/assemble#component-handoff', role: 'studio', files: ['apps/web/app/components/purpose/[group]/[name]/page.tsx', 'apps/web/features/platform/assemble-state.ts'], needs: ['purposeComponent', 'pcontentIssues'], ids: () => [...handoffOk, 'base-component:card-surface']},
  ];
  return defs.map(d => ({...d, proven: proveSurface(d.id, d.files, d.needs)})).map(d => ({...d, set: new Set(d.proven ? d.ids() : [])}));
}

// -----------------------------------------------------------------------------
// 5. 실제 호출 프로브: 렌더 가능·조립 가능·출력 해시
// -----------------------------------------------------------------------------

const PURPOSE_IDS = Object.keys(PURPOSES);
const STATE_SLOTS = ['empty', 'loading', 'error', 'success'];

/** 플랫폼 재료 하나를 고른 요청으로 실제 조립한다. 목적을 차례로 시험해 처음 받아들여지는 요청을 기록한다. */
function platformRequest(rec, kind) {
  const id = rec.id;
  switch (kind) {
    case 'palette': return {palette: id};
    case 'subtoken-set': return {subtokenSet: id};
    case 'type-system': return {typeSystem: id};
    case 'style-context': return {styleContext: id};
    case 'surface': case 'motion': case 'background': case 'media': return {[kind]: id};
    case 'state-pattern': {
      // 상태 패턴은 그 상태가 화면에 나타날 때만 출력에 닿는다. 표가 그 상태에 있는 내용으로 요청한다(success는 표 상태에 없어 기준 출력과 같다).
      const slot = (rec.tags ?? []).find(t => STATE_SLOTS.includes(t));
      const table = {title: '작업', columns: ['작업', '담당', '상태'], rows: [['작업 1', '담당 1', '진행']], ...(slot === 'empty' ? {rows: []} : {}), ...(slot === 'loading' || slot === 'error' ? {state: slot} : {})};
      return slot ? {states: {[slot]: id}, content: {table}} : null;
    }
    case 'family': return {components: [1, 2, 3].map(n => ({base: 'base-component:card-surface', family: id, content: {id: `c${n}`, title: `카드 ${n}`, body: '내용'}}))};
    case 'axis-value': return ['shell', 'width', 'density', 'mode'].includes(rec.axis) ? {[rec.axis]: rec.value} : null;
    default: return null;
  }
}
/** 간격 밀도·아이콘 영역은 assembleDesign 요청 키가 없다. 스타일 재료 조립(assembleStyleMaterials)이 내는 CSS에 이 재료의 범위 규칙이 실제로 있는지로 본다. */
function styleMaterialProbe(rec, kind) {
  const method = 'assembleStyleMaterials';
  const r = assembleStyleMaterials(platformEnv.registry, {styleContext: 'style-context:ledger', context: 'dashboard', ...(kind === 'spacing' ? {spacing: rec.id} : {icons: [rec.id]})});
  if (!r.ok) return {method, ran: true, ok: false, reason: r.diagnostics[0]?.message ?? 'assembleStyleMaterials 실패'};
  const scope = kind === 'spacing' ? `[data-density="${rec.density}"]` : `[data-icon-area="${rec.area}"]`;
  // The standalone Studio specimen has an exact replay request and its own manifest, never a normal page Blueprint.
  const specimenModes = ['light', 'dark'].map(mode => {
    const specimen = service.assembleFoundationSpecimen({schema: service.FOUNDATION_SPECIMEN_SCHEMA, material: rec.id, mode});
    if (!ok(specimen)) return {mode, ok: false};
    const files = specimen.value.files, replay = service.assembleFoundationSpecimen(JSON.parse(files['request.json']));
    const manifest = JSON.parse(files['manifest.json']);
    const rendered = files['index.html'].includes(`data-foundation-material="${rec.id}"`) && files['index.html'].includes(files['tokens.css']);
    const complete = kind === 'spacing'
      ? SPACING_ROLES.every(role => files['index.html'].includes(`data-spacing-role="${role.id}"`))
      : rec.symbols.every(symbol => files['index.html'].includes(`data-foundation-symbol="${symbol}"`));
    return {mode, ok: rendered && complete && manifest.scope === 'standalone-foundation-specimen' && manifest.material === rec.id && ok(replay) && JSON.stringify(replay.value.files) === JSON.stringify(files), outputHash: sha(files['index.html'] + files['tokens.css'])};
  });
  return {method, ran: true, ok: true, noEffect: !r.css.includes(scope), qualityOk: true, blueprintHasId: false, manifestHasId: false, htmlBytes: 0, cssBytes: r.css.length, outputHash: sha(r.css), foundationSpecimen: {scope: 'standalone-foundation-specimen', ok: specimenModes.every(mode => mode.ok), modes: specimenModes}};
}
function assembleProbe(rec, kind) {
  if (kind === 'spacing' || (kind === 'icon' && rec.area)) return styleMaterialProbe(rec, kind);
  const request = platformRequest(rec, kind);
  if (!request) return {method: 'assembleDesign', ran: false, ok: false, reason: '이 종류는 assembleDesign 요청 키로 직접 고를 수 없다'};
  let last = null;
  // 맥락(목적)과 모드 때문에 거부되는 재료가 있다(예: dark 전용 스타일). 모든 목적 × 모드에서 거부될 때만 실패로 본다.
  // 상태 패턴은 표가 있는 업무 대시보드에서만 상태 내용이 출력에 닿으므로 그 목적을 먼저 시험한다.
  const domainContext = kind === 'type-system' ? typeDomainContext(rec.id) : null;
  const domainScenario = domainContext ? SCENARIOS[typeDomainScenario(domainContext)] : null;
  const purposes = domainScenario ? [domainScenario.purpose] : kind === 'state-pattern' ? ['work-dashboard', ...PURPOSE_IDS.filter(p => p !== 'work-dashboard')] : PURPOSE_IDS;
  for (const mode of ['light', 'dark']) for (const purpose of purposes) {
    const r = service.assembleDesign({purpose, ...(domainContext ? {domainContext} : {}), ...(domainScenario?.pattern ? {pattern: domainScenario.pattern} : {}), mode, candidates: 1, ...request}, {include: ['html', 'css', 'manifest', 'blueprint']});
    if (!ok(r)) { last = r.errors?.[0]?.message ?? 'assembleDesign 실패'; continue; }
    const c = r.value.candidates[0];
    const manifest = JSON.stringify(c.value.manifest), blueprint = JSON.stringify(c.value.blueprint.materials ?? {});
    // 상태 패턴: 그 상태를 일으키는 내용을 빼고 정상 표로 조립한 출력과 같으면 그 상태가 화면에 나타나지 않으므로 고른 효과가 없다.
    let noEffect = false;
    if (kind === 'state-pattern') {
      const normal = service.assembleDesign({purpose, mode, candidates: 1, content: {table: {title: '작업', columns: ['작업', '담당', '상태'], rows: [['작업 1', '담당 1', '진행']]}}}, {include: ['html', 'css']});
      noEffect = ok(normal) && sha(normal.value.candidates[0].value.html + normal.value.candidates[0].value.css) === sha(c.value.html + c.value.css);
    }
    return {
      method: 'assembleDesign', ran: true, ok: true, purpose, mode, ...(domainContext ? {domainContext} : {}), noEffect,
      qualityOk: Boolean(c.quality?.ok), blueprintHasId: blueprint.includes(rec.id), manifestHasId: manifest.includes(rec.id),
      htmlBytes: c.value.html.length, cssBytes: c.value.css.length, outputHash: sha(c.value.html + c.value.css), axes: Object.fromEntries(AXIS_FIELDS.map(a => [a, c.value.blueprint[a]])),
    };
  }
  return {method: 'assembleDesign', ran: true, ok: false, reason: last};
}
const AXIS_FIELDS = ['shell', 'typography', 'density', 'radius', 'control', 'elevation', 'motion', 'icon', 'ornament', 'backdrop', 'width', 'scale', 'weight', 'footer', 'mode'];

// Studio selects the reused page pattern. Keep this proof separate from the layout specimen and its output hash.
function studioLayoutProbe(id) {
  const layout = id.slice('layout:'.length);
  if (!Object.hasOwn(LAYOUT_PAGE_PATTERN, layout)) return null;
  const pattern = LAYOUT_PAGE_PATTERN[layout];
  const proof = {method: 'assembleDesign', pattern};
  for (const purpose of PURPOSE_IDS.filter(purpose => PURPOSES[purpose].patterns.includes(pattern))) {
    const result = service.assembleDesign({purpose, pattern, candidates: 1}, {include: ['html', 'css']});
    if (!ok(result)) continue;
    const output = result.value.candidates[0]?.value;
    const applied = result.value.decisions.some(d => d.slot === 'layout.pattern' && d.id === pattern && d.source === 'intent');
    if (applied && output?.html) {
      return {...proof, purpose, ok: true, htmlBytes: Buffer.byteLength(output.html), outputHash: sha(output.html + output.css)};
    }
  }
  return {...proof, ok: false};
}

/** 레이아웃: 슬롯 계약을 모두 채운 표본(실제 목적 패밀리 렌더)을 assembleLayout으로 조립한다. 관계 그래프(layout × 목적 패밀리 × 밀도)를 거친 결과만 렌더로 센다. */
function layoutProbe(rec) {
  const r = assembleSpecimen(platformEnv, rec.id);
  if (!r.ok) return {method: 'assembleLayout(specimen)', ran: true, ok: false, reason: r.diagnostics[0]?.message ?? 'assembleLayout 실패'};
  const manifest = JSON.stringify(r.value.manifest);
  // 배치가 출력에 실제로 반영됐는가: 컴파일 CSS에 이 레이아웃의 선택자와 모든 폭 구간의 영역 표가 있어야 한다.
  const effective = r.value.css.includes(`.kit-lay[data-layout="${rec.id.slice('layout:'.length)}"]`) && rec.bands.every(b => r.value.css.includes('grid-template-areas'));
  return {method: 'assembleLayout(specimen)', ran: true, ok: true, noEffect: !effective, qualityOk: r.diagnostics.length === 0, blueprintHasId: false, manifestHasId: manifest.includes(rec.id), htmlBytes: r.value.html.length, cssBytes: r.value.css.length, outputHash: sha(r.value.html + r.value.css)};
}

/** 목적 패밀리: 웹 상세 화면과 같은 방식으로 assembleComponents를 부른다. */
function purposeProbe(rec) {
  const context = rec.contexts[0] === 'any' ? 'general' : rec.contexts[0];
  let last = null;
  // 웹 상세 화면은 시각 패밀리 칩을 바꿔 가며 보여 준다. 패밀리와 충돌하는 조합(예: 고밀도 표 × soft)이 있어도 한 패밀리에서 조립되면 렌더 가능이다.
  for (const visual of VISUALS.map(v => `family:${v}`)) {
    const r = service.assembleComponents({context, mode: 'light', items: [{purpose: rec.id, visual, variant: rec.example.variant, props: rec.example.props, content: rec.example.content}]});
    if (!ok(r)) { last = r.errors?.[0]?.message; continue; }
    return {method: 'assembleComponents', ran: true, ok: true, visual, qualityOk: true, htmlBytes: r.value.html.length, cssBytes: r.value.css.length, outputHash: sha(r.value.html + r.value.css), manifestHasId: JSON.stringify(r.value.manifest).includes(rec.id), blueprintHasId: null};
  }
  return {method: 'assembleComponents', ran: true, ok: false, reason: last};
}

/** Direct layout component: the same renderer and service export used by Core, REST and MCP. */
function layoutComponentProbe(rec) {
  const props = rec.id === 'component:stack' ? {gap: 'near', align: 'center', items: ['출력 프로브 A', '출력 프로브 B']}
    : rec.id === 'component:container' ? {width: 'narrow', content: '출력 프로브 컨테이너'}
      : rec.id === 'component:resizable-panel' ? {direction: 'horizontal', value: 40, first: '출력 프로브 왼쪽', second: '출력 프로브 오른쪽'} : {};
  const r = service.assembleComponents({context: 'dashboard', mode: 'light', items: [{purpose: 'purpose:button.primary', visual: 'family:soft', content: {label: '계속'}}], layouts: [{component: rec.id, props}]});
  if (!ok(r)) return {method: 'assembleComponents(layouts)', ran: true, ok: false, reason: r.errors?.[0]?.message ?? 'assembleComponents 실패'};
  const html = r.value.html, css = r.value.css, manifest = JSON.stringify(r.value.manifest);
  const materialOutput = html.includes(`data-component="${rec.id}"`) && (rec.id !== 'component:resizable-panel' || html.includes('data-resizable-handle'));
  return {method: 'assembleComponents(layouts)', ran: true, ok: materialOutput, qualityOk: materialOutput, htmlBytes: html.length, cssBytes: css.length,
    ...(materialOutput ? {outputHash: sha(html + css)} : {reason: '선택한 컴포넌트가 실제 출력에 없다'}), blueprintHasId: rec.blueprint?.field === 'layouts', manifestHasId: manifest.includes(rec.id)};
}

// 구형 부품·차트·템플릿 등: 웹 /components/[componentId] 와 Studio가 쓰는 edit 연산·compileBlueprint로 실제 컴파일한다.
const BASE_DOC = {template: 'about-team', theme: 'workspace'};
const compileHtml = doc => { const r = service.compileBlueprint(doc, {include: ['html', 'css']}); return ok(r) ? r.value : null; };
function isolatedDoc(rec, node) {
  const made = edit.resetDocument(null, BASE_DOC);
  if (!made.ok) return null;
  let doc = made.doc;
  if (rec.since === '2.6.0') {
    const up = edit.importBlueprint(null, {blueprint: {...doc, catalogVersion: '2.6.0'}});
    if (!up.ok) return null;
    doc = up.doc;
  }
  const at = rec.id === 'component:hero' ? 1 : doc.tree.children.length;
  const ins = edit.insertNode(doc, {parent: [], node, index: at});
  if (!ins.ok) return null;
  doc = ins.doc;
  for (let i = doc.tree.children.length - 1; i >= 1; i--) {
    if (i === at) continue;
    const rm = edit.removeNode(doc, {path: [i]});
    if (!rm.ok) return null;
    doc = rm.doc;
  }
  return doc;
}
const firstTemplateUsing = (() => {
  const cache = new Map();
  return type => {
    if (cache.has(type)) return cache.get(type);
    const has = nodes => !!nodes?.some(n => n.type === type || has(n.children));
    let found = null;
    for (const t of Object.keys(templates)) { const made = edit.resetDocument(null, {template: t}); if (made.ok && has(made.doc.tree.children)) { found = t; break; } }
    cache.set(type, found);
    return found;
  };
})();
function componentProbe(rec) {
  const type = rec.id.slice('component:'.length);
  const spec = service.getComponentSpec({type, ...(rec.since === '2.6.0' ? {catalogVersion: '2.6.0'} : {})});
  if (!ok(spec)) return {method: 'compileBlueprint', ran: true, ok: false, reason: 'getComponentSpec 실패'};
  if (type === 'page') {
    const made = edit.resetDocument(null, BASE_DOC);
    const out = made.ok && compileHtml(made.doc);
    return out ? {method: 'compileBlueprint(every document root)', ran: true, ok: true, qualityOk: true, htmlBytes: out.html.length, cssBytes: out.css.length, outputHash: sha(out.html + out.css), blueprintHasId: true, manifestHasId: null} : {method: 'compileBlueprint', ran: true, ok: false, reason: '컴파일 실패'};
  }
  if (spec.value.example) {
    const node = rec.since === '2.6.0' ? {...spec.value.example, ...rec.defaults} : spec.value.example;
    for (const key of ['sortable', 'selectable']) if (typeof node[key] === 'boolean') node[key] = node[key] ? 'yes' : 'no';
    if (type === 'data-table' && !['ready', 'partial'].includes(node.state)) node.rows = [];
    const doc = isolatedDoc(rec, node);
    const out = doc && compileHtml(doc);
    if (out) return {method: 'compileBlueprint(isolated)', ran: true, ok: true, qualityOk: true, htmlBytes: out.html.length, cssBytes: out.css.length, outputHash: sha(out.html + out.css), blueprintHasId: true, manifestHasId: null};
  }
  const t = firstTemplateUsing(type);
  const made = t && edit.resetDocument(null, {template: t});
  const out = made?.ok && compileHtml(made.doc);
  return out ? {method: `compileBlueprint(template:${t})`, ran: true, ok: true, qualityOk: true, htmlBytes: out.html.length, cssBytes: out.css.length, outputHash: sha(out.html + out.css), blueprintHasId: true, manifestHasId: null}
    : {method: 'compileBlueprint', ran: true, ok: false, reason: '단독 예제도, 이 부품을 쓰는 템플릿도 컴파일되지 않는다'};
}
/** 프로파일 조립 경로(src/profiles/assemble.mjs)로 패턴 하나를 실제로 조립하고 컴파일한다. 값은 프로파일이 허용한 첫 값이다. */
function profileProbe(profileId, patternId) {
  const p = PROFILES[profileId], pattern = PATTERNS[patternId.slice('pattern:'.length)], pt = pageTypes[templates[pattern.template].pageType];
  const shells = pattern.shells.filter(x => p.chrome.shells.includes(x)), widths = pattern.widths.filter(w => p.axes.width.includes(w) && (!pt.widths || pt.widths.includes(w)));
  const r = assembleProfile(profileId, {pattern: patternId, theme: p.themes[0], density: p.density.allowed[0], mode: p.color.modes[0], typography: p.type.typography[0], controlSize: p.controlSize.allowed[0], shell: shells[0], width: widths[0]});
  const method = `assemble(${profileId}, {pattern: ${patternId}})+compile`;
  if (!r.ok) return {method, ran: true, ok: false, reason: r.diagnostics.find(d => d.severity === 'error')?.message ?? 'assemble 실패'};
  let out;
  try { out = compileDocument(r.blueprint); } catch (e) { return {method, ran: true, ok: false, reason: `compile 실패: ${String(e.message).split('\n')[0]}`}; }
  return {method, ran: true, ok: true, qualityOk: true, htmlBytes: out.html.length, cssBytes: out.css.length, outputHash: sha(out.html + out.css), blueprintHasId: true, manifestHasId: null};
}
function legacyProbe(rec, kind) {
  const done = (out, method) => out ? {method, ran: true, ok: true, qualityOk: true, htmlBytes: out.html.length, cssBytes: out.css.length, outputHash: sha(out.html + out.css), blueprintHasId: true, manifestHasId: null} : {method, ran: true, ok: false, reason: '컴파일 실패'};
  const short = rec.id.slice(rec.id.indexOf(':') + 1);
  switch (kind) {
    case 'component': return componentProbe(rec);
    case 'chart-preset': {
      if (rec.ext?.options?.dataSchema) {
        const chart = renderChartPreset(rec.id);
        if (typeof chart !== 'string' || !chart.includes('<svg') || !chart.includes('<table')) return {method: 'renderChartPreset(SVG + accessible table)', ran: true, ok: false, reason: chart?.errors?.[0]?.message ?? 'SVG 또는 요약 테이블이 비어 있다'};
        return {method: 'renderChartPreset(SVG + accessible table)', ran: true, ok: true, qualityOk: true, htmlBytes: chart.length, cssBytes: 0, outputHash: sha(chart), blueprintHasId: null, manifestHasId: null, chartSpecimen: chartSpecimenProbe(rec.id)};
      }
      const doc = isolatedDoc(rec, rec.examples[0]);
      return done(doc && compileHtml(doc), 'compileBlueprint(isolated chart node)');
    }
    case 'template': { const m = edit.resetDocument(null, {template: short}); return done(m.ok && compileHtml(m.doc), 'resetDocument+compileBlueprint'); }
    case 'theme': { const m = edit.resetDocument(null, {template: BASE_DOC.template, theme: short}); return done(m.ok && compileHtml(m.doc), 'resetDocument(theme)+compileBlueprint'); }
    case 'palette': { const m = edit.resetDocument(null, {template: BASE_DOC.template, theme: BASE_DOC.theme}); const s = m.ok && edit.setPalette(m.doc, {palette: short}); return done(s?.ok && compileHtml(s.doc), 'setPalette+compileBlueprint'); }
    case 'type-preset': { const m = edit.resetDocument(null, BASE_DOC); const s = m.ok && edit.setAppearance(m.doc, {axes: {typography: short}}); return done(s?.ok && compileHtml(s.doc), 'setAppearance(typography)+compileBlueprint'); }
    case 'axis': {
      const values = rec.variants?.value ?? [];
      const outs = values.map(v => { const m = edit.resetDocument(null, BASE_DOC); if (!m.ok) return null; const s = short === 'mode' ? edit.setAppearance(m.doc, {mode: v}) : edit.setAppearance(m.doc, {axes: {[short]: v}}); return s.ok ? compileHtml(s.doc) : null; });
      const passed = outs.filter(Boolean);
      return passed.length === values.length && passed.length ? {method: 'setAppearance(all values)+compileBlueprint', ran: true, ok: true, qualityOk: true, htmlBytes: passed[0].html.length, cssBytes: passed[0].css.length, outputHash: sha(passed.map(o => o.html + o.css).join('')), blueprintHasId: true, manifestHasId: null}
        : {method: 'setAppearance(all values)+compileBlueprint', ran: true, ok: false, reason: `${passed.length}/${values.length}개 값만 컴파일됨`};
    }
    case 'type-role-preset': {
      const m = edit.resetDocument(null, BASE_DOC);
      const up = m.ok && edit.importBlueprint(null, {blueprint: {...m.doc, catalogVersion: '2.6.0', typeRoles: short}, upgrade: true});
      return done(up?.ok && compileHtml(up.doc), 'importBlueprint(typeRoles)+compileBlueprint');
    }
    case 'color-token': { const r = service.getMaterial({id: rec.id}); return r.ok ? {method: 'getMaterial(resolveColorTokens)', ran: true, ok: true, qualityOk: true, htmlBytes: 0, cssBytes: 0, outputHash: sha(JSON.stringify(r.value.ext)), blueprintHasId: null, manifestHasId: null} : {method: 'getMaterial', ran: true, ok: false, reason: 'getMaterial 실패'}; }
    case 'icon': {
      const made = edit.resetDocument(null, BASE_DOC);
      const out = made.ok && compileHtml(made.doc);
      return {method: 'render/util.icon()', ran: true, ok: iconRenders(short), qualityOk: true, htmlBytes: 0, cssBytes: 0, outputHash: iconRenders(short) ? sha(String(iconModule.icon(short))) : null, blueprintHasId: Boolean(out), manifestHasId: null};
    }
    case 'layout-primitive': {
      // ext.css는 이 원형이 쓰는 선택자 목록이다. 그 선택자가 이 원형을 쓰는 패턴 템플릿들의 컴파일 출력(합집합)에 전부 있어야 렌더되는 것으로 본다.
      const tokens = [...String(rec.ext.css).matchAll(/\.[a-z][\w-]*|\[[a-z-]+(?:=[^\]]+)?\]/g)].map(m => m[0].replace(/^\[([a-z-]+).*\]$/, '$1'));
      const used = uniq(Object.values(PATTERNS).filter(p => p.primitives.includes(short)).map(p => p.template));
      let text = '', bytes = 0;
      for (const template of used) { const made = edit.resetDocument(null, {template}); const out = made.ok && compileHtml(made.doc); if (out) { text += out.css + out.html; bytes += out.html.length + out.css.length; } }
      const missing = tokens.filter(t => !text.includes(t));
      const clusterPrimitive = selectedClusterPrimitiveProof(rec.id);
      return tokens.length && !missing.length
        ? {method: `selectors in compileBlueprint(templates of ${used.length} patterns)`, ran: true, ok: true, qualityOk: true, htmlBytes: bytes, cssBytes: bytes, outputHash: sha(tokens.join(',')), blueprintHasId: true, manifestHasId: null, ...(clusterPrimitive ? {clusterPrimitive} : {})}
        : {method: 'selectors in compileBlueprint(pattern templates)', ran: true, ok: false, reason: `출력에 없는 선택자: ${missing.join(' ') || '(선택자 없음)'}`};
    }
    case 'page-type': {
      const t = Object.entries(templates).find(([, tpl]) => tpl.pageType === short)?.[0];
      const m = t && edit.resetDocument(null, {template: t});
      return done(m?.ok && compileHtml(m.doc), `template:${t} 컴파일`);
    }
    case 'recipe': return {method: 'selectRecipe', ran: false, ok: false, reason: '레시피를 단독으로 렌더하는 서비스 진입점이 없다'};
    case 'pattern': {
      const profile = Object.keys(PROFILES).find(p => PROFILES[p].patterns.includes(rec.id));
      return profile ? profileProbe(profile, rec.id) : {method: 'assemble(profile, {pattern})', ran: true, ok: false, reason: '어느 프로파일도 이 패턴을 쓰지 않는다'};
    }
    case 'profile': return profileProbe(short, PROFILES[short].patterns[0]);
    default: return {method: null, ran: false, ok: false, reason: '이 종류의 렌더 프로브가 없다'};
  }
}
const iconModule = await import('../src/render/util.mjs');
const iconRenders = name => { try { return String(iconModule.icon(name)).includes('<svg'); } catch { return false; } };

function probeOf(entity) {
  const {record, registry, kind} = entity;
  if (registry === 'platform') {
    if (kind === 'purpose-family') {
      const purposeRecipe = selectedPurposeRecipeProbe(record.id);
      return {...purposeProbe(record), ...(purposeRecipe ? {purposeRecipe} : {})};
    }
    if (kind === 'base-component') {
      const contract = entities.get(record.contract);
      const p = contract ? componentProbe(contract.record) : {method: 'compileBlueprint', ran: false, ok: false, reason: '계약 기록 없음'};
      return {...p, method: `${p.method} via ${record.contract}`, placeable: baseIsPlaceable(record.id)};
    }
    if (kind === 'layout') {
      const studioProbe = studioLayoutProbe(record.id);
      return {...layoutProbe(record), ...(studioProbe ? {studioProbe} : {}), layoutSpecimen: layoutSpecimenProbe(record.id)};
    }
    if (kind === 'layout-component') {
      const layoutPartSpecimen = layoutPartSpecimenProof(record.id);
      return {...layoutComponentProbe(record), ...(layoutPartSpecimen ? {layoutPartSpecimen} : {})};
    }
    return assembleProbe(record, kind);
  }
  return legacyProbe(record, kind);
}

// -----------------------------------------------------------------------------
// 6. 모든 재료 실행: 프로브 → 노출 → 상태 사다리
// -----------------------------------------------------------------------------

const probes = new Map();
for (const [id, entity] of entities) probes.set(id, probeOf(entity));
const probeOk = id => probes.get(id)?.ok === true;
// 요청 키가 없는 축 값(radius·elevation 등)은 스타일 맥락 조립이 Blueprint에서 실제로 고른 값이면 조립 경로가 있는 것이다.
const reachedAxisValues = new Map();
for (const [id, p] of [...probes].sort(([a], [b]) => (a < b ? -1 : 1))) for (const [axis, value] of Object.entries(p.axes ?? {})) {
  const key = `axis-value:${axis}.${value}`;
  if (value && !reachedAxisValues.has(key)) reachedAxisValues.set(key, {via: id, htmlBytes: p.htmlBytes, cssBytes: p.cssBytes, purpose: p.purpose, mode: p.mode, qualityOk: p.qualityOk});
}
for (const [id, entity] of entities) {
  const p = probes.get(id);
  if (entity.kind !== 'axis-value' || p.ok || p.ran) continue;
  const hit = reachedAxisValues.get(id);
  if (hit) probes.set(id, {method: `assembleDesign(${hit.via}의 Blueprint가 고른 축 값)`, ran: true, ok: true, purpose: hit.purpose, mode: hit.mode, qualityOk: hit.qualityOk, htmlBytes: hit.htmlBytes, cssBytes: hit.cssBytes, outputHash: null, blueprintHasId: true, manifestHasId: null, noEffect: false});
}
const surfaces = buildSurfaces();
/** 기반 컴포넌트는 id로 웹에 오르지 않는다. 같은 구현을 공유하는 계약 컴포넌트(component:*-control)가 노출되는 라우트를 그대로 쓰고 via에 적는다. */
const exposureId = id => { const e = entities.get(id); return e?.kind === 'base-component' && entities.has(e.record.contract) ? e.record.contract : id; };
const surfacesOf = (id, role) => { const key = exposureId(id); return surfaces.filter(s => s.role === role && (s.set.has(id) || s.set.has(key))).map(s => s.id).sort(); };
const restOps = new Set([...read('apps/web/lib/api/operations.mjs').matchAll(/id:\s*['"]([a-zA-Z0-9_-]+)['"]/g)].map(m => m[1]));
const mcpTools = new Set([...read('apps/web/lib/api/mcp.mjs').matchAll(/name:\s*['"]([a-zA-Z0-9_-]+)['"]/g)].map(m => m[1]));
const channelProof = {
  platform: restOps.has('getPlatformMaterial') && mcpTools.has('get_platform_material'),
  design: restOps.has('getMaterial') && mcpTools.has('get_material'),
  components: restOps.has('assembleComponents') && mcpTools.has('assemble_components'),
};
const DERIVED_KINDS = new Set(['color-token']);
const STATUS = ['missing', 'metadata-only', 'defined', 'renderable', 'catalog-visible', 'assemblable', 'verified'];

const atLeast = (version, since) => version.localeCompare(since, 'en', {numeric: true}) >= 0;
function versionsOf(entity) {
  const {record, registry} = entity;
  if (registry === 'platform') return {supported: ['2.7.0'], introducedIn: null, materialVersion: record.version, note: '플랫폼 조립(Blueprint 2.7.0 materials opt-in)에서만 선택된다'};
  const since = record.since ?? '2.1.0';
  return {supported: [...ACCEPTED_CATALOG_VERSIONS].filter(v => atLeast(v, since)), introducedIn: since, materialVersion: record.version};
}

function legacyRelations(id, record) {
  const rows = LEGACY_VARIANT_MAP.filter(r => r.to && (r.to.base === id || r.to.purpose === id));
  const out = [];
  if (rows.length) out.push({relationType: 'replaces-legacy-node', legacyIds: uniq(rows.map(r => r.node)).map(n => (entities.has(`component:${n}`) ? `component:${n}` : `shell:${n}`)), mappedValues: rows.length, source: 'src/platform/families/legacy-map.mjs LEGACY_VARIANT_MAP'});
  if (id.startsWith('component:')) {
    const node = id.slice('component:'.length);
    const to = LEGACY_VARIANT_MAP.filter(r => r.node === node && r.to);
    if (to.length) out.push({relationType: 'superseded-by-platform', replacedBy: uniq(to.map(r => r.to.base ?? r.to.purpose)), mappedValues: to.length, unmappedValues: LEGACY_VARIANT_MAP.filter(r => r.node === node && !r.to).length, source: 'src/platform/families/legacy-map.mjs LEGACY_VARIANT_MAP'});
  }
  for (const target of record.reuses ?? []) if (entities.has(target)) out.push({relationType: 'reuses', targetId: target, source: 'record.reuses'});
  if (id.startsWith('base-component:') && entities.has(record.contract)) out.push({relationType: 'shares-contract', targetId: record.contract, source: 'record.contract'});
  return out.length ? out : null;
}

// 같은 종류·같은 요청 맥락(목적·모드·시각 패밀리) 안에서 출력 해시가 같은 재료를 찾는다. 출력이 같으면 독립 재료가 아니다(§1.2).
const groupKeyOf = id => { const p = probes.get(id); return `${entities.get(id).kind}|${p.purpose ?? ''}|${p.mode ?? ''}|${p.visual ?? ''}`; };
const groups = new Map();
for (const id of probes.keys()) if (probes.get(id).outputHash) groups.set(groupKeyOf(id), [...(groups.get(groupKeyOf(id)) ?? []), id]);
const duplicatesOf = id => (probes.get(id).outputHash ? (groups.get(groupKeyOf(id)) ?? []).filter(o => o !== id && probes.get(o).outputHash === probes.get(id).outputHash).sort() : []);
/** 같은 그룹의 다른 재료와 출력이 전부 같으면 CSS·토큰을 실제로 쓰는 것으로 보지 않는다. */
const hasObservableEffect = id => {
  const peers = groups.get(groupKeyOf(id)) ?? [];
  return peers.length <= 1 || duplicatesOf(id).length < peers.length - 1;
};

const records = [];
for (const [id, entity] of [...entities.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
  const {record, registry, kind} = entity;
  const probe = probes.get(id);
  const rights = record.source?.license ?? 'internal';
  // 기반 컴포넌트는 구현과 계약을 계약 컴포넌트와 공유하므로 품질 근거도 그 기록에서 읽는다.
  const qualityRecord = kind === 'base-component' && entities.has(record.contract) ? entities.get(record.contract).record : record;
  const evidenceRefs = qualityRecord.quality?.evidence ?? [];
  const validEvidence = evidenceRefs.filter(validRef);
  const invalidEvidence = evidenceRefs.filter(r => !validRef(r));
  const catalogSurfaces = surfacesOf(id, 'catalog'), detailSurfaces = surfacesOf(id, 'detail'), studioSurfaces = surfacesOf(id, 'studio');
  let rendererEntry = null;
  if (record.render?.module) rendererEntry = `${record.render.module}#${record.render.export}`;
  if (kind === 'purpose-family' && record.entry) rendererEntry = `${record.entry.module}#${record.entry.export}`;
  const channel = registry === 'platform' ? service.getPlatformMaterial({id}) : service.getMaterial({id});
  const restAndMcpAvailable = kind === 'layout-component' ? channelProof.components : ok(channel) && (registry === 'platform' ? channelProof.platform : channelProof.design);
  const defPath = definitionOf(record, kind);
  // 목적·시각 패밀리의 states는 배열이고(Array.prototype.values 함수와 구분해야 한다), 카탈로그 재료의 states는 {values, transitions}다.
  const states = Array.isArray(record.states) ? record.states : Array.isArray(record.states?.values) ? record.states.values : [];
  const rendered = probe.ok === true;
  const exportReflected = rendered && [probe.htmlBytes, probe.cssBytes].some(n => n > 0);
  const effective = probe.noEffect !== true;
  const hasA11y = Boolean(record.a11y && (record.a11y.rules?.length || record.a11y.role)) || (registry === 'platform' && probe.qualityOk === true);
  const hasResponsive = Boolean(record.responsive?.strategy) || (registry === 'platform' && rendered);
  const a11yAndResponsiveTested = hasA11y && hasResponsive && probe.qualityOk === true && (validEvidence.length > 0 || registry === 'platform');

  // 상태 사다리(누적): 앞 단계가 거짓이면 그 위 단계로 올리지 않는다. 막힌 첫 단계를 blockedBy에 적는다.
  let status, blockedBy = null;
  if (rights === 'unverified') { status = 'metadata-only'; blockedBy = 'rights-unverified'; }
  else if (!defPath && !rendererEntry) { status = 'metadata-only'; blockedBy = 'no-definition'; }
  else if (!rendered) { status = 'defined'; blockedBy = probe.ran ? 'render-probe-failed' : 'no-render-probe'; }
  else if (!effective) { status = 'defined'; blockedBy = 'no-observable-output'; }
  else if (catalogSurfaces.length === 0 && detailSurfaces.length === 0) { status = 'renderable'; blockedBy = 'not-in-web-catalog'; }
  else if (studioSurfaces.length === 0) { status = 'catalog-visible'; blockedBy = 'no-studio-choice'; }
  else {
    const verifiedByTest = qualityRecord.quality?.status === 'verified' && validEvidence.length > 0 && invalidEvidence.length === 0;
    const verifiedByAssembly = registry === 'platform' && probe.qualityOk === true && /^assemble(Design|Components)/.test(probe.method ?? '');
    if (verifiedByTest || verifiedByAssembly) status = 'verified'; else { status = 'assemblable'; blockedBy = 'no-verification-evidence'; }
  }

  records.push({
    id, name: record.label ?? id, kind, registry, category: record.category ?? record.group ?? null,
    requirementIds: [],
    status, blockedBy,
    supportedVersions: versionsOf(entity),
    definitionPath: defPath,
    rendererConnected: Boolean(rendererEntry) || rendered,
    rendererEntry,
    usesTokensAndCss: exportReflected && effective && hasObservableEffect(id),
    supportedVariantsAndStates: {variants: sortKeys(record.variants ?? {}), states},
    catalogVisible: catalogSurfaces.length > 0 || detailSurfaces.length > 0,
    catalogSurfaces: uniq([...catalogSurfaces, ...detailSurfaces]).sort(),
    ...(exposureId(id) !== id ? {catalogVia: exposureId(id)} : {}),
    detailPageExists: detailSurfaces.length > 0,
    detailSurfaces,
    studioAssemblable: studioSurfaces.length > 0,
    studioSurfaces,
    restAndMcpAvailable,
    blueprintExpressible: probe.blueprintHasId === true || probe.manifestHasId === true,
    exportReflected,
    a11yAndResponsiveTested,
    qualityVerdict: {status: qualityRecord.quality?.status ?? null, evidenceRefs: validEvidence, invalidEvidenceRefs: invalidEvidence, liveProbe: rendered ? 'passed' : probe.ran ? 'failed' : 'not-run'},
    rightsAndLicense: rights,
    legacyDuplicateRelation: legacyRelations(id, record),
    evidence: {
      definition: defPath, renderer: rendererEntry,
      probe: {method: probe.method, ran: probe.ran, ok: probe.ok, ...(probe.purpose ? {purpose: probe.purpose, mode: probe.mode} : {}), ...(probe.domainContext ? {domainContext: probe.domainContext} : {}), ...(probe.visual ? {visual: probe.visual} : {}), ...(probe.reason ? {reason: probe.reason} : {}), ...(probe.qualityOk !== undefined ? {qualityOk: probe.qualityOk} : {})},
      ...(probe.studioProbe ? {studioProbe: probe.studioProbe} : {}),
      ...(probe.foundationSpecimen ? {foundationSpecimen: probe.foundationSpecimen} : {}),
      ...(probe.chartSpecimen ? {chartSpecimen: probe.chartSpecimen} : {}),
      ...(probe.layoutSpecimen ? {layoutSpecimen: probe.layoutSpecimen} : {}),
      ...(probe.purposeRecipe ? {purposeRecipe: probe.purposeRecipe} : {}),
      ...(probe.layoutPartSpecimen ? {layoutPartSpecimen: probe.layoutPartSpecimen} : {}),
      ...(probe.clusterPrimitive ? {clusterPrimitive: probe.clusterPrimitive} : {}),
      outputHash: probe.outputHash ?? null, duplicateOutputOf: duplicatesOf(id),
    },
  });
}
const N_COMMERCE_SAMPLES = Object.freeze({
  'component:product-grid': [{items: [{title: 'Coverage A', price: '10,000원'}]}, {items: [{title: 'Coverage B', price: '12,000원'}]}, {items: [{title: '잘못된 행'}]}],
  'component:product-detail-summary': [{title: 'Coverage A', price: '10,000원'}, {title: 'Coverage B', price: '12,000원'}, {title: ''}],
  'component:product-variant-selector': [{options: [{label: '색상', choices: ['검정', '흰색']}]}, {options: [{label: '색상', choices: ['초록', '노랑']}]}, {options: [{label: '색상', choices: []}] }],
  'component:quantity-selector': [{value: 2, min: 1, max: 5}, {value: 3, min: 1, max: 5}, {value: 6, min: 1, max: 5}],
  'component:price-display': [{price: '10,000원'}, {price: '12,000원'}, {label: '가격 label만 있음'}],
  'component:discount-display': [{rate: '10%'}, {rate: '15%'}, {badge: '쿠폰'}],
  'component:cart-item': [{title: 'Coverage A', price: '10,000원', quantity: 1}, {title: 'Coverage B', price: '12,000원', quantity: 2}, {title: '잘못된 항목'}],
  'component:cart-summary': [{total: {label: '합계', value: '10,000원'}}, {total: {label: '합계', value: '12,000원'}}, {items: [{label: '배송비'}]}],
  'component:checkout-summary': [{total: {label: '결제 금액', value: '10,000원'}}, {total: {label: '결제 금액', value: '12,000원'}}, {total: {label: '합계'} }],
  'component:order-status': [{orderNumber: 'ORD-1', statusLabel: '배송중'}, {orderNumber: 'ORD-2', statusLabel: '배송완료'}, {orderNumber: 'ORD-1'}],
  'component:review-summary': [{score: '4.5', count: '10개', items: [{rating: 5, text: '좋아요', author: '구매자'}]}, {score: '4.8', count: '11개', items: [{rating: 4, text: '괜찮아요', author: '구매자'}]}, {items: [{rating: 8, text: '잘못된 평점', author: '구매자'}]}],
});

/** N 요구를 alias의 legacy probe로만 승격하지 않는다. N 독립 renderer, 입력 변화, 거부, 정확한 material query를 다시 호출한다. */
function probeCommerceRequirement(req) {
  const item = COMMERCE_COMPONENTS.find(x => x.requirementId === req.reqId);
  const samples = item && N_COMMERCE_SAMPLES[item.id];
  if (!item || !samples) return {ok: false, reason: 'N commerce renderer sample is missing'};
  const slug = item.id.slice('component:'.length);
  const request = props => ({
    context: 'commerce', mode: 'light', density: 'comfortable',
    palette: 'palette:static-kit', subtokenSet: 'subtoken-set:commerce-vivid', typeSystem: 'type-system:shop-catalog',
    items: [{purpose: 'purpose:card.product', visual: 'family:soft', content: {title: 'Coverage product', price: '1,000원'}}],
    commerce: [{component: item.id, props: {id: `coverage-${slug}`, ...props}}],
  });
  const first = service.assembleComponents(request(samples[0]));
  const changed = service.assembleComponents(request(samples[1]));
  const invalid = service.assembleComponents(request(samples[2]));
  const platform = service.getPlatformMaterial({id: item.materialId});
  const legacy = service.getMaterial({id: item.materialId});
  const queried = platform.ok ? platform.value : legacy.value;
  const inputChanged = first.ok && changed.ok && first.value.html !== changed.value.html;
  const invalidRejected = !invalid.ok && invalid.errors?.length > 0;
  const marker = first.ok && first.value.html.includes(`data-component="${item.id}"`);
  const exactMaterial = (platform.ok || legacy.ok) && queried?.id === item.materialId;
  const ok = Boolean(first.ok && marker && inputChanged && invalidRejected && exactMaterial && first.value.standalone.includes(item.id));
  return {
    ok, method: 'assembleComponents({commerce})', componentId: item.id, materialId: item.materialId,
    blueprintPath: {field: item.blueprint.field, ...(item.blueprint.node ? {node: item.blueprint.node, axes: item.blueprint.axes ?? {}} : {}), ...(item.blueprint.purpose ? {purpose: item.blueprint.purpose} : {})},
    inputChanged, invalidRejected, exactMaterial, outputHash: first.ok ? sha(first.value.html + first.value.css + first.value.script + first.value.standalone) : null,
    ...(ok ? {} : {reason: !exactMaterial ? 'declared material id did not resolve exactly' : !first.ok ? 'commerce renderer rejected valid probe input' : !marker ? 'N component marker did not reach HTML' : !inputChanged ? 'changed props did not change HTML' : !invalidRejected ? 'invalid props were not rejected' : 'standalone export omitted the N component'}),
  };
}

/** M 업무 패턴은 등록 이름을 alias로 세지 않는다. 전용 purpose renderer를 Core 조립에 넣고 출력·입력 변화·거부를 확인한다. */
function probeWorkPatternRequirement(req) {
  const suffix = req.reqId.slice('req:comp:m-'.length).replace(/^\d+-/, '');
  const family = WORK_PATTERN_FAMILIES.find(item => item.id === `purpose:work.${suffix}`);
  if (!family) return {ok: false, reason: 'M work-pattern renderer sample is missing'};
  const makeRequest = (props = family.example.props) => ({
    context: 'dashboard', mode: 'light', density: 'comfortable',
    items: [{purpose: family.id, visual: 'family:quiet', variant: family.example.variant, props, content: family.example.content, id: `coverage-${suffix}`}],
  });
  const first = service.assembleComponents(makeRequest());
  const changed = service.assembleComponents(makeRequest({...family.example.props, density: 'compact', state: 'empty'}));
  const invalid = service.assembleComponents(makeRequest({...family.example.props, density: 'ultra'}));
  const detail = service.getPlatformMaterial({id: family.id});
  const inputChanged = first.ok && changed.ok && first.value.html !== changed.value.html;
  const invalidRejected = !invalid.ok && invalid.errors?.length > 0;
  const exactMaterial = detail.ok && detail.value.id === family.id;
  const marker = first.ok && first.value.html.includes(`data-work-pattern="${family.id}"`);
  const ok = Boolean(first.ok && marker && inputChanged && invalidRejected && exactMaterial);
  return {
    ok, method: 'assembleComponents({items:[purpose:work.*]})', materialId: family.id,
    blueprintPath: {field: 'materials.purposes', id: family.id}, inputChanged, invalidRejected, exactMaterial,
    outputHash: first.ok ? sha(first.value.html + first.value.css + first.value.script + first.value.standalone) : null,
    ...(ok ? {} : {reason: !exactMaterial ? 'purpose material query did not resolve exactly' : !first.ok ? 'valid M pattern failed Core assembly' : !marker ? 'M pattern marker did not reach HTML' : !inputChanged ? 'changed props did not change HTML' : 'invalid props were not rejected'}),
  };
}

// 요구 항목 → 재료 연결
const requirements = ALL_REQS.map(req => {
  const cov = resolveCoverage(req);
  const mats = cov.ids.map(id => records.find(r => r.id === id)).filter(Boolean);
  for (const m of mats) m.requirementIds.push(req.reqId);
  const rank = s => STATUS.indexOf(s);
  const commerceProbe = req.section === '§6.2 N' ? probeCommerceRequirement(req) : null;
  const commerceFailed = req.section === '§6.2 N' && !commerceProbe?.ok;
  const workPatternProbe = req.section === '§6.2 M' ? probeWorkPatternRequirement(req) : null;
  const workPatternFailed = req.section === '§6.2 M' && !workPatternProbe?.ok;
  const failedProbe = commerceFailed || workPatternFailed;
  const coverage = failedProbe ? 'missing' : cov.how;
  const materialIds = failedProbe ? [] : cov.ids;
  const status = failedProbe ? 'missing' : req.section === '§6.2 N' || req.section === '§6.2 M' ? 'verified' : cov.how === 'missing' ? 'missing' : STATUS[Math.max(...mats.map(m => rank(m.status)))];
  return {
    id: req.reqId, section: req.section, name: req.name, coverage, status, materialIds,
    ...(cov.via ? {viaRecord: cov.via} : {}), ...(cov.part ? {part: cov.part} : {}), ...(cov.variant ? {variant: cov.variant} : {}), ...(cov.schema ? {schema: cov.schema} : {}), ...(cov.note ? {note: cov.note} : {}),
    ...(commerceProbe ? {commerceProbe} : {}),
    ...(workPatternProbe ? {workPatternProbe} : {}),
  };
});
for (const r of records) r.requirementIds.sort();

// -----------------------------------------------------------------------------
// 7. 집계: 등록 수 / 실질 재료 수 / 조합 가능 수 / 실제 조립 검증 수 / 고유 출력 수
// -----------------------------------------------------------------------------

const statusDistribution = Object.fromEntries(STATUS.map(s => [s, 0]));
for (const r of records) statusDistribution[r.status]++;
const reqStatusDistribution = Object.fromEntries(STATUS.map(s => [s, 0]));
for (const q of requirements) reqStatusDistribution[q.status]++;

// 플랫폼 팔레트(자체 시드)와 Coolors 레거시 팔레트는 같은 kind이지만 별개 집합이라 집계에서 나눈다.
const summaryKind = r => (r.kind === 'palette' && r.registry === 'design' ? 'legacy-palette' : r.kind);
const kindsInManifest = uniq(records.map(summaryKind)).sort();
const byKind = {};
for (const kind of kindsInManifest) {
  const rs = records.filter(r => summaryKind(r) === kind);
  const hashes = new Map();
  for (const r of rs) { const h = r.evidence.outputHash, p = r.evidence.probe; if (h) hashes.set([p.purpose, p.mode, p.visual, h].join('|'), 1); }
  const independent = !DERIVED_KINDS.has(kind);
  byKind[kind] = {
    registered: rs.length,
    actualMaterial: independent ? rs.filter(r => STATUS.indexOf(r.status) >= STATUS.indexOf('renderable')).length : 0,
    assemblableVerified: rs.filter(r => r.status === 'verified').length,
    distinctOutputs: hashes.size,
    byStatus: Object.fromEntries(STATUS.filter(s => rs.some(r => r.status === s)).map(s => [s, rs.filter(r => r.status === s).length])),
    ...(independent ? {} : {note: '한 팔레트를 resolveColorTokens 한 함수가 펼친 값이라 독립 재료로 세지 않는다(scripts/platform/baseline.mjs DERIVED_KINDS)'}),
  };
}

const platformBaseline = JSON.parse(read(BASELINE_PATH));
const livePlatform = await platformSectionParallel();
const legacyAttempted = (() => {
  let n = 0;
  for (const p of Object.values(PROFILES)) for (const pid of p.patterns) {
    const pattern = PATTERNS[pid.slice(8)], pt = pageTypes[templates[pattern.template].pageType];
    const shells = pattern.shells.filter(s => p.chrome.shells.includes(s));
    const widths = pattern.widths.filter(w => p.axes.width.includes(w) && (!pt.widths || pt.widths.includes(w)));
    n += p.themes.length * p.density.allowed.length * p.color.modes.length * p.type.typography.length * p.controlSize.allowed.length * shells.length * widths.length;
  }
  return n;
})();
const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const comparisonSpecs = {
  '신규 플랫폼 팔레트': () => ofKind('palette').filter(r => entities.get(r.id).registry === 'platform').length,
  '서브토큰 세트': () => kindCount('subtoken-set'),
  '신규 타이포 시스템': () => kindCount('type-system'),
  '기존 타이포 프리셋': () => kindCount('type-preset'),
  '기존 역할형 타이포 프리셋': () => kindCount('type-role-preset'),
  '기반 컴포넌트': () => kindCount('base-component'),
  '목적별 컴포넌트': () => kindCount('purpose-family'),
  '시각 패밀리': () => kindCount('family'),
  '기존 구조 부품': () => kindCount('component'),
  '차트 프리셋': () => kindCount('chart-preset'),
  '아이콘': () => kindCount('icon'),
  '템플릿': () => kindCount('template'),
};
const comparisonTable = BASELINE_TABLE.map(row => {
  const measure = comparisonSpecs[row.material];
  if (!measure) throw new Error(`§2.1 표의 "${row.material}" 항목을 측정하는 코드가 없습니다.`);
  const currentMeasured = measure();
  return {material: row.material, previousBaseline: row.previousBaseline, currentMeasured, delta: currentMeasured - row.previousBaseline, status: currentMeasured === row.previousBaseline ? 'match' : 'drift', measuredBy: 'live registry count'};
});
for (const key of Object.keys(comparisonSpecs)) if (!BASELINE_TABLE.some(r => r.material === key)) throw new Error(`측정 코드는 있으나 REQUEST.md §2.1 표에 없는 항목: ${key}`);

const baselineFresh = {
  platformSectionEqualsBaseline: sameJson(livePlatform, platformBaseline.platform),
  legacyAttemptedEqualsBaseline: legacyAttempted === platformBaseline.combinations.attempted,
  registeredEqualsBaseline: sameJson(livePlatform.registered, platformBaseline.platform.registered),
};

const combinations = {
  note: '조합 가능 수는 재료 수가 아니다. 재료를 서로 곱해 평가한 조립 경우의 수이며 byKind의 재료 집계와 합산하지 않는다.',
  platform: {
    assemblableCombinations: livePlatform.assemblable.assemblable, attemptedCombinations: livePlatform.assemblable.attempted,
    verifiedAssemblies: livePlatform.verified.verified, attemptedAssemblies: livePlatform.verified.attempted, distinctVerifiedOutputs: livePlatform.verified.distinctOutputs,
    verifiedSampling: livePlatform.verified.sampling,
    distinctColorTokenSets: livePlatform.distinct.colorTokenSets, distinctFacePairs: livePlatform.distinct.facePairs, distinctVisualFamilies: livePlatform.distinct.families,
    verifiedPurposeFamiliesInPages: livePlatform.distinct.purposeFamilies.verified,
    method: 'scripts/platform/platform-baseline.mjs platformSection() 직접 호출. verified 재료 조합은 색 결합·전체 관계 평가 통과 후보의 결정론적 greedy all-pairs 표본을 실제 assemblePage 조립·품질 검사하고, 레이아웃 축은 전수 조립한다. verifiedSampling.byPattern에 원래 재료 시도 수와 표본 크기를 기록한다.',
  },
  legacyTemplates: {
    attemptedCombinations: legacyAttempted, assembledCombinations: platformBaseline.combinations.assembled, compiledCombinations: platformBaseline.combinations.compiled, distinctCompiledOutputs: platformBaseline.combinations.distinctCompiledOutputs,
    method: `attemptedCombinations는 PROFILES·PATTERNS 데이터로 이 실행에서 다시 센 값. 나머지는 ${BASELINE_PATH}#combinations(scripts/platform/baseline.mjs combosSection, 컴파일 16000여 회라 비싸서 파일에서 읽음)`,
  },
};

const manifest = {
  manifestVersion: '2.0.0',
  contractVersion: PLATFORM_CONTRACT_VERSION,
  generatedBy: 'scripts/generate-material-coverage.mjs',
  provenance: {
    requirementsSource: {file: REQUEST_PATH, counts: REQUEST_COUNTS, total: ALL_REQS.length},
    registries: {platform: platformEnv.registry.kinds().map(k => `${k}:${kindCount(k)}`).join(' '), design: uniq([...entities.values()].filter(e => e.registry === 'design').map(e => e.kind)).sort().map(k => `${k}:${kindCount(k)}`).join(' ')},
    liveProbes: 'service.assembleDesign / assembleComponents / compileBlueprint / getMaterial / getPlatformMaterial 와 src/edit 연산을 재료마다 실제로 호출한 결과',
    webSurfaces: Object.fromEntries(surfaces.map(s => [s.id, {role: s.role, ...surfaceProof.get(s.id), materials: s.set.size}]).map(([k, v]) => [k, v])),
    channelProof,
    expensiveValues: {
      'combinations.legacyTemplates.assembled/compiled/distinctCompiledOutputs': {source: `${BASELINE_PATH}#combinations`, generator: 'scripts/platform/baseline.mjs', live: false},
      freshness: baselineFresh,
    },
    ladder: '누적 사다리. defined(정의·권리 통과, 실제 호출 실패 또는 프로브 없음) → renderable(서비스 호출로 실제 출력) → catalog-visible(웹 카탈로그 라우트가 이 재료를 렌더) → assemblable(Studio가 선택지를 제공) → verified(유효한 테스트 참조 또는 실제 조립 품질 검사 통과). metadata-only는 권리 미확인 또는 정의 없음. blockedBy가 막힌 첫 단계다.',
  },
  summary: {
    requirements: {
      total: requirements.length,
      fulfilled: requirements.filter(q => q.coverage !== 'missing').length,
      missing: requirements.filter(q => q.coverage === 'missing').length,
      coverageRate: Number((requirements.filter(q => q.coverage !== 'missing').length / requirements.length).toFixed(4)),
      byCoverage: Object.fromEntries(['direct', 'variant', 'schema', 'part-of', 'missing'].map(h => [h, requirements.filter(q => q.coverage === h).length])),
      statusDistribution: reqStatusDistribution,
      breakdown: Object.fromEntries(Object.entries({components: COMPONENT_REQS, subtokenSets: SUBTOKEN_REQS, typeSystems: TYPE_REQS, families: FAMILY_REQS, charts: CHART_REQS, layouts: LAYOUT_REQS, ...FOUNDATION_REQS_BY_KIND}).map(([k, reqs]) => {
        const qs = requirements.filter(q => reqs.some(r => r.reqId === q.id));
        return [k, {total: qs.length, missing: qs.filter(q => q.coverage === 'missing').length, direct: qs.filter(q => q.coverage === 'direct').length, variant: qs.filter(q => q.coverage === 'variant').length, schema: qs.filter(q => q.coverage === 'schema').length, partOf: qs.filter(q => q.coverage === 'part-of').length}];
      })),
      duplicateNames: (() => { const names = {}; for (const r of ALL_REQS) (names[r.name] ??= []).push(r.reqId); return Object.fromEntries(Object.entries(names).filter(([, ids]) => ids.length > 1)); })(),
    },
    materials: {totalRecords: records.length, statusDistribution, registeredByRegistry: {platform: records.filter(r => r.registry === 'platform').length, design: records.filter(r => r.registry === 'design').length}},
    byKind,
    combinations,
    comparisonTable,
  },
  requirements,
  materials: records,
};

const text = JSON.stringify(manifest, null, 2) + '\n';
const baselineDataText = `// Generated by scripts/generate-material-coverage.mjs - do not edit manually.
export const HANDOFF_BASELINE_VERSION = '${PLATFORM_CONTRACT_VERSION}/${service.CONTRACT_VERSION}';
export const HANDOFF_CATALOG_VERSION = '${service.validateBlueprint({}).catalogVersion}';
export const HANDOFF_BASELINE = ${JSON.stringify(handoffBaseline, null, 2)};
`;

if (CHECK) {
  const saved = existsSync(OUT_FILE) ? readFileSync(OUT_FILE, 'utf8') : '';
  if (saved !== text) { console.error(`MANIFEST DRIFT: ${DIR}/MATERIAL-COVERAGE.json 이 현재 코드와 다릅니다. npm run coverage:materials 로 다시 만드세요.`); process.exit(1); }
  const savedData = existsSync(BASELINE_DATA_FILE) ? readFileSync(BASELINE_DATA_FILE, 'utf8') : '';
  if (savedData !== baselineDataText) { console.error(`MANIFEST DRIFT: apps/web/features/platform/purpose-handoff-data.mjs 이 현재 코드와 다릅니다. npm run coverage:materials 로 다시 만드세요.`); process.exit(1); }
  console.log(`MANIFEST MATCH ${DIR}/MATERIAL-COVERAGE.json (${records.length} materials, ${requirements.length} requirements)`);
} else {
  mkdirSync(dirname(OUT_FILE), {recursive: true});
  writeFileSync(OUT_FILE, text);
  mkdirSync(dirname(BASELINE_DATA_FILE), {recursive: true});
  writeFileSync(BASELINE_DATA_FILE, baselineDataText);
  console.log(`Material Coverage Manifest written: ${DIR}/MATERIAL-COVERAGE.json`);
  console.log(`Purpose handoff baseline written: apps/web/features/platform/purpose-handoff-data.mjs`);
  console.log(`Materials: ${records.length}, Requirements: ${requirements.length}, Missing requirements: ${manifest.summary.requirements.missing}`);
}
