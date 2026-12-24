import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import * as service from '../src/service/index.mjs';
import {listCatalog, getSchema, getComponentSpec, validateBlueprint, compileBlueprint, explainDecisions, catalogSnapshot, CATALOG_KINDS, CONTRACT_VERSION, HINTS, DEFAULT_HINT} from '../src/service/index.mjs';
import {CATALOG_VERSION, createBlueprint, rules, nodeTypes, templateList, themes, palettes, axisBans, pageTypes, blueprintSchema} from '../src/catalog.mjs';
import {setTheme, setAppearance} from '../src/edit/index.mjs';
import {validateBlueprint as coreValidate} from '../src/validate.mjs';

const root = resolve(import.meta.dirname, '..');
const diagnosticFields = e => { for (const k of ['code', 'path', 'message', 'hint']) assert.ok(typeof e[k] === 'string' && e[k].length > 0, `${k} missing in ${JSON.stringify(e)}`); assert.match(e.code, /^[A-Z][A-Z0-9_]*$/); assert.match(e.path, /^\$/); };
const envelope = r => {
  assert.equal(r.catalogVersion, CATALOG_VERSION); assert.equal(r.contractVersion, CONTRACT_VERSION);
  assert.ok(Array.isArray(r.warnings)); r.warnings.forEach(diagnosticFields);
  if (r.ok) { assert.deepEqual(Object.keys(r), ['ok', 'value', 'warnings', 'catalogVersion', 'contractVersion']); }
  else { assert.deepEqual(Object.keys(r), ['ok', 'errors', 'warnings', 'catalogVersion', 'contractVersion']); assert.ok(r.errors.length > 0); r.errors.forEach(diagnosticFields); }
  JSON.stringify(r);
  return r;
};
const deepFrozenAnywhere = x => x !== null && typeof x === 'object' && (Object.isFrozen(x) || Object.values(x).some(deepFrozenAnywhere));

test('registered color matches use the exact palette roles and reject ambiguous requests', () => {
  const result = envelope(service.proposeSubtokenSets({palette: 'palette:acid-green'}));
  assert.equal(result.ok, true);
  assert.equal(result.value.palette.id, 'palette:acid-green');
  assert.equal(result.value.candidates.length + result.value.rejected.length, 25);
  const standard = result.value.candidates.find(candidate => candidate.set === 'subtoken-set:standard');
  const assembly = service.assembleDesign({purpose: 'saas-landing', palette: 'palette:acid-green', subtokenSet: standard.set, mode: 'light', candidates: 1}, {include: ['tokens']});
  assert.equal(assembly.ok, true);
  assert.equal(standard.modes.light.vars['--kit-info'], assembly.value.candidates[0].value.tokens['--kit-info']);
  for (const args of [{palette: 'palette:not-registered'}, {palette: 'type-system:editorial'}, {palette: 'palette:acid-green', seeds: ['#010101', '#AABBCC', '#334455']}, {palette: 'palette:acid-green', mode: 'auto'}]) {
    assert.equal(envelope(service.proposeSubtokenSets(args)).ok, false);
  }
});

test('the service exposes the declared platform APIs, including the read-only typography and selected Foundation specimen APIs, and nothing else callable', () => {
  const fns = Object.entries(service).filter(([, v]) => typeof v === 'function').map(([k]) => k).sort();
  assert.deepEqual(fns, ['applyEdit', 'assembleAgentRun', 'assembleBlueprint', 'assembleCivicLearningWorkspace', 'assembleComponentContext', 'assembleComponents', 'assembleDesign', 'assembleExpressionWorkspace', 'assembleExternalStudy', 'assembleFoundationSpecimen', 'assembleLayoutSpecimen', 'assembleNativeStudy', 'assembleServiceTopology', 'assembleSpatial', 'assembleTimeline', 'assembleTradeWorkspace', 'assembleVisualStudy', 'assembleWorkspaceBoard', 'assembleWorkspaceSpecimen', 'catalogSnapshot', 'checkCompatibility', 'compileBlueprint', 'diagnostic', 'explainDecisions', 'getColorTokens', 'getComponentSpec', 'getMaterial', 'getPaletteMetadata', 'getPlatformMaterial', 'getSchema', 'getSubtokenColorDetail', 'getTypePresets', 'getTypographySpecimen', 'hintFor', 'listCatalog', 'listEditOps', 'listMaterials', 'listNativeStudies', 'listPlatformMaterials', 'listWorkspaceSpecimens', 'proposeSubtokenSets', 'queryMaterials', 'recommendMaterials', 'renderChartPreset', 'validateBlueprint', 'withHint']); // 선택 색 상세 조회는 목록·제안 응답과 분리한다
  assert.equal(CONTRACT_VERSION, '1.3.0');
});

test('the selected Foundation specimen public service is standalone, strictly bounded and replayable', () => {
  assert.equal(service.FOUNDATION_SPECIMEN_SCHEMA, 'dsk-foundation-specimen/1');
  for (const material of ['spacing:comfortable', 'icon:area-action']) for (const mode of ['light', 'dark']) {
    const request = {schema: service.FOUNDATION_SPECIMEN_SCHEMA, material, mode};
    const result = envelope(service.assembleFoundationSpecimen(request));
    assert.equal(result.ok, true, material + ':' + mode);
    assert.deepEqual(result.value.request, request);
    assert.deepEqual(Object.keys(result.value.files).sort(), ['index.html', 'manifest.json', 'request.json', 'tokens.css', 'tokens.json']);
    const files = result.value.files, manifest = JSON.parse(files['manifest.json']);
    assert.equal(manifest.scope, 'standalone-foundation-specimen');
    assert.equal(manifest.material, material);
    assert.equal(manifest.mode, mode);
    assert.equal(Object.hasOwn(files, 'blueprint.json'), false, 'not a normal page Blueprint');
    assert.deepEqual(envelope(service.assembleFoundationSpecimen(JSON.parse(files['request.json']))), result);
  }
  const good = {schema: service.FOUNDATION_SPECIMEN_SCHEMA, material: 'spacing:comfortable', mode: 'light'};
  for (const bad of [null, {...good, schema:'unknown'}, {...good, material:'not-registered'}, {...good, mode:'auto'}, {...good, html:'<script>'}, {...good, blueprint:{}}]) {
    const result = envelope(service.assembleFoundationSpecimen(bad));
    assert.equal(result.ok, false);
    assert.equal(Object.hasOwn(result,'value'), false, 'refused specimen has no files');
  }
  // This is a declared package-only specimen operation, not a new public REST/MCP capability.
  for (const path of ['apps/web/lib/api/operations.mjs', 'apps/web/lib/api/mcp.mjs']) {
    assert.doesNotMatch(readFileSync(resolve(root,path),'utf8'), /assembleFoundationSpecimen|assemble_foundation_specimen/);
  }
});

test('every function returns the same envelope for success and for failure, carrying catalogVersion and contractVersion', () => {
  const bp = createBlueprint('saas-landing'), bad = {...bp, theme: 'nope'};
  for (const r of [listCatalog({kind: 'themes'}), getSchema({target: 'chrome'}), getComponentSpec({type: 'hero'}), validateBlueprint(bp), compileBlueprint(bp, {include: ['manifest']}), explainDecisions({blueprint: bp})]) assert.equal(envelope(r).ok, true);
  for (const r of [listCatalog({kind: 'x'}), getSchema({target: 'x'}), getComponentSpec({type: 'x'}), validateBlueprint(bad), compileBlueprint(bad), explainDecisions({blueprint: bad}), explainDecisions({})]) assert.equal(envelope(r).ok, false);
});

test('functions never throw on hostile input: they answer ok:false with a structured error', () => {
  const cyc = {}; cyc.self = cyc;
  const inputs = [undefined, null, 0, 'x', [], cyc, {__proto__: null}, () => 1, Symbol.iterator.description, {kind: 5}, {type: {}}, {target: []}, 1n];
  for (const input of inputs) {
    for (const fn of [listCatalog, getSchema, getComponentSpec, validateBlueprint, compileBlueprint, explainDecisions, service.listMaterials, service.getMaterial, service.getColorTokens, service.getTypePresets, service.assembleAgentRun, service.assembleCivicLearningWorkspace, service.assembleExpressionWorkspace, service.assembleExternalStudy, service.assembleFoundationSpecimen, service.assembleNativeStudy, service.listNativeStudies, service.assembleServiceTopology, service.assembleSpatial, service.assembleTimeline, service.assembleTradeWorkspace, service.assembleVisualStudy, service.assembleWorkspaceSpecimen, service.assembleWorkspaceBoard]) {
      let r; assert.doesNotThrow(() => { r = fn(input); }, `${fn.name}(${typeof input})`);
      envelope(r);
    }
  }
  assert.equal(validateBlueprint(createBlueprint('login'), 5).errors[0].code, 'BAD_REQUEST');
  assert.equal(compileBlueprint(createBlueprint('login'), {include: ['nope']}).errors[0].path, '$args.opts.include');
});

test('listCatalog: partial queries by kind, filter, query, fields and paging; never the whole catalog', () => {
  assert.deepEqual([...CATALOG_KINDS].sort(), ['axes', 'axisBans', 'components', 'concepts', 'icons', 'layoutSlots', 'pageTypes', 'palettes', 'recipes', 'rules', 'templates', 'themes']);
  const all = listCatalog({kind: 'templates', limit: 200}).value;
  assert.equal(all.total, templateList.length); assert.equal(all.items.length, templateList.length); assert.equal(all.nextCursor, null);
  assert.deepEqual(Object.keys(all.items[0]), ['id', 'label', 'pageType', 'theme', 'layoutSlotCount', 'recipe']);
  assert.deepEqual(all.items.map(t => t.id), templateList.map(t => t.id), 'catalog declaration order');
  // filter
  const landing = listCatalog({kind: 'templates', filter: {pageType: 'landing'}, limit: 200}).value;
  assert.ok(landing.total > 5 && landing.total < templateList.length && landing.items.every(t => t.pageType === 'landing'));
  assert.equal(landing.total, templateList.filter(t => t.pageType === 'landing').length);
  // fields: identifier always included, requested fields in the answer
  const slim = listCatalog({kind: 'palettes', filter: {family: 'blue'}, fields: ['colors'], limit: 3}).value;
  assert.deepEqual(Object.keys(slim.items[0]), ['id', 'colors']); assert.ok(slim.items.length === 3 && slim.total > 3);
  assert.deepEqual(Object.keys(listCatalog({kind: 'components', fields: ['optional']}).value.items[0]), ['type', 'optional']);
  // query: whitespace-separated AND over id/label/name
  const q = listCatalog({kind: 'templates', query: 'SaaS  landing'}).value;
  assert.ok(q.items.some(t => t.id === 'saas-landing')); assert.ok(q.items.every(t => /saas/i.test(t.id + t.label) && /landing/i.test(t.id + t.label)), 'every word must match (AND)');
  assert.equal(listCatalog({kind: 'templates', query: 'SAAS-LANDING'}).value.items[0].id, 'saas-landing', 'case-insensitive');
  assert.equal(listCatalog({kind: 'templates', query: 'zzzz-no-match'}).value.total, 0);
  // paging walks every row exactly once
  const seen = []; let cursor;
  for (let i = 0; i < 20; i++) { const p = listCatalog({kind: 'palettes', limit: 200, cursor}).value; seen.push(...p.items.map(x => x.id)); if (!(cursor = p.nextCursor)) break; }
  assert.deepEqual(seen, Object.keys(palettes)); assert.equal(new Set(seen).size, seen.length);
  // layoutSlots needs a template
  const slots = listCatalog({kind: 'layoutSlots', filter: {template: 'saas-landing'}}).value;
  assert.ok(slots.items.some(s => s.id === 'hero' && s.optionIds.includes('product')));
  assert.equal(listCatalog({kind: 'layoutSlots'}).errors[0].path, '$args.filter.template');
  // the default page of a big kind is much smaller than the catalog
  assert.ok(JSON.stringify(listCatalog({kind: 'palettes'})).length < 20_000);
  assert.ok(JSON.stringify(listCatalog({kind: 'palettes', limit: 200})).length < JSON.stringify(catalogSnapshot()).length / 10);
});

test('listCatalog: wrong arguments are named, with a hint that says what is allowed', () => {
  const cases = [
    [{kind: 'nope'}, 'UNKNOWN_KIND', '$args.kind'], [{}, 'UNKNOWN_KIND', '$args.kind'],
    [{kind: 'templates', filter: {colour: 'x'}}, 'BAD_REQUEST', '$args.filter.colour'], [{kind: 'templates', filter: {theme: 'nope'}}, 'UNKNOWN_THEME', '$args.filter.theme'],
    [{kind: 'recipes', filter: {template: 'nope'}}, 'UNKNOWN_TEMPLATE', '$args.filter.template'], [{kind: 'axisBans', filter: {axis: 'nope'}}, 'UNKNOWN_AXIS', '$args.filter.axis'],
    [{kind: 'templates', fields: ['secret']}, 'BAD_REQUEST', '$args.fields[0]'], [{kind: 'templates', fields: []}, 'BAD_REQUEST', '$args.fields'],
    [{kind: 'templates', limit: 0}, 'BAD_REQUEST', '$args.limit'], [{kind: 'templates', limit: 201}, 'BAD_REQUEST', '$args.limit'], [{kind: 'templates', limit: 1.5}, 'BAD_REQUEST', '$args.limit'],
    [{kind: 'templates', cursor: 'abc'}, 'BAD_REQUEST', '$args.cursor'], [{kind: 'templates', query: 5}, 'BAD_REQUEST', '$args.query'], [{kind: 'templates', extra: 1}, 'BAD_REQUEST', '$args.extra'],
  ];
  for (const [q, code, path] of cases) { const r = envelope(listCatalog(q)); assert.equal(r.errors[0].code, code, JSON.stringify(q)); assert.equal(r.errors[0].path, path, JSON.stringify(q)); }
  assert.match(listCatalog({kind: 'nope'}).errors[0].hint, /templates/);
  assert.match(listCatalog({kind: 'templates', fields: ['secret']}).errors[0].hint, /pageType/);
});

test('getSchema: blueprint, component, chrome, diagnostic and edit-ops, with partial blueprint schemas and the runtime-rules note', () => {
  const full = getSchema({target: 'blueprint'}).value;
  const {$defs, properties, required, ...rest} = blueprintSchema();
  assert.deepEqual({...full, 'x-runtimeRules': undefined}, {...rest, $defs, properties, required, 'x-runtimeRules': undefined}, 'blueprint = blueprintSchema()');
  assert.ok(full['x-runtimeRules'].some(x => /^R09: AXIS_BAN/.test(x)));
  assert.ok(full['x-runtimeRules'].some(x => /^R21:/.test(x)) && full['x-runtimeRules'].some(x => /^R22:/.test(x)));
  assert.equal(full['x-runtimeRules'].length, rules.length + 2);
  const part = getSchema({target: 'blueprint', fields: ['theme', 'mode']}).value;
  assert.deepEqual(Object.keys(part.properties), ['theme', 'mode']); assert.deepEqual(part.required, ['theme', 'mode']); assert.equal(part.$defs, undefined);
  assert.ok(JSON.stringify(part).length < 5_000 && JSON.stringify(full).length > 50_000);
  const withTree = getSchema({target: 'blueprint', fields: ['tree']}).value;
  assert.ok(withTree.$defs.page && withTree.$defs.hero);
  const hero = getSchema({target: 'component', type: 'hero'}).value;
  assert.equal(hero.properties.type.const, 'hero'); assert.ok(hero.properties.variant && hero.required.includes('title'));
  assert.deepEqual(Object.keys(getSchema({target: 'component', type: 'hero', fields: ['variant']}).value.properties), ['variant']);
  assert.ok(getSchema({target: 'chrome'}).value.properties.nav);
  const diag = getSchema({target: 'diagnostic'}).value; assert.deepEqual(diag.required, ['code', 'path', 'message', 'hint']);
  assert.ok(getSchema({target: 'edit-ops'}).value.items.properties.op.enum.includes('setTheme'));
  for (const [q, code, path] of [[{target: 'component'}, 'BAD_REQUEST', '$args.type'], [{target: 'component', type: 'nope'}, 'UNKNOWN_COMPONENT', '$args.type'], [{target: 'blueprint', type: 'hero'}, 'BAD_REQUEST', '$args.type'],
    [{target: 'blueprint', fields: ['nope']}, 'BAD_REQUEST', '$args.fields[0]'], [{target: 'diagnostic', fields: ['x']}, 'BAD_REQUEST', '$args.fields'], [{}, 'BAD_REQUEST', '$args.target']]) {
    const r = envelope(getSchema(q)); assert.equal(r.errors[0].code, code); assert.equal(r.errors[0].path, path);
  }
  // 반환값을 고쳐도 카탈로그나 다음 응답이 달라지지 않는다
  full.properties.theme.enum.length = 0; assert.ok(getSchema({target: 'blueprint'}).value.properties.theme.enum.length > 10);
});

test('getComponentSpec: spec for every component, derived only from the catalog, with partial field selection', () => {
  for (const type of nodeTypes) {
    const r = envelope(getComponentSpec({type})); assert.equal(r.ok, true, type);
    assert.deepEqual(Object.keys(r.value), ['type', 'label', 'group', 'fields', 'required', 'optional', 'children', 'example', 'pageTypes', 'rules']);
    assert.equal(r.value.type, type); assert.ok(r.value.required.includes('type'));
  }
  const hero = getComponentSpec({type: 'hero'}).value;
  assert.equal(hero.children, null); assert.deepEqual(hero.pageTypes.requiredBy, ['landing']); assert.ok(hero.pageTypes.forbiddenIn.includes('dashboard'));
  assert.ok(hero.rules.includes('C15') && hero.rules.includes('V01'));
  const section = getComponentSpec({type: 'section'}).value;
  assert.ok(section.children.allowed.includes('card') && section.children.min === 1 && section.children.max === 12);
  assert.deepEqual(Object.keys(getComponentSpec({type: 'hero', fields: ['rules', 'label']}).value), ['type', 'label', 'rules']);
  for (const [q, code, path] of [[{type: 'nope'}, 'UNKNOWN_COMPONENT', '$args.type'], [{}, 'BAD_REQUEST', '$args.type'], [{type: 'hero', fields: ['colour']}, 'BAD_REQUEST', '$args.fields[0]'], [{type: 'hero', fields: 'rules'}, 'BAD_REQUEST', '$args.fields']]) {
    const r = envelope(getComponentSpec(q)); assert.equal(r.errors[0].code, code); assert.equal(r.errors[0].path, path);
  }
  // 빠진 페이지 유형 계약(error 유형은 forbid 대신 allow)에도 던지지 않는다
  assert.equal(getComponentSpec({type: 'empty-state'}).ok, true);
});

test('results are fresh, unfrozen, JSON-serializable objects (the catalog itself is deeply frozen)', () => {
  const bp = createBlueprint('saas-landing');
  for (const r of [listCatalog({kind: 'themes', fields: ['defaults', 'forbid', 'variants']}), listCatalog({kind: 'layoutSlots', filter: {template: 'saas-landing'}, fields: ['options']}), listCatalog({kind: 'axes', fields: ['descriptions']}), getSchema({target: 'blueprint'}),
    getSchema({target: 'chrome'}), getComponentSpec({type: 'hero'}), compileBlueprint(bp), explainDecisions({blueprint: bp}, {level: 'full'})]) {
    assert.equal(deepFrozenAnywhere(r), false); assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
  }
  assert.equal(deepFrozenAnywhere(catalogSnapshot()), false);
  assert.ok(Object.isFrozen(themes.workspace), 'precondition: catalog objects are frozen');
});

test('same input, same output (no time, randomness or hidden state)', () => {
  const bp = createBlueprint('pricing-page');
  for (const call of [() => listCatalog({kind: 'palettes', limit: 20}), () => getSchema({target: 'blueprint'}), () => validateBlueprint(bp), () => compileBlueprint(bp), () => explainDecisions({blueprint: bp}, {level: 'full'})]) assert.deepEqual(call(), call());
});

test('validateBlueprint: valid documents pass; the input is never modified', () => {
  for (const t of templateList) {
    const bp = createBlueprint(t.id), before = JSON.stringify(bp);
    const r = validateBlueprint(bp); assert.deepEqual(r.value, {valid: true}, t.id); assert.equal(JSON.stringify(bp), before);
  }
});

test('validateBlueprint: errors are the validator\'s own, in the same order, with hint, rule and fix added', () => {
  const bp = createBlueprint('saas-landing'); bp.elevation = 'glow'; bp.mode = 'light'; bp.tree.children[1].style = 'x'; bp.theme = 'civic';
  const core = coreValidate(bp).errors, r = validateBlueprint(bp);
  assert.equal(r.ok, false); assert.deepEqual(r.errors.map(({code, path, message}) => ({code, path, message})), core.map(({code, path, message}) => ({code, path, message})));
  r.errors.forEach(diagnosticFields);
  const ban = r.errors.find(e => e.code === 'AXIS_BAN'), forbid = r.errors.find(e => e.code === 'THEME_FORBID'), unknown = r.errors.find(e => e.code === 'UNKNOWN_KEY');
  assert.deepEqual(ban.fix, {elevation: 'soft'}); assert.equal(ban.rule, 'X05');
  assert.deepEqual(forbid.fix, {elevation: themes.civic.defaults.elevation}); assert.equal(forbid.rule, 'R10');
  assert.equal(unknown.rule, 'R01'); assert.equal(unknown.hint, HINTS.UNKNOWN_KEY); assert.equal(unknown.fix, undefined);
  // 모든 금지 조합의 fix는 카탈로그의 fix와 같다 (메시지 문장을 파싱하지 않는다)
  for (const b of axisBans) assert.ok(b.fix && Object.keys(b.fix).length);
});

test('validateBlueprint: opts.catalogVersion pins the expected version', () => {
  const bp = createBlueprint('login');
  assert.equal(validateBlueprint(bp, {catalogVersion: CATALOG_VERSION}).ok, true);
  const unsupported = validateBlueprint(bp, {catalogVersion: '9.9.9'}); assert.equal(unsupported.errors[0].code, 'UNSUPPORTED_VERSION'); assert.match(unsupported.errors[0].hint, new RegExp(CATALOG_VERSION));
  const mismatch = validateBlueprint(bp, {catalogVersion: '2.3.0'}); assert.equal(mismatch.errors[0].code, 'CATALOG_VERSION'); assert.equal(mismatch.errors[0].path, '$.catalogVersion');
  assert.equal(validateBlueprint(bp, {nope: 1}).errors[0].path, '$args.opts.nope');
});

test('size, JSON and shape failures come back as structured errors too', () => {
  const huge = {...createBlueprint('login'), name: 'x'.repeat(300_000)};
  assert.equal(validateBlueprint(huge).errors[0].code, 'SIZE');
  const cyc = {}; cyc.cyc = cyc; assert.equal(validateBlueprint(cyc).errors[0].code, 'JSON');
  assert.equal(validateBlueprint([]).errors[0].code, 'OBJECT'); assert.equal(validateBlueprint(undefined).errors[0].code, 'OBJECT');
  const v1 = {...createBlueprint('login'), version: '1.0'}; assert.ok(validateBlueprint(v1).errors.some(e => e.code === 'VERSION' && e.hint));
});

test('one code→hint table: the edit layer and the service answer with the same hint for the same code (D1)', () => {
  const doc = createBlueprint('saas-landing');
  const keep = setTheme(doc, {theme: 'console', axes: 'keep'}); assert.equal(keep.ok, true);
  const edit = setAppearance(keep.doc, {axes: {radius: 'bubble'}});
  assert.equal(edit.ok, false, 'precondition: the edit is refused by the validator');
  const serviceErrors = validateBlueprint({...keep.doc, radius: 'bubble'}).errors;
  const shared = edit.errors.filter(e => serviceErrors.some(s => s.code === e.code));
  assert.ok(shared.some(e => e.code === 'THEME_FORBID'), 'both layers saw THEME_FORBID');
  for (const e of shared) assert.equal(e.hint, serviceErrors.find(s => s.code === e.code).hint, e.code);
  for (const e of [...edit.errors, ...serviceErrors]) assert.equal(e.hint, HINTS[e.code] ?? DEFAULT_HINT);
  // edit/ops.mjs does not keep a table of its own
  assert.doesNotMatch(readFileSync(resolve(root, 'src/edit/ops.mjs'), 'utf8'), /const HINTS|DEFAULT_HINT =/);
});

test('the code table covers every code the validator and compiler can emit and every rule code, with no empty hint', () => {
  const sources = ['src/validate.mjs', 'src/compiler.mjs', 'src/composition.mjs'].map(f => readFileSync(resolve(root, f), 'utf8')).join('\n');
  const emitted = new Set([...sources.matchAll(/error\([^)]*?'([A-Z][A-Z_]{2,})'/g)].map(m => m[1]));
  assert.ok(emitted.size > 50, 'validator codes found: ' + emitted.size);
  for (const code of emitted) assert.ok(Object.hasOwn(HINTS, code), `${code} has no hint`);
  for (const r of rules) for (const code of r.codes) if (!['audit', 'check'].includes(code)) assert.ok(Object.hasOwn(HINTS, code), `rule ${r.id} code ${code} has no hint`);
  for (const code of ['BAD_REQUEST', 'UNKNOWN_KIND', 'UNKNOWN_TEMPLATE', 'UNKNOWN_THEME', 'UNKNOWN_PALETTE', 'UNKNOWN_COMPONENT', 'UNKNOWN_AXIS', 'CONTRAST_GATE', 'UNSUPPORTED_VERSION', 'INTERNAL']) assert.ok(HINTS[code], code);
  for (const [code, hint] of Object.entries(HINTS)) { assert.match(code, /^[A-Z][A-Z0-9_]*$/); assert.ok(typeof hint === 'string' && hint.length > 8, code); }
});

test('catalogSnapshot() serializes to the exact bytes of site/v1/catalog.json', () => {
  const file = readFileSync(resolve(root, 'site/v1/catalog.json'), 'utf8');
  assert.equal(JSON.stringify(catalogSnapshot(), null, 2) + '\n', file);
});

test('compat: the catalog counts the service reports match the catalog', () => {
  assert.equal(listCatalog({kind: 'themes'}).value.total, Object.keys(themes).length);
  assert.equal(listCatalog({kind: 'palettes'}).value.total, Object.keys(palettes).length);
  assert.equal(listCatalog({kind: 'components'}).value.total, nodeTypes.length);
  assert.equal(listCatalog({kind: 'pageTypes'}).value.total, Object.keys(pageTypes).length);
  assert.equal(listCatalog({kind: 'axisBans'}).value.total, axisBans.length);
  assert.equal(listCatalog({kind: 'rules'}).value.total, rules.length);
});

test('assembleLayoutSpecimen returns standard envelope and defends against hostile or invalid inputs', () => {
  const res = service.assembleLayoutSpecimen('layout:single-column', {density: 'comfortable', mode: 'light'});
  envelope(res);
  assert.equal(res.ok, true);
  assert.ok(typeof res.value.html === 'string');
  assert.ok(typeof res.value.css === 'string');
  assert.ok(Array.isArray(res.value.fills));

  const badId = service.assembleLayoutSpecimen('layout:non-existent');
  envelope(badId);
  assert.equal(badId.ok, false);
  assert.equal(badId.errors[0].code, 'UNKNOWN_LAYOUT');

  for (const input of [null, undefined, 123, '', {}, []]) {
    const hostile = service.assembleLayoutSpecimen(input);
    envelope(hostile);
    assert.equal(hostile.ok, false);
  }

  const badOpts = service.assembleLayoutSpecimen('layout:single-column', {density: 'invalid-density'});
  envelope(badOpts);
  assert.equal(badOpts.ok, false);
});

test('assembleLayoutSpecimen rejects wrong option types and applies supplied fills and width', () => {
  const badStable = service.assembleLayoutSpecimen('layout:asymmetric-grid', {stable: 'false'});
  envelope(badStable);
  assert.equal(badStable.ok, false);
  assert.equal(badStable.errors[0].code, 'BAD_REQUEST');
  assert.equal(badStable.errors[0].path, '$args.options.stable');

  const badWidth = service.assembleLayoutSpecimen('layout:asymmetric-grid', {width: {}});
  envelope(badWidth);
  assert.equal(badWidth.ok, false);
  assert.equal(badWidth.errors[0].code, 'BAD_REQUEST');
  assert.equal(badWidth.errors[0].path, '$args.options.width');

  const badWidthValue = service.assembleLayoutSpecimen('layout:asymmetric-grid', {width: 'ultra'});
  envelope(badWidthValue);
  assert.equal(badWidthValue.ok, false);
  assert.equal(badWidthValue.errors[0].code, 'BAD_REQUEST');
  assert.equal(badWidthValue.errors[0].path, '$args.options.width');

  const specimen = service.assembleLayoutSpecimen('layout:asymmetric-grid');
  const invalidFills = specimen.value.fills.map((fill, index) => index === 0 ? {...fill, slot: 'invalid'} : fill);
  const badFills = service.assembleLayoutSpecimen('layout:asymmetric-grid', {fills: invalidFills});
  envelope(badFills);
  assert.equal(badFills.ok, false);
  assert.equal(badFills.errors[0].code, 'L_SLOT_UNKNOWN');
  assert.equal(badFills.errors[0].path, '$args.options.fills[0].slot');

  const emptyFills = service.assembleLayoutSpecimen('layout:asymmetric-grid', {fills: []});
  envelope(emptyFills);
  assert.equal(emptyFills.ok, false);
  assert.equal(emptyFills.errors[0].code, 'P_REQUEST_FILLS');
  assert.equal(emptyFills.errors[0].path, '$args.options.fills');

  const validWidth = service.assembleLayoutSpecimen('layout:asymmetric-grid', {width: 'wide'});
  envelope(validWidth);
  assert.equal(validWidth.ok, true);
});

test('renderChartPreset returns standard envelope and defends against hostile or invalid inputs', async () => {
  const res = service.renderChartPreset('chart-preset:erp-quarterly-revenue');
  envelope(res);
  assert.equal(res.ok, true);
  assert.ok(typeof res.value.html === 'string');
  assert.match(res.value.html, /<figure class="kit-chart"/);

  const badId = service.renderChartPreset('chart-preset:non-existent');
  envelope(badId);
  assert.equal(badId.ok, false);
  assert.equal(badId.errors[0].code, 'UNKNOWN_CHART_PRESET');

  for (const input of [null, undefined, 123, '', {}, []]) {
    const hostile = service.renderChartPreset(input);
    envelope(hostile);
    assert.equal(hostile.ok, false);
  }

  const badData = service.renderChartPreset('chart-preset:erp-quarterly-revenue', {series: 'not-an-array'});
  envelope(badData);
  assert.equal(badData.ok, false);

  const {renderChartPreset: coreRenderChartPreset} = await import('../src/render/chart-presets.mjs');
  const raw = coreRenderChartPreset('chart-preset:erp-quarterly-revenue');
  assert.equal(typeof raw, 'string');
});

test('renderChartPreset rejects non-boolean colorRoles instead of treating strings as true', () => {
  const heatmap = service.chartPresetMaterials.find(item => /heatmap/i.test(`${item.id} ${item.label}`));
  assert.ok(heatmap, 'heatmap preset exists');
  const bad = service.renderChartPreset(heatmap.id, {}, {colorRoles: 'false'});
  envelope(bad);
  assert.equal(bad.ok, false);
  assert.equal(bad.errors[0].code, 'BAD_REQUEST');
  assert.equal(bad.errors[0].path, '$args.options.colorRoles');

  const enabled = service.renderChartPreset(heatmap.id, {}, {colorRoles: true});
  envelope(enabled);
  assert.equal(enabled.ok, true);
});

test('exposed shared inventories are deeply frozen so public consumers cannot mutate core state or compile results', () => {
  const bp = createBlueprint('saas-landing');
  const initialCss = compileBlueprint(bp).value.css;

  assert.throws(() => {
    service.RADIUS.soft = 999;
  }, /Cannot (?:assign to read only property|set property|add property)/);

  assert.throws(() => {
    service.BACKGROUNDS[0].page.background = 'MUTATED';
  }, /Cannot (?:assign to read only property|set property|add property)/);

  assert.throws(() => {
    service.chartPresetMaterials[0].label = 'MUTATED';
  }, /Cannot (?:assign to read only property|set property|add property)/);

  assert.throws(() => {
    service.LAYOUTS[0].bands[0].areas = 'MUTATED';
  }, /Cannot (?:assign to read only property|set property|add property)/);

  const afterCss = compileBlueprint(bp).value.css;
  assert.equal(afterCss, initialCss, 'compilation output is strictly deterministic and unmutated');
});

 test('agent run is a declared, versioned service with genuine envelope and replay', () => {
 const r=envelope(service.assembleAgentRun({preset:'approval',mode:'light'})); assert.equal(r.ok,true); assert.equal(r.value.envelope.version,1); assert.deepEqual(envelope(service.assembleAgentRun(r.value.envelope)).value,r.value); assert.equal(envelope(service.assembleAgentRun({preset:'missing',mode:'light'})).ok,false);
});
