import {nodeSpecAt, nodeExtended, nodeSince, nodeTypeKnown} from './catalog/node-extensions.mjs';
import {chartDiagnostics, levelsOf, CHART_PLATFORM_KINDS} from './catalog/chart-rules.mjs';
import {validateChartPresetData} from './render/chart-presets.mjs';
import {profileErrors} from './profiles/check.mjs';
import {materialsSchema} from './catalog/materials-field.mjs';
import {FEATURED_COLUMNS, FEATURED_MIN_CHILDREN, NARROW_CELL_OK, PULL_PARENTS, BLEED_RATIOS} from './catalog/expression.mjs';
import {BLUEPRINT_VERSION, CATALOG_VERSION, ACCEPTED_CATALOG_VERSIONS, BLUEPRINT_CATALOG_VERSIONS, MATERIALS_SINCE_FIELD, SINCE_FIELDS, TOP_LEVEL_SINCE_FIELDS, PROFILE_SINCE_FIELD, atLeast, expressionApplies, assessBlueprintContracts, themes, palettes, axes, styleAxes, axisBans, nodeSpecs, requiredOf, limits, blueprintSchema, pageTypes, navLimits, iconShells, megaShells, MEGA_MAX} from './catalog.mjs';

const VAGUE_LABELS = new Set(['여기', '여기를 클릭', '클릭', '클릭하세요', 'click here', 'here', 'link', '링크', '이곳']);
const DAYS = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Strict, bounded validator. Deliberately no coercion, defaulting, repair, or unknown-key stripping. */
export function validateBlueprint(input) {
  const errors = [];
  const error = (path, code, message) => { if (errors.length < 80) errors.push({path, code, message}); };
  const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x) && [Object.prototype, null].includes(Object.getPrototypeOf(x));
  let bytes;
  try { bytes = new TextEncoder().encode(JSON.stringify(input)).length; } catch { error('$', 'JSON', '순환 참조 또는 JSON으로 표현할 수 없는 입력'); return {valid: false, errors}; }
  if (bytes > limits.bytes) { error('$', 'SIZE', `JSON은 ${limits.bytes}바이트 이하입니다.`); return {valid: false, errors}; }

  function value(v, s, path) {
    if (s.not) {
      const mark = errors.length;
      value(v, s.not, path);
      const matches = errors.length === mark;
      errors.length = mark;
      if (matches) error(path, 'NOT', '허용되지 않는 값입니다.');
    }
    if (s.const !== undefined) { if (v !== s.const) error(path, 'CONST', '고정된 값: ' + s.const); return; }
    if (s.type === 'object') {
      if (!plain(v)) { error(path, 'OBJECT', '객체가 필요합니다.'); return; }
      // additionalProperties가 스키마이면 선언하지 않은 키의 값을 그 스키마로 검사한다(2.6.0 data-table 행: 열 id가 키다). 그 밖에는 닫힌 객체다.
      const open = plain(s.additionalProperties) ? s.additionalProperties : null;
      for (const k of Object.keys(v)) if (!Object.hasOwn(s.properties, k)) { if (open) value(v[k], open, path + '.' + k); else error(path + '.' + k, 'UNKNOWN_KEY', '허용되지 않은 속성: ' + k); }
      for (const k of s.required ?? []) if (!Object.hasOwn(v, k)) error(path + '.' + k, 'REQUIRED', '필수 속성입니다.');
      for (const [k, sub] of Object.entries(s.properties)) if (Object.hasOwn(v, k)) value(v[k], sub, path + '.' + k);
      return;
    }
    if (s.type === 'array') {
      if (!Array.isArray(v)) { error(path, 'ARRAY', '배열이 필요합니다.'); return; }
      if (v.length < s.minItems || v.length > s.maxItems) error(path, 'ARRAY_LENGTH', `항목은 ${s.minItems}~${s.maxItems}개입니다.`);
      v.slice(0, Math.max(s.maxItems, 40)).forEach((x, i) => value(x, s.items, `${path}[${i}]`)); return;
    }
    if (s.oneOf) {
      const discriminator = s['x-discriminator'];
      if (discriminator && input.catalogVersion === MATERIALS_SINCE_FIELD.since && plain(v)) {
        const tag = v[discriminator];
        // These closed branches have distinct tags. Keep their field errors instead of the union error.
        const branch = typeof tag === 'string' && s.oneOf.find(option => option.properties?.[discriminator]?.const === tag);
        if (branch) { value(v, branch, path); return; }
      }
      const mark = errors.length;
      for (const branch of s.oneOf) { value(v, branch, path); if (errors.length === mark) return; errors.length = mark; }
      error(path, 'ONE_OF', '허용되는 형태(문자열·숫자·불리언·null) 중 하나여야 합니다.'); return;
    }
    if (s.type === 'boolean') { if (typeof v !== 'boolean') error(path, 'BOOLEAN', 'true 또는 false가 필요합니다.'); return; }
    if (s.type === 'null') { if (v !== null) error(path, 'NULL', 'null이 필요합니다.'); return; }
    if (s.enum) { if (!s.enum.includes(v)) error(path, 'ENUM', '허용값: ' + s.enum.join(', ')); return; }
    if (s.type === 'integer' || s.type === 'number') {
      if (typeof v !== 'number' || !Number.isFinite(v) || (s.type === 'integer' && !Number.isInteger(v)) || v < s.minimum || v > s.maximum) error(path, 'NUMBER', `${s.type === 'integer' ? '정수' : '숫자'} ${s.minimum}~${s.maximum}가 필요합니다.`);
      return;
    }
    if (s.type === 'string') {
      if (typeof v !== 'string' || v.trim().length < (s.minLength ?? 0) || v.length > s.maxLength || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)) error(path, 'STRING', `텍스트 ${s.minLength}~${s.maxLength}자가 필요합니다.`);
      else if (s.pattern && !new RegExp(s.pattern).test(v)) error(path, 'PATTERN', '형식에 맞지 않습니다.');
    }
  }

  if (!plain(input)) { error('$', 'OBJECT', 'Blueprint 객체가 필요합니다.'); return {valid: false, errors}; }
  const top = blueprintSchema();
  // The tree is walked separately: cross-field invariants do not belong in a permissive schema walker.
  const props = {...top.properties}; delete props.tree;
  // 2.7.0: 카탈로그 버전 목록과 materials 필드를 더한다. materials는 모든 버전에서 모양을 보고(2.7.0 미만이면 아래에서 VERSION_FIELD로 거부한다), 공개 스키마(blueprintSchema)와 스냅숏 바이트는 바꾸지 않는다.
  if (input.catalogVersion === MATERIALS_SINCE_FIELD.since) props.catalogVersion = {type: 'string', enum: [...BLUEPRINT_CATALOG_VERSIONS]};
  props.materials = materialsSchema();
  value(Object.fromEntries(Object.entries(input).filter(([k]) => k !== 'tree')), {type: 'object', properties: props, required: top.required.filter(k => k !== 'tree')}, '$');
  if (input.version !== BLUEPRINT_VERSION) error('$.version', 'VERSION', '지원 Blueprint 버전: ' + BLUEPRINT_VERSION + ' (1.0은 `kit migrate`로 변환)');
  if (!ACCEPTED_CATALOG_VERSIONS.includes(input.catalogVersion) && input.catalogVersion !== MATERIALS_SINCE_FIELD.since) error('$.catalogVersion', 'CATALOG_VERSION', '지원 카탈로그: ' + ACCEPTED_CATALOG_VERSIONS.join(', ') + ' (명시적 업그레이드: kit migrate)');
  for (const f of TOP_LEVEL_SINCE_FIELDS) if (Object.hasOwn(input, f.field) && !atLeast(input.catalogVersion, f.since)) error(`$.${f.field}`, 'VERSION_FIELD', `${f.field}는 ${f.since}부터 쓸 수 있습니다.`);
  if (Object.hasOwn(input, MATERIALS_SINCE_FIELD.field)) {
    if (!atLeast(input.catalogVersion, MATERIALS_SINCE_FIELD.since)) error('$.materials', 'VERSION_FIELD', `materials는 ${MATERIALS_SINCE_FIELD.since}부터 쓸 수 있습니다.`);
    else for (const f of ['colorPalette', 'typeRoles', 'profile']) if (Object.hasOwn(input, f)) error(`$.${f}`, 'MATERIALS_CONFLICT', `materials가 있는 문서는 색을 palette × subtokenSet, 서체를 typeSystem으로만 정합니다. ${f}와 함께 쓸 수 없습니다.`);
  }
  if (Object.hasOwn(input, PROFILE_SINCE_FIELD.field) && !atLeast(input.catalogVersion, PROFILE_SINCE_FIELD.since)) error('$.profile', 'VERSION_FIELD', `profile은 ${PROFILE_SINCE_FIELD.since}부터 쓸 수 있습니다.`);
  // 프로파일 계약(PF01~PF13): 프로파일이 허용하지 않는 부품·프리셋·밀도 조합을 거부한다. 근거와 대안(fix)을 오류에 싣는다.
  else if (PROFILE_SINCE_FIELD.values.includes(input.profile)) for (const e of profileErrors(input)) if (errors.length < 80) errors.push(e);
  const expr = expressionApplies(input), warnings = [];
  // D1(ADR 0012 §8): profile은 검증 제약일 뿐 출력에 영향이 없다. 숨기지 않고 알린다(info).
  if (Object.hasOwn(input, 'profile') && atLeast(input.catalogVersion, PROFILE_SINCE_FIELD.since) && !Object.hasOwn(input, 'materials')) warnings.push({path: '$.profile', code: 'PROFILE_NO_OUTPUT_EFFECT', severity: 'info', message: 'profile은 검증 제약(PF01~PF13)입니다. 컴파일 출력에는 영향이 없어 profile만 바꾼 두 문서는 같은 바이트를 냅니다. 출력을 바꾸는 선택은 2.7.0의 materials입니다.'});
  // D2(ADR 0012 §8): 2.6.0에서 colorPalette를 고른 문서는 색을 그 내부 팔레트에서만 얻는다. 구형 palette 필드는 색에 쓰이지 않는데 값이 바뀌어도 오류가 없었다. 출력은 그대로이고 경고만 더한다.
  if (Object.hasOwn(input, 'colorPalette') && atLeast(input.catalogVersion, '2.6.0') && !Object.hasOwn(input, 'materials')) warnings.push({path: '$.palette', code: 'PALETTE_IGNORED', severity: 'warning', message: `colorPalette(${String(input.colorPalette)})가 색을 정하므로 이 palette 값은 색에 쓰이지 않습니다.`});
  if (plain(input.materials) && atLeast(input.catalogVersion, MATERIALS_SINCE_FIELD.since)) warnings.push({path: '$.palette', code: 'PALETTE_IGNORED', severity: 'warning', message: 'materials가 있는 문서의 색은 materials.palette × materials.subtokenSet이 정합니다. 이 palette 필드(구형 팔레트 id)는 색에 쓰이지 않습니다.'});
  const theme = Object.hasOwn(themes, input.theme) ? themes[input.theme] : null;
  const axisOk = ['mode', ...styleAxes].every(k => axes[k].includes(input[k]));
  if (theme) for (const [axis, banned] of Object.entries(theme.forbid)) if (banned.includes(input[axis])) error('$.' + axis, 'THEME_FORBID', `${theme.name} 테마는 ${axis}=${input[axis]}를 금지합니다. 금지 값: ${banned.join(', ')}`);
  if (axisOk) for (const ban of axisBans) if (ban.bad(input)) error('$.' + ban.uses[0], 'AXIS_BAN', `${ban.id} · ${ban.why} (사용 가능한 대안: ${Object.entries(ban.fix).map(([k, v]) => k + '=' + v).join(', ')})`);

  // ---- anchors (needed to judge in-page links) ----
  const anchors = new Set(), anchorCount = {};
  (function collect(n) { if (plain(n) && n.type === 'section' && typeof n.anchor === 'string') anchorCount[n.anchor] = (anchorCount[n.anchor] ?? 0) + 1; if (plain(n) && Array.isArray(n.children)) n.children.forEach(collect); })(input.tree);
  for (const [a, c] of Object.entries(anchorCount)) { anchors.add(a); if (c > 1) error('$.tree', 'ANCHOR_DUPLICATE', `anchor "${a}"가 ${c}번 선언되었습니다.`); }
  const linkProblem = href => {
    if (typeof href !== 'string' || /[\s\\]/.test(href)) return 'URL';
    if (href === '#main') return null;
    if (/^#[a-z][a-z0-9-]*$/.test(href)) return anchors.has(href.slice(1)) ? null : 'ANCHOR_MISSING';
    try { const url = new URL(href); return url.protocol === 'https:' && !url.username && !url.password && !!url.hostname ? null : 'URL'; } catch { return 'URL'; }
  };
  const checkLink = (href, path) => { const p = linkProblem(href); if (p) error(path, p, p === 'ANCHOR_MISSING' ? '같은 페이지에 선언된 section.anchor만 가리킬 수 있습니다.' : 'HTTPS(자격 증명 없음), #main, 선언된 앵커만 허용합니다.'); };
  if (plain(input.materials) && Array.isArray(input.materials.purposes)) input.materials.purposes.forEach((purpose, i) => {
    if (plain(purpose) && ['purpose:form.settings', 'purpose:form.filter'].includes(purpose.id) && plain(purpose.content) && Object.hasOwn(purpose.content, 'action')) checkLink(purpose.content.action, `$.materials.purposes[${i}].content.action`);
  });
  const checkLabel = (label, path) => { if (typeof label === 'string' && VAGUE_LABELS.has(label.trim().toLowerCase())) error(path, 'LINK_LABEL', '링크·버튼 이름은 목적지를 설명해야 합니다: ' + label); };
  const group = (list, path) => {
    const items = list.filter(plain);
    if (items.filter(x => x.variant === 'primary').length > 1) error(path, 'PRIMARY_ACTION', '주 액션은 그룹당 하나입니다.');
    items.forEach(a => { if (Object.hasOwn(a, 'href')) checkLink(a.href, path); checkLabel(a.label, path); });
  };

  // Explicit opt-in 2.7 shell placement; validate actual navigation targets.
  const shellPurposes = Array.isArray(input.materials?.purposes) ? input.materials.purposes.filter(p => plain(p) && ['shell-header', 'shell-drawer', 'shell-aside', 'shell-bottom', 'shell-action'].includes(p.placement)) : [];
  if (shellPurposes.length > 1) error('$.materials.purposes', 'SHELL_PURPOSE_COUNT', '주 내비게이션 셸 목적 패밀리는 하나만 허용합니다.');
  for (const p of shellPurposes) {
    const path = '$.materials.purposes[' + input.materials.purposes.indexOf(p) + ']';
    const aside = p.placement === 'shell-aside';
    const bottom = p.placement === 'shell-bottom';
    const action = p.placement === 'shell-action';
    const expected = aside ? ['purpose:navigation.sidebar', 'purpose:navigation.collapsible-sidebar'] : [action ? 'purpose:button.fab' : bottom ? 'purpose:navigation.bottom' : p.placement === 'shell-header' ? 'purpose:navigation.topbar' : 'purpose:navigation.drawer'];
    const axis = aside ? 'sidebar' : bottom ? 'dock' : 'topbar';
    if (!expected.includes(p.id)) error(path + '.id', 'SHELL_PURPOSE_KIND', p.placement + '에는 ' + expected.join(' 또는 ') + '만 허용합니다.');
    if (input.shell !== axis) error('$.shell', 'SHELL_PURPOSE_AXIS', p.placement + '는 ' + axis + ' 셸에서만 허용합니다.');
    if (input.chrome?.action !== undefined) error('$.chrome.action', 'SHELL_PURPOSE_CHROME', '명시적 셸 메뉴와 별도 chrome.action은 함께 쓸 수 없습니다.');
    if (plain(p.content)) {
      if (['purpose:navigation.topbar', 'purpose:navigation.sidebar'].includes(p.id)) checkLink(p.content.brandHref ?? '#main', path + '.content.brandHref');
      for (const key of p.id === 'purpose:navigation.sidebar' ? ['items', 'footerItems'] : ['items']) {
        if (!Array.isArray(p.content[key])) continue;
        if (p.content[key].length > (navLimits[axis] ?? 6)) error(path + '.content.' + key, 'NAV_COUNT', '셸 메뉴가 내비 항목 상한을 넘습니다.');
        p.content[key].forEach((item, i) => {
          if (!plain(item)) return;
          const itemPath = path + '.content.' + key + '[' + i + ']';
          // Topbar's published contract is flat; nested destinations are not validated.
          if (item.children !== undefined) error(itemPath + '.children', 'SHELL_PURPOSE_CHROME', '상단 셸 메뉴에는 하위 메뉴를 지원하지 않습니다.');
          if (item.disabled !== true || item.href !== undefined) checkLink(item.href, itemPath + '.href');
          if (bottom && !item.icon) error(itemPath + '.icon', 'NAV_ICON', '하단 메뉴에는 아이콘이 필요합니다.');
          checkLabel(item.label, itemPath + '.label');
        });
      }
    }
  }

  // ---- chrome ----
  if (plain(input.chrome)) {
    const c = input.chrome;
    if (Array.isArray(c.nav)) {
      c.nav.forEach((a, i) => { if (plain(a)) { checkLink(a.href, `$.chrome.nav[${i}].href`); checkLabel(a.label, `$.chrome.nav[${i}].label`); if (Array.isArray(a.mega)) a.mega.forEach((m, j) => { if (plain(m)) { checkLink(m.href, `$.chrome.nav[${i}].mega[${j}].href`); checkLabel(m.label, `$.chrome.nav[${i}].mega[${j}].label`); } }); } });
      const megas = c.nav.filter(a => plain(a) && a.mega);
      if (megas.length && !megaShells.includes(input.shell)) error('$.chrome.nav', 'NAV_MEGA', `드롭다운 메뉴는 ${megaShells.join(', ')} 셸에서만 쓸 수 있습니다.`);
      if (megas.length > MEGA_MAX) error('$.chrome.nav', 'NAV_MEGA', `드롭다운 메뉴는 최대 ${MEGA_MAX}개입니다.`);
      if (c.nav.filter(a => plain(a) && a.current).length > 1) error('$.chrome.nav', 'NAV_GROUP', '현재 위치(current)는 한 항목에만 표시합니다.');
      const grouped = c.nav.filter(a => plain(a) && a.group);
      if (grouped.length && !['sidebar', 'split'].includes(input.shell)) error('$.chrome.nav', 'NAV_GROUP', '내비 그룹 라벨은 sidebar·split 셸에서만 쓸 수 있습니다(세로 목록이 있어야 라벨이 읽힙니다).');
      const seenGroups = []; c.nav.forEach(a => { const g = plain(a) ? a.group ?? '' : ''; if (g && seenGroups.at(-1) !== g && seenGroups.includes(g)) error('$.chrome.nav', 'NAV_GROUP', `그룹 "${g}" 항목은 이어서 놓아야 합니다.`); if (seenGroups.at(-1) !== g) seenGroups.push(g); });
      const limit = navLimits[input.shell];
      if (limit && c.nav.length > limit) error('$.chrome.nav', 'NAV_COUNT', `${input.shell} 셸의 내비 항목은 최대 ${limit}개입니다.`);
      if (iconShells.includes(input.shell) && c.nav.some(a => plain(a) && !a.icon)) error('$.chrome.nav', 'NAV_ICON', `${input.shell} 셸은 모든 내비 항목에 icon이 필요합니다(아이콘+라벨).`);
    }
    if (plain(c.action)) { checkLink(c.action.href, '$.chrome.action.href'); checkLabel(c.action.label, '$.chrome.action.label'); }
    if (Array.isArray(c.footerLinks)) c.footerLinks.forEach((l, i) => { if (plain(l)) checkLink(l.href, `$.chrome.footerLinks[${i}].href`); });
  } else if (iconShells.includes(input.shell)) error('$.chrome', 'NAV_ICON', `${input.shell} 셸은 아이콘이 있는 chrome.nav가 필요합니다.`);
  if (input.footer === 'columns' && !(Array.isArray(input.chrome?.footerLinks) && input.chrome.footerLinks.length)) error('$.chrome.footerLinks', 'FOOTER_LINKS', 'columns 푸터는 footerLinks가 1개 이상 필요합니다.');

  // ---- tree ----
  let count = 0, heroCount = 0;
  const fieldIds = new Set(), controlIds = new Set(), componentIds = new Set(), componentDomIds = new Set(), componentRefs = [], types = new Set(), firstSeen = {};
  const surfaceStack = [];
  function node(n, path, parent, depth, ancestors) {
    count++; if (count > limits.nodes) { if (count === limits.nodes + 1) error(path, 'NODE_LIMIT', `최대 ${limits.nodes}노드입니다.`); return; }
    if (depth > limits.depth) { error(path, 'DEPTH', `최대 깊이는 ${limits.depth}입니다.`); return; }
    if (!plain(n)) { error(path, 'OBJECT', '노드 객체가 필요합니다.'); return; }
    if (!nodeTypeKnown(n.type, input.catalogVersion)) {
      // 확장 표의 노드는 도입 버전 전에는 알 수 없는 부품이 아니라 "아직 열리지 않은 부품"이다. 올리는 방법을 알려 주려고 VERSION_FIELD로 낸다.
      const introduced = typeof n.type === 'string' ? nodeSince(n.type) : null;
      if (introduced) error(path + '.type', 'VERSION_FIELD', `${n.type}은 카탈로그 ${introduced}부터 쓸 수 있습니다(kit migrate <입력> <출력> --to ${introduced}).`);
      else error(path + '.type', 'NODE_TYPE', '알 수 없는 부품입니다.');
      return;
    }
    if (parent && !nodeSpecAt(parent, input.catalogVersion).children?.includes(n.type)) error(path + '.type', 'CHILD_TYPE', `${parent} 안에 ${n.type}을 넣을 수 없습니다.`);
    types.add(n.type); firstSeen[n.type] ??= path;
    // 2.6.0 data-table은 페이지 유형 규칙에서 table과 같은 자리를 채운다(대시보드·데이터 페이지의 "표" 요구).
    if (n.type === 'data-table') { types.add('table'); firstSeen.table ??= path; }
    const platformChart = n.type === 'chart' && input.catalogVersion === '2.7.0' && CHART_PLATFORM_KINDS.includes(n.kind);
    const spec = nodeSpecAt(n.type, n.type === 'chart' && input.catalogVersion === '2.7.0' && !platformChart ? '2.6.0' : input.catalogVersion);
    const properties = {type: {const: n.type}, ...spec.fields};
    if (spec.children) properties.children = {type: 'array', items: {}, minItems: spec.min, maxItems: spec.max};
    const beforeShape = errors.length;
    value(n, {type: 'object', properties, required: requiredOf(spec)}, path);
    checks(n, path, ancestors, errors.length === beforeShape);
    const surfaced = n.type === 'section' && ['tint', 'inverse'].includes(n.surface);
    if (surfaced) surfaceStack.push(path);
    if (spec.children && Array.isArray(n.children)) for (let i = 0; i < n.children.length && count <= limits.nodes; i++) node(n.children[i], `${path}.children[${i}]`, n.type, depth + 1, [...ancestors, n.type]);
    if (surfaced) surfaceStack.pop();
  }
  /** 2.5.0 필드의 위치·조합 규칙. 필드마다 하나의 오류 코드와 고치는 방법을 메시지에 싣는다. */
  function expressionChecks(n, t, path, parent) {
    if (t === 'hero' && Object.hasOwn(n, 'ratio') && (!n.visual || !['split', 'product'].includes(n.variant))) error(path + '.ratio', 'VARIANT_REQUIRES', 'ratio는 visual이 있는 split·product 히어로에서만 사용합니다(비율을 나눌 시각 칸이 있어야 합니다).');
    if (t === 'split' && ['dominant-start', 'dominant-end'].includes(n.ratio) && A_(n.children)) {
      // 비율은 열의 것이다(wide-start와 같다): reverse이면 첫 자식이 둘째 열에 앉으므로 좁은 칸이 바뀐다.
      const narrow = n.children[(n.ratio === 'dominant-start') !== (n.reverse === 'reverse') ? 1 : 0];
      if (plain(narrow) && !NARROW_CELL_OK.includes(narrow.type)) error(`${path}.ratio`, 'VARIANT_REQUIRES', `${n.ratio}의 좁은 칸(약 30%)에는 ${narrow.type}을 둘 수 없습니다. 좁은 칸에 둘 수 있는 부품: ${NARROW_CELL_OK.join(', ')}.`);
    }
    if (t === 'card' && n.featured === 'yes' && parent !== 'grid') error(path + '.featured', 'FEATURED_CARD', 'featured 카드는 columns가 three·four인 grid 안에서만 쓸 수 있습니다(bento의 큰 칸은 시각 칸에 자동으로 주어집니다).');
    if (t === 'grid' && A_(n.children)) {
      const featured = n.children.map((c, i) => plain(c) && c.type === 'card' && c.featured === 'yes' ? i : -1).filter(i => i >= 0);
      if (featured.length > 1) error(path, 'FEATURED_CARD', '강조 카드는 grid마다 하나만 둘 수 있습니다.');
      if (featured.length) {
        if (!FEATURED_COLUMNS.includes(n.columns)) error(path + '.columns', 'FEATURED_CARD', `강조 카드가 있는 grid는 columns가 ${FEATURED_COLUMNS.join('·')}이어야 합니다(두 칸 폭이 한 줄을 다 쓰지 않도록).`);
        if (n.children.length < FEATURED_MIN_CHILDREN) error(path, 'FEATURED_CARD', `강조 카드가 있는 grid는 자식이 ${FEATURED_MIN_CHILDREN}개 이상이어야 합니다.`);
        if (featured[0] !== 0) error(`${path}.children[${featured[0]}].featured`, 'FEATURED_CARD', '강조 카드는 grid의 첫 칸이어야 합니다(줄 중간에 두 칸 폭이 놓이면 앞 줄에 빈칸이 생깁니다).');
      }
    }
    if (t === 'quote' && n.variant === 'pull' && !PULL_PARENTS.includes(parent)) error(path + '.variant', 'PULL_POSITION', `풀쿼트(pull)는 ${PULL_PARENTS.join(' 또는 ')} 직속에서만 쓸 수 있습니다(칸 안에서는 큰 글자가 칸 폭에 눌립니다).`);
    if (t === 'section' && Object.hasOwn(n, 'space') && parent !== 'page') error(path + '.space', 'SPACE_POSITION', 'space는 페이지 직속 section에서만 쓸 수 있습니다(안쪽 section의 간격은 바깥 section이 정합니다).');
    if (t === 'media' && n.bleed === 'yes') {
      if (parent !== 'page') error(path + '.bleed', 'BLEED_POSITION', 'bleed 미디어는 페이지 직속 자식이어야 합니다(콘텐츠 열 바깥으로 이어지려면 열이 하나뿐인 자리여야 합니다).');
      if (!BLEED_RATIOS.includes(n.ratio)) error(path + '.ratio', 'VARIANT_REQUIRES', `bleed 미디어의 ratio는 ${BLEED_RATIOS.join('·')}만 허용합니다.`);
    }
  }
  const A_ = Array.isArray;
  function checks(n, path, ancestors, shapeValid) {
    const t = n.type, A = Array.isArray, parent = ancestors.at(-1);
    // 2.5.0 표현력 문법(ADR 0010): 출력이 고정된 2.4.0 이하는 문법을 넓히지 않는다. 새 필드·새 enum 값은 거부한다.
    if (!expr) for (const f of SINCE_FIELDS) if (f.node === t && Object.hasOwn(n, f.field) && (!f.values || f.values.includes(n[f.field]))) error(`${path}.${f.field}`, f.values ? 'ENUM' : 'UNKNOWN_KEY', `${t}.${f.field}${f.values ? '=' + n[f.field] : ''}는 카탈로그 2.5.0부터 쓸 수 있습니다(kit migrate <입력> <출력> --to 2.5.0).`);
    if (expr) expressionChecks(n, t, path, parent);
    if (plain(n.action)) group([n.action], path + '.action');
    if (t === 'page-header' && A(n.actions)) group(n.actions, path + '.actions');
    if (t === 'actions' && A(n.items)) group(n.items, path + '.items');
    if (['hero', 'cta', 'buy-box'].includes(t)) group([n.action, n.secondaryAction].filter(plain), path);
    if (t === 'media' && n.motif && n.kind !== 'photo') error(path + '.motif', 'VARIANT_REQUIRES', 'motif는 kind가 photo일 때만 사용합니다.');
    if (t === 'gallery' && A(n.items)) n.items.forEach((x, i) => { if (plain(x) && x.motif && x.kind !== 'photo') error(`${path}.items[${i}].motif`, 'VARIANT_REQUIRES', 'motif는 kind가 photo일 때만 사용합니다.'); });
    if (t === 'hero') { heroCount++; if (n.motif && n.visual !== 'photo') error(path + '.motif', 'VARIANT_REQUIRES', 'motif는 visual이 photo일 때만 사용합니다.'); if (n.visual && !['split', 'product'].includes(n.variant)) error(path + '.visual', 'HERO_VISUAL', 'visual은 split·product 변형에서만 사용합니다.'); if (n.facts && !['statement', 'cover', 'centered'].includes(n.variant)) error(path + '.facts', 'VARIANT_REQUIRES', 'facts는 statement·cover·centered 변형에서만 사용합니다(split·product는 그림이 근거 역할을 합니다).' + (expr ? ' [계약 V06: 히어로 형태가 수치를 지우지 못한다]' : '')); }
    if (t === 'pricing' && A(n.children)) {
      group(n.children.filter(plain).map(p => p.action).filter(plain), path);
      if (n.children.filter(p => plain(p) && p.featured === 'yes').length > 1) error(path, 'FEATURED_PLAN', '추천 요금제는 하나만 둘 수 있습니다.');
    }
    if (t === 'section' && ancestors.filter(x => x === 'section').length >= 2) error(path, 'SECTION_DEPTH', '섹션은 두 단계까지만 중첩합니다(S05). 세 번째 단계는 부품 제목(h3)으로 표현하세요.');
    if (t === 'section' && ['tint', 'inverse'].includes(n.surface) && surfaceStack.length) error(path + '.surface', 'SURFACE_NEST', `색을 입힌 섹션 안에 색을 입힌 섹션을 넣을 수 없습니다(바깥 ${surfaceStack.at(-1)}). 안쪽 여백이 겹쳐 간격이 두 배가 됩니다(S05).`);
    if (t === 'tabs' && ancestors.includes('tabs')) error(path, 'NESTED_TABS', '탭 안에 탭을 중첩할 수 없습니다.');
    if (t === 'links' && A(n.items)) n.items.forEach((l, i) => { if (plain(l)) { checkLink(l.href, `${path}.items[${i}].href`); checkLabel(l.label, `${path}.items[${i}].label`); } });
    if (t === 'breadcrumb' && A(n.items)) {
      n.items.forEach((x, i) => { if (plain(x) && Object.hasOwn(x, 'href')) checkLink(x.href, `${path}.items[${i}].href`); });
      const last = n.items.at(-1); if (plain(last) && Object.hasOwn(last, 'href')) error(`${path}.items[${n.items.length - 1}]`, 'VARIANT_REQUIRES', '마지막 항목은 현재 위치이므로 href를 둘 수 없습니다.');
      n.items.slice(0, -1).forEach((x, i) => { if (plain(x) && !Object.hasOwn(x, 'href')) error(`${path}.items[${i}]`, 'VARIANT_REQUIRES', '마지막이 아닌 항목은 href가 필요합니다.'); });
    }
    if (t === 'card') {
      if (n.motif && n.visual !== 'photo') error(path + '.motif', 'VARIANT_REQUIRES', 'motif는 visual이 photo일 때만 사용합니다.');
      if (Object.hasOwn(n, 'listPrice') && !Object.hasOwn(n, 'price')) error(path + '.listPrice', 'VARIANT_REQUIRES', 'listPrice는 price와 함께 사용합니다.');
      if (Object.hasOwn(n, 'reviews') && !Object.hasOwn(n, 'rating')) error(path + '.reviews', 'VARIANT_REQUIRES', 'reviews는 rating과 함께 사용합니다.');
      if (['media', 'horizontal'].includes(n.variant) && !n.visual) error(path + '.visual', 'VARIANT_REQUIRES', `${n.variant} 카드는 visual이 필요합니다.`);
      if (n.visual && !['media', 'horizontal'].includes(n.variant)) error(path + '.visual', 'VARIANT_REQUIRES', 'visual은 media·horizontal 카드에서만 사용합니다.');
      if (n.ratio && !n.visual) error(path + '.ratio', 'VARIANT_REQUIRES', 'ratio는 visual과 함께 사용합니다.');
      if (n.variant === 'link' && !n.action) error(path + '.action', 'VARIANT_REQUIRES', 'link 카드는 action이 필요합니다.');
    }
    const componentTypes = ['button-control', 'input-control', 'card-surface', 'navigation-menu', 'modal-dialog', 'tabs-control', 'tooltip', 'feedback-message'];
    if (componentTypes.includes(t)) {
      const spec = nodeSpecAt(t, input.catalogVersion), controlId = typeof n.id === 'string' ? n.id : null;
      const ruleHit = (spec.forbidden ?? []).find(rule => Object.entries(rule.when).every(([field, allowed]) => [allowed].flat().includes(n[field] ?? spec.defaults?.[field])));
      if (ruleHit) errors.push({path, code: 'CONTROL_COMBO', rule: ruleHit.id, message: `${ruleHit.id}: ${ruleHit.why} (바꿀 필드: ${Object.keys(ruleHit.when).join(', ')})`, hint: `금지 규칙 ${ruleHit.id}을 피하도록 ${Object.keys(ruleHit.when).join(' 또는 ')} 값을 바꾸세요.`});
      if (controlId) {
        if (componentIds.has(controlId)) error(path + '.id', 'DUPLICATE_ID', `컴포넌트 id "${controlId}"는 페이지에서 유일해야 합니다.`);
        componentIds.add(controlId);
      }
      const rootId = controlId ? `ctl-id-${controlId}` : null;
      const addDomId = value => { if (!value) return; if (componentDomIds.has(value)) error(path + '.id', 'DUPLICATE_ID', `생성 DOM id "${value}"가 페이지에서 중복됩니다.`); componentDomIds.add(value); };
      if (rootId) addDomId(rootId);
      if (t === 'button-control') {
        if (n.content === 'icon-only' && !String(n.ariaLabel ?? n.labelledBy ?? '').trim()) error(path + '.ariaLabel', 'ARIA_NAME', '아이콘만 있는 버튼에는 ariaLabel 또는 labelledBy가 필요합니다.');
        for (const field of ['describedBy', 'labelledBy']) if (typeof n[field] === 'string') componentRefs.push({path: `${path}.${field}`, value: n[field], field});
      }
      if (t === 'input-control' && rootId) { if (n.hint) addDomId(`${rootId}-hint`); addDomId(`${rootId}-message`); }
      if (t === 'input-control' && Object.hasOwn(n, 'message') && n.state !== 'error') error(path + '.message', 'VARIANT_REQUIRES', 'message는 state가 error일 때만 보입니다.');
      if (t === 'card-surface') {
        if (n.behavior === 'link' && n.href !== undefined) checkLink(n.href, path + '.href');
        if (n.behavior !== 'link' && Object.hasOwn(n, 'href')) error(path + '.href', 'VARIANT_REQUIRES', 'href는 behavior=link일 때만 쓰입니다.');
        if (n.state === 'error' && !n.message) error(path + '.message', 'COMPONENT_CONTENT', 'error 상태에는 사용자가 고칠 내용을 알려 주는 message가 필요합니다.');
        if (n.footer === 'actions' && (!Array.isArray(n.actions) || n.actions.length < 1)) error(path + '.actions', 'COMPONENT_CONTENT', 'footer=actions에는 동작 버튼이 하나 이상 필요합니다.');
      }
      if (t === 'navigation-menu' && Array.isArray(n.items)) n.items.forEach((item, i) => {
        const walk = (entry, itemPath) => {
          if (!plain(entry)) return;
          checkLabel(entry.label, itemPath + '.label');
          if (entry.current && entry.disabled) error(itemPath + '.current', 'VARIANT_REQUIRES', '현재 페이지는 disabled 메뉴로 표시할 수 없습니다.');
          if (entry.children && entry.href !== undefined) error(itemPath + '.href', 'VARIANT_REQUIRES', '하위 메뉴가 있는 항목은 링크 대신 disclosure 버튼으로 씁니다.');
          if (!entry.disabled && !entry.children) { if (!Object.hasOwn(entry, 'href')) error(itemPath + '.href', 'COMPONENT_CONTENT', '활성 메뉴 항목에는 HTTPS·#main·선언한 section 앵커 링크가 필요합니다.'); else checkLink(entry.href, itemPath + '.href'); }
          if (Array.isArray(entry.children)) entry.children.forEach((child, j) => walk(child, `${itemPath}.children[${j}]`));
        };
        walk(item, `${path}.items[${i}]`);
        if (n.icons === 'start' && !item.icon) error(`${path}.items[${i}].icon`, 'COMPONENT_CONTENT', 'icons=start이면 모든 최상위 항목에 등록된 icon이 필요합니다.');
        if (rootId && item.children) addDomId(`${rootId}-sub-${i}`);
      });
      if (t === 'navigation-menu' && Array.isArray(n.items)) {
        const hasSub = n.items.some(item => plain(item) && item.children);
        const currentCount = n.items.reduce((count, item) => count + (plain(item) && item.current ? 1 : 0) + (plain(item) && Array.isArray(item.children) ? item.children.filter(child => plain(child) && child.current).length : 0), 0);
        if (currentCount > 1) error(path + '.items', 'COMPONENT_CONTENT', '현재 페이지는 내비게이션 한 곳에만 표시합니다.');
        if (hasSub && n.submenu !== 'disclosure') error(path + '.submenu', 'VARIANT_REQUIRES', 'children가 있는 메뉴는 submenu=disclosure여야 합니다.');
        if (!hasSub && n.submenu === 'disclosure') error(path + '.submenu', 'VARIANT_REQUIRES', 'submenu=disclosure에는 children가 있는 항목이 필요합니다.');
      }
      if (t === 'modal-dialog' && rootId) {
        addDomId(`${rootId}-dialog`); addDomId(`${rootId}-title`); if (n.description) addDomId(`${rootId}-desc`);
        if (n.role === 'alertdialog' && !(Array.isArray(n.actions) && n.actions.some(action => action.role === 'cancel'))) error(path + '.actions', 'COMPONENT_CONTENT', 'alertdialog에는 초기 포커스와 취소 경로를 제공하는 cancel 동작이 필요합니다.');
        if (n.state === 'error' && !n.message) error(path + '.message', 'COMPONENT_CONTENT', 'error 상태에는 다시 시도하거나 고칠 내용을 알려 주는 message가 필요합니다.');
        if (n.footer === 'actions' && (!Array.isArray(n.actions) || !n.actions.length)) error(path + '.actions', 'COMPONENT_CONTENT', 'footer=actions에는 동작이 하나 이상 필요합니다.');
        const nestedIds = new Set();
        (n.body ?? []).forEach((item, i) => {
          if (item?.slot === 'text' && !Object.hasOwn(item, 'text')) error(`${path}.body[${i}].text`, 'COMPONENT_CONTENT', 'text 칸에는 출력할 text가 필요합니다.');
          if (item?.slot === 'input') {
            if (!item.id || !item.label?.trim()) error(`${path}.body[${i}]`, 'COMPONENT_CONTENT', 'input 칸에는 id와 label이 필요합니다.');
            if (nestedIds.has(item.id)) error(`${path}.body[${i}].id`, 'DUPLICATE_ID', `모달 안 input id "${item.id}"가 중복됩니다.`);
            nestedIds.add(item.id);
            const fieldId = `${rootId}-${item.id}`; addDomId(fieldId); if (item.hint) addDomId(`${fieldId}-hint`); addDomId(`${fieldId}-message`);
          }
        });
      }
      if (t === 'tabs-control' && Array.isArray(n.tabs)) {
        const ids = new Set();
        n.tabs.forEach((tab, i) => {
          const p = `${path}.tabs[${i}]`;
          if (ids.has(tab.id)) error(p + '.id', 'ARIA_REFERENCE', `탭 id "${tab.id}"가 중복되어 tab-controls와 panel 참조가 모호합니다.`);
          ids.add(tab.id);
          if (rootId) { addDomId(`${rootId}-tab-${tab.id}`); addDomId(`${rootId}-panel-${tab.id}`); }
          if (n.icons === 'start' && !tab.icon) error(p + '.icon', 'COMPONENT_CONTENT', 'icons=start이면 모든 탭에 등록된 icon이 필요합니다.');
        });
        if (n.selected && (!n.tabs.some(tab => tab.id === n.selected && !tab.disabled))) error(path + '.selected', 'ARIA_REFERENCE', 'selected는 존재하며 비활성화되지 않은 tab id여야 합니다.');
      }
      if (t === 'tooltip') {
        if (!String(n.content ?? '').trim() || /[<>]|\]\(/.test(n.content ?? '') || [...String(n.content ?? '')].length > 120) error(path + '.content', 'COMPONENT_CONTENT', 'tooltip은 HTML·링크 문법이 없는 1~120자 일반 텍스트만 받습니다.');
        if (n.shape === 'pill' && [...String(n.content ?? '')].length > 24) error(path + '.content', 'COMPONENT_CONTENT', 'pill tooltip은 24자 이하로 줄이세요.');
        if (rootId) addDomId(`${rootId}-tip`);
      }
      if (t === 'feedback-message') {
        if (n.state === 'error' && !n.message) error(path + '.message', 'COMPONENT_CONTENT', '오류 상태에는 원인과 해결을 안내하는 message가 필요합니다.');
        if (n.action === 'button' && !String(n.actionLabel ?? '').trim()) error(path + '.actionLabel', 'COMPONENT_CONTENT', 'action=button이면 actionLabel이 필요합니다.');
      }
    }
    if (t === 'timeline' && A(n.items)) n.items.forEach((x, i) => { if (plain(x) && n.variant !== 'release') for (const k of ['changes', 'date']) if (Object.hasOwn(x, k)) error(`${path}.items[${i}].${k}`, 'VARIANT_REQUIRES', `${k}는 variant가 release일 때만 사용합니다.`); });
    if (t === 'menu' && n.layout === 'photo' && A(n.items)) n.items.forEach((x, i) => { if (plain(x) && !x.motif) error(`${path}.items[${i}].motif`, 'VARIANT_REQUIRES', 'photo 레이아웃의 모든 항목에는 motif가 필요합니다.'); });
    if (t === 'page-header' && Object.hasOwn(n, 'stats') && plain(n) && n.align === 'center') error(path + '.stats', 'VARIANT_REQUIRES', 'stats는 가운데 정렬 제목과 함께 쓰지 않습니다.');
    if (t === 'metric' && (Object.hasOwn(n, 'trend') !== Object.hasOwn(n, 'delta'))) error(path, 'METRIC_TREND', 'trend와 delta는 함께 있어야 합니다.');
    if (t === 'empty-state' && ['error', 'not-found', 'offline', 'forbidden', 'maintenance'].includes(n.kind) && !n.action) error(path + '.action', 'VARIANT_REQUIRES', `${n.kind} 상태 화면은 다음 행동(action)이 필요합니다.`);
    if (t === 'table' && A(n.rows) && A(n.columns)) {
      n.rows.forEach((row, i) => { if (A(row) && row.length !== n.columns.length) error(`${path}.rows[${i}]`, 'TABLE_WIDTH', '표의 열과 셀 개수가 다릅니다.'); });
      if (['ready', 'partial'].includes(n.state) && n.rows.length === 0) error(path + '.rows', 'STATE_DATA', `${n.state} 상태에는 행이 1개 이상 필요합니다.`);
    }
    if (t === 'list' && A(n.items) && ['ready', 'partial'].includes(n.state) && n.items.length === 0) error(path + '.items', 'STATE_DATA', `${n.state} 상태에는 항목이 1개 이상 필요합니다.`);
    if (t === 'chart' && !nodeExtended('chart', input.catalogVersion) && A(n.series) && A(n.categories)) {
      n.series.forEach((s, i) => { if (plain(s) && A(s.values) && s.values.length !== n.categories.length) error(`${path}.series[${i}].values`, 'CHART_SHAPE', '값의 개수는 categories와 같아야 합니다.'); });
      if (n.kind === 'donut') {
        const v = n.series[0]?.values;
        if (n.series.length !== 1) error(path + '.series', 'CHART_SHAPE', 'donut은 계열 하나만 허용합니다.');
        else if (A(v) && (v.some(x => typeof x !== 'number' || x < 0) || v.reduce((a, b) => a + b, 0) <= 0)) error(path + '.series[0].values', 'CHART_SHAPE', 'donut 값은 0 이상이며 합이 0보다 커야 합니다.');
        if (n.categories.length > 5) error(path + '.categories', 'CHART_SHAPE', 'donut은 범주 5개 이하입니다(그 이상은 막대 차트).');
      }
      if (n.series.length > 1 && n.kind === 'bars-h' && n.series.length > 3) error(path + '.series', 'CHART_SHAPE', '계열은 3개 이하입니다.');
    }
    // 새 차트 형태(stacked-bar·scatter·heatmap·sparkline)와 축 필드는 확장 명세가 켜진 카탈로그 버전(node-extensions.mjs)에서만 검사한다.
    if (t === 'chart' && input.catalogVersion === '2.7.0' && CHART_PLATFORM_KINDS.includes(n.kind)) {
      // These forms have their own data shape and semantic rules; the legacy chart
      // validator assumes values or scatter points and would reject valid gauges/boxes.
      if (shapeValid) {
        const field = n.kind === 'bubble' ? 'points' : n.kind === 'box-plot' ? 'quartiles' : 'values';
        const keys = new Set(['name', field, ...(n.kind === 'bullet' ? ['target'] : []), ...(n.kind === 'combination' ? ['mark'] : [])]);
        for (const [i, series] of (n.series ?? []).entries()) {
          for (const k of Object.keys(series)) if (!keys.has(k)) error(`${path}.series[${i}].${k}`, 'CHART_SHAPE', `${n.kind}은 ${k} 데이터를 사용하지 않습니다.`);
          if (n.kind === 'combination' && !series.mark) error(`${path}.series[${i}].mark`, 'CHART_SHAPE', 'combination 계열에는 bar 또는 line이 필요합니다.');
        }
        for (const e of validateChartPresetData(n.kind, n)) error(path, e.code, e.message);
      }
    } else if (t === 'chart' && nodeExtended('chart', input.catalogVersion)) {
      const series = A(n.series) ? n.series : [], categories = A(n.categories) ? n.categories : [];
      const pointKind = n.kind === 'scatter', ownShape = ['candlestick', 'ohlc', 'histogram'].includes(n.kind); // 자기 데이터 필드(candles·samples)의 모양은 chartDiagnostics가 본다
      if (!series.length) error(path + '.series', 'CHART_SHAPE', '차트 계열이 하나 이상 필요합니다.');
      if (!pointKind && !ownShape && categories.length < 2) error(path + '.categories', 'CHART_SHAPE', '이 차트는 범주 2개 이상이 필요합니다.');
      series.forEach((s, i) => {
        if (!plain(s) || ownShape) return;
        if (pointKind) {
          if (!A(s.points) || s.points.length < 2) error(`${path}.series[${i}].points`, 'CHART_SHAPE', 'scatter 계열에는 좌표 점이 2개 이상 필요합니다.');
          if (Object.hasOwn(s, 'values')) error(`${path}.series[${i}].values`, 'CHART_SHAPE', 'scatter는 values 대신 x·y points를 사용합니다.');
        } else {
          if (!A(s.values) || s.values.length !== categories.length) error(`${path}.series[${i}].values`, 'CHART_SHAPE', '계열 값의 개수는 categories와 같아야 합니다.');
          if (Object.hasOwn(s, 'points')) error(`${path}.series[${i}].points`, 'CHART_SHAPE', '이 차트는 points를 받지 않습니다.');
        }
      });
      if (n.kind === 'stacked-bar' && (series.length < 2 || series.some(s => A(s.values) && s.values.some(v => v < 0)))) error(path + '.series', 'CHART_SHAPE', 'stacked-bar는 음이 아닌 값의 계열 2개 이상이 필요합니다.');
      if (n.kind === 'heatmap' && series.length < 2) error(path + '.series', 'CHART_SHAPE', 'heatmap은 행 2개 이상이 필요합니다.');
      if (n.kind === 'sparkline' && series.length !== 1) error(path + '.series', 'CHART_SHAPE', 'sparkline은 계열 하나만 허용합니다.');
      if (n.kind === 'donut') {
        const v = series[0]?.values;
        if (series.length !== 1) error(path + '.series', 'CHART_SHAPE', 'donut은 계열 하나만 허용합니다.');
        else if (A(v) && (v.some(x => typeof x !== 'number' || x < 0) || v.reduce((a, b) => a + b, 0) <= 0)) error(path + '.series[0].values', 'CHART_SHAPE', 'donut 값은 0 이상이며 합이 0보다 커야 합니다.');
        if (categories.length > 5) error(path + '.categories', 'CHART_SHAPE', 'donut은 범주 5개 이하입니다(그 이상은 막대 차트).');
      }
      if (n.series?.length > 1 && n.kind === 'bars-h' && n.series.length > 3) error(path + '.series', 'CHART_SHAPE', '계열은 3개 이하입니다.');
      const values = levelsOf(n);
      if (plain(n.axis)) {
        if (Number.isFinite(n.axis.min) && Number.isFinite(n.axis.max) && n.axis.min >= n.axis.max) error(path + '.axis', 'CHART_AXIS', '축 범위는 min보다 max가 커야 합니다.');
        if (pointKind) {
          const xs = series.flatMap(s => (s.points ?? []).map(p => p.x)), ys = series.flatMap(s => (s.points ?? []).map(p => p.y));
          if (Number.isFinite(n.axis.xMin) && Number.isFinite(n.axis.xMax) && n.axis.xMin >= n.axis.xMax) error(path + '.axis', 'CHART_AXIS', 'X축 범위는 xMin보다 xMax가 커야 합니다.');
          if (Number.isFinite(n.axis.yMin) && Number.isFinite(n.axis.yMax) && n.axis.yMin >= n.axis.yMax) error(path + '.axis', 'CHART_AXIS', 'Y축 범위는 yMin보다 yMax가 커야 합니다.');
          if (Number.isFinite(n.axis.xMin) && xs.some(v => v < n.axis.xMin) || Number.isFinite(n.axis.xMax) && xs.some(v => v > n.axis.xMax)) error(path + '.axis', 'CHART_AXIS', 'X축 범위가 데이터 점을 잘라냅니다.');
          if (Number.isFinite(n.axis.yMin) && ys.some(v => v < n.axis.yMin) || Number.isFinite(n.axis.yMax) && ys.some(v => v > n.axis.yMax)) error(path + '.axis', 'CHART_AXIS', 'Y축 범위가 데이터 점을 잘라냅니다.');
        } else {
          if (Number.isFinite(n.axis.min) && values.some(v => v < n.axis.min)) error(path + '.axis.min', 'CHART_AXIS', '축 최솟값이 데이터보다 커서 값이 잘립니다.');
          if (Number.isFinite(n.axis.max) && values.some(v => v > n.axis.max)) error(path + '.axis.max', 'CHART_AXIS', '축 최댓값이 데이터보다 작아 값이 잘립니다.');
        }
      }
      for (const d of chartDiagnostics(n)) error(path + d.field, d.code, d.message);
    }
    // 2.6.0 Select·Table 재료(docs/materials/select-table.md). 필드 모양은 확장 명세가 닫아 두었고, 여기서는 재료 계약의 조합·데이터 규칙을 본다.
    if (t === 'select-control') {
      const key = 'select:' + n.id;
      if (typeof n.id === 'string') { if (controlIds.has(key)) error(path + '.id', 'DUPLICATE_ID', '페이지의 select-control id는 중복될 수 없습니다.'); controlIds.add(key); }
      const options = A(n.options) ? n.options.filter(plain) : [], seen = new Set(), groups = [];
      options.forEach((o, i) => {
        const p = `${path}.options[${i}]`;
        if (typeof o.value === 'string') {
          if (seen.has(o.value)) error(p + '.value', 'SELECT_OPTIONS', `옵션 value가 겹칩니다: ${o.value}`);
          if (o.value.includes(',')) error(p + '.value', 'SELECT_OPTIONS', '옵션 value에는 쉼표를 쓸 수 없습니다(다중 선택 값은 쉼표로 이어 보냅니다).');
          seen.add(o.value);
        }
        // 같은 group은 이어서 놓아야 한 묶음으로 읽힌다(재료는 연속한 같은 group만 하나의 접근 가능한 그룹으로 묶는다).
        const g = typeof o.group === 'string' ? o.group : null;
        if (g !== null && groups.at(-1) !== g) { if (groups.includes(g)) error(p + '.group', 'SELECT_OPTIONS', `그룹 "${g}" 옵션은 이어서 놓아야 합니다.`); groups.push(g); } else if (g === null) groups.push(null);
      });
      const multiple = n.mode === 'multiple';
      if (multiple && n.search === 'async') error(path + '.search', 'SELECT_COMBO', 'multiple + async는 지원하지 않습니다. 비동기 검색은 단일 선택만 가능합니다(mode를 single로 하거나 search를 local·none으로).');
      else if (n.search === 'async') error(path + '.search', 'SELECT_COMBO', 'async 검색은 앱이 주입하는 옵션 provider가 있어야 하는데 정적 페이지에는 provider와 네트워크가 없습니다(search를 local 또는 none으로).');
      if (Object.hasOwn(n, 'value') && multiple) error(path + '.value', 'SELECT_COMBO', 'value는 mode가 single일 때만 씁니다. multiple은 values를 쓰세요.');
      if (Object.hasOwn(n, 'values') && !multiple) error(path + '.values', 'SELECT_COMBO', 'values는 mode가 multiple일 때만 씁니다. single은 value를 쓰세요.');
      for (const [field, picked] of [['value', Object.hasOwn(n, 'value') ? [n.value] : []], ['values', A(n.values) ? n.values : []]]) {
        picked.forEach((v, i) => { if (typeof v === 'string' && !seen.has(v)) error(field === 'value' ? path + '.value' : `${path}.values[${i}]`, 'SELECT_OPTIONS', `선택값 ${v}이(가) options에 없습니다.`); });
      }
      if (A(n.values) && new Set(n.values).size !== n.values.length) error(path + '.values', 'SELECT_OPTIONS', 'values에 같은 값이 두 번 있습니다.');
      if (Object.hasOwn(n, 'message') && n.state !== 'error') error(path + '.message', 'VARIANT_REQUIRES', 'message는 state가 error일 때만 사용합니다.');
    }
    if (t === 'data-table') {
      const key = 'table:' + n.id;
      if (typeof n.id === 'string') { if (controlIds.has(key)) error(path + '.id', 'DUPLICATE_ID', '페이지의 data-table id는 중복될 수 없습니다.'); controlIds.add(key); }
      const columns = A(n.columns) ? n.columns : [], rows = A(n.rows) ? n.rows : [];
      const ids = new Set(), priority = n.responsive === 'priority', sortable = n.sortable === 'yes';
      columns.forEach((c, i) => {
        if (!plain(c)) return;
        const p = `${path}.columns[${i}]`;
        if (typeof c.id === 'string') { if (ids.has(c.id)) error(p + '.id', 'TABLE_COLUMNS', `열 id가 겹칩니다: ${c.id}`); ids.add(c.id); }
        if (c.hideBelow !== undefined && !priority) error(p + '.hideBelow', 'TABLE_COLUMNS', 'hideBelow는 responsive가 priority일 때만 씁니다(scroll은 모든 열을 가로 스크롤로 보여 줍니다).');
        if (c.hideBelow !== undefined && i === 0) error(p + '.hideBelow', 'TABLE_COLUMNS', '첫 열은 행을 식별하는 열이라 숨길 수 없습니다.');
        if (c.sortable !== undefined && !sortable) error(p + '.sortable', 'TABLE_COLUMNS', '열 sortable은 표의 sortable이 yes일 때만 씁니다.');
      });
      if (priority && columns.length && !columns.some(c => plain(c) && c.hideBelow !== undefined)) error(path + '.responsive', 'TABLE_COLUMNS', 'priority는 작은 화면에서 숨길 열(hideBelow)이 하나 이상 있어야 합니다. 없으면 scroll을 쓰세요.');
      if (sortable && columns.length && columns.every(c => plain(c) && c.sortable === 'no')) error(path + '.sortable', 'TABLE_COLUMNS', '정렬 가능한 열이 하나도 없습니다. sortable을 끄거나 한 열 이상 켜세요.');
      const rowIds = new Set();
      rows.forEach((row, i) => {
        if (!plain(row)) return;
        const p = `${path}.rows[${i}]`;
        for (const id of ids) if (!Object.hasOwn(row, id)) error(`${p}.${id}`, 'TABLE_ROWS', `행에 열 ${id}의 값이 없습니다. 비어 있으면 null이나 빈 문자열을 쓰세요.`);
        for (const k of Object.keys(row)) if (k !== 'id' && !ids.has(k)) error(`${p}.${k}`, 'TABLE_ROWS', `열로 정의되지 않은 키입니다: ${k}`);
        if (typeof row.id === 'string') { if (rowIds.has(row.id)) error(p + '.id', 'TABLE_ROWS', `행 id가 겹칩니다: ${row.id}`); rowIds.add(row.id); }
      });
      const state = n.state ?? (rows.length ? 'ready' : 'empty');
      if (['ready', 'partial'].includes(state) && rows.length === 0) error(path + '.rows', 'STATE_DATA', `${state} 상태에는 행이 1개 이상 필요합니다.`);
      if (state === 'empty' && rows.length) error(path + '.rows', 'TABLE_ROWS', 'empty 상태에는 행을 둘 수 없습니다. 행을 지우거나 state를 ready로 하세요.');
      if (['loading', 'error'].includes(state) && rows.length) error(path + '.rows', 'TABLE_ROWS', `${state} 상태에서는 행이 화면에 나오지 않습니다. 보이지 않는 콘텐츠를 두지 마세요(행을 지우거나 state를 ready로).`);
      if (Object.hasOwn(n, 'message') && state !== 'error') error(path + '.message', 'VARIANT_REQUIRES', 'message는 state가 error일 때만 사용합니다.');
    }
    if (t === 'calendar' && A(n.events) && Number.isInteger(n.year) && Number.isInteger(n.month)) n.events.forEach((ev, i) => { if (plain(ev) && Number.isInteger(ev.day) && ev.day > DAYS(n.year, n.month)) error(`${path}.events[${i}].day`, 'CALENDAR_DAY', `${n.year}년 ${n.month}월에는 ${ev.day}일이 없습니다.`); });
    if (t === 'calendar' && Number.isInteger(n.today) && Number.isInteger(n.year) && Number.isInteger(n.month) && n.today > DAYS(n.year, n.month)) error(path + '.today', 'CALENDAR_DAY', `${n.year}년 ${n.month}월에는 ${n.today}일이 없습니다.`);
    if (t === 'master-detail' && A(n.items) && Number.isInteger(n.selected) && n.selected >= n.items.length) error(path + '.selected', 'SELECTED_RANGE', 'selected가 items 범위를 벗어났습니다.');
    if (t === 'filter-bar' && A(n.filters) && Number.isInteger(n.selected) && n.selected >= n.filters.length) error(path + '.selected', 'SELECTED_RANGE', 'selected가 filters 범위를 벗어났습니다.');
    if (t === 'stepper' && A(n.steps) && Number.isInteger(n.current) && n.current > n.steps.length) error(path + '.current', 'STEPPER_RANGE', 'current가 steps 범위를 벗어났습니다.');
    if (t === 'pagination' && Number.isInteger(n.pages) && Number.isInteger(n.current) && n.current > n.pages) error(path + '.current', 'PAGINATION_RANGE', 'current가 pages보다 클 수 없습니다.');
    if (t === 'toc' && anchors.size < 2) error(path, 'TOC_EMPTY', '목차는 anchor가 있는 section이 2개 이상 있어야 합니다.');
    if (t === 'form' && A(n.fields)) n.fields.forEach((f, i) => {
      if (!plain(f)) return;
      const p = `${path}.fields[${i}]`;
      if (fieldIds.has(f.id)) error(p + '.id', 'DUPLICATE_ID', '페이지의 필드 id는 중복될 수 없습니다.');
      fieldIds.add(f.id);
      const needs = ['select', 'radio'].includes(f.type);
      if (needs && (!A(f.options) || f.options.length < 2)) error(p + '.options', 'SELECT_OPTIONS', `${f.type}은 선택지 2개 이상이 필요합니다.`);
      if (!needs && Object.hasOwn(f, 'options')) error(p + '.options', 'FIELD_OPTIONS', 'options는 select·radio 전용입니다.');
    });
  }
  if (plain(input.tree) && input.tree.type !== 'page') error('$.tree.type', 'ROOT', '루트는 page여야 합니다.');
  node(input.tree, '$.tree', null, 1, []);
  for (const ref of componentRefs) for (const id of ref.value.trim().split(/\s+/).filter(Boolean)) {
    if (!componentDomIds.has(`ctl-id-${id}`)) errors.push({path: ref.path, code: 'ARIA_REFERENCE', message: `ARIA ${ref.field}가 페이지에 없는 컴포넌트 id "${id}"를 가리킵니다.`, hint: '같은 Blueprint에 존재하는 컴포넌트 id를 참조하거나 해당 참조를 지우세요.'});
  }

  if (plain(input.tree) && Array.isArray(input.tree.children)) {
    const c = input.tree.children;
    if (c[0]?.type !== 'page-header' || c.filter(n => n?.type === 'page-header').length !== 1) error('$.tree.children', 'PAGE_HEADER', '첫 노드는 page-header이며 페이지에 하나만 있어야 합니다.');
    if (heroCount > 1) error('$.tree', 'SINGLE_HERO', '히어로는 페이지당 하나입니다.');
    c.forEach((n, i) => { if (n?.type === 'hero' && i !== 1) error(`$.tree.children[${i}]`, 'HERO_POSITION', '히어로는 page-header 바로 다음에만 올 수 있습니다.'); });
    const pt = Object.hasOwn(pageTypes, input.pageType) ? pageTypes[input.pageType] : null;
    if (pt) {
      // The 2.7 page renderer replaces a bound metric marker with its purpose.
      // Only a real, top-level business table is a listing-table witness; a
      // normal metric, an unknown/orphan marker, or a shell purpose is not.
      // Keep all other page-type constraints and the full render validation.
      const purposeTable = input.catalogVersion === '2.7.0' && input.pageType === 'listing'
        && Array.isArray(input.materials?.purposes) && c.some(n => {
          const match = n?.type === 'metric' && n.value === '0' && typeof n.label === 'string'
            ? /^platform-purpose-(0|[1-9]\d*)$/.exec(n.label) : null;
          if (!match) return false;
          const p = input.materials.purposes[Number(match[1])];
          return plain(p) && ['purpose:table.business', 'purpose:table.inventory-adjustment'].includes(p.id) && p.placement === undefined;
        });
      for (const groupOf of pt.require) if (!groupOf.some(x => types.has(x) || (x === 'table' && purposeTable))) error('$.tree', 'PAGE_REQUIRE', `${pt.label} 페이지에는 ${groupOf.join(' · ')} 중 하나 이상이 필요합니다.`);
      for (const x of pt.forbid ?? []) if (types.has(x)) error(firstSeen[x], 'PAGE_FORBID', `${pt.label} 페이지에는 ${x}를 둘 수 없습니다.`);
      if (pt.allow) c.forEach((n, i) => { if (n && !pt.allow.includes(n.type)) error(`$.tree.children[${i}].type`, 'PAGE_ALLOW', `${pt.label} 페이지의 허용 부품: ${pt.allow.join(', ')}`); });
      if (pt.maxChildren && c.length > pt.maxChildren) error('$.tree.children', 'PAGE_MAX', `${pt.label} 페이지는 최상위 노드 ${pt.maxChildren}개 이하입니다.`);
      if (pt.second && c[1]?.type !== pt.second) error('$.tree.children[1]', 'PAGE_SECOND', `${pt.label} 페이지의 두 번째 노드는 ${pt.second}여야 합니다.`);
      if (pt.secondKinds && c[1]?.type === pt.second && !pt.secondKinds.includes(c[1].kind)) error('$.tree.children[1].kind', 'PAGE_SECOND', `허용 kind: ${pt.secondKinds.join(', ')}`);
      if (axes.shell.includes(input.shell) && !pt.shells.includes(input.shell)) error('$.shell', 'PAGE_SHELL', `${pt.label} 페이지의 허용 셸: ${pt.shells.join(', ')}`);
      if (pt.widths && axes.width.includes(input.width) && !pt.widths.includes(input.width)) error('$.width', 'PAGE_WIDTH', `${pt.label} 페이지의 허용 폭: ${pt.widths.join(', ')}`);
    }
  }
  // 2.5.0: 직접 작성한 Blueprint에도 변형 결과 계약을 적용한다. 오류 등급(V06)은 노드 검사가 이미 냈고, 여기서는 경고·진단(info)만 모은다. 거부하지 않는다.
  if (expr && plain(input.tree)) for (const w of assessBlueprintContracts(input.tree)) if (w.severity !== 'error') warnings.push({path: w.path, code: w.code, severity: w.severity, contract: w.id, message: `${w.id} · ${w.message}`});
  return {valid: errors.length === 0, errors, warnings};
}
