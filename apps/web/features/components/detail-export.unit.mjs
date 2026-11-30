import test from 'node:test';
import assert from 'node:assert/strict';
import {getComponentSpec, getMaterial, getPlatformMaterial, compileBlueprint} from '@winterholic/design-system-static-kit/service';
import {exportComponentView} from '../../lib/api/preview-recipes.mjs';
import {buildStudioComponentAxes} from './detail-model.mjs';
import {startUrl, parseUrl} from '../studio/url.ts';
import {initialState, reducer} from '../studio/model.ts';
import {core, loadCore} from '../studio/core.ts';

test('Code 탭 파일은 같은 선택의 Core Blueprint 내보내기 바이트와 일치한다', () => {
  const spec = getComponentSpec({type: 'button-control', catalogVersion: '2.6.0'});
  const material = getMaterial({id: 'component:button-control'});
  assert.equal(spec.ok, true);
  assert.equal(material.ok, true);
  const view = {type: 'button-control', material: material.value, example: spec.value.example, variantIds: []};
  const selection = {appearance: 'outline', size: 'large'};
  const exported = exportComponentView(view, selection);
  assert.equal(exported.ok, true, exported.reason);
  const blueprint = JSON.parse(exported.files['blueprint.json']);
  const recompilation = compileBlueprint(blueprint, {include: ['files']});
  assert.equal(recompilation.ok, true);
  assert.deepEqual(exported.files, recompilation.value.files);
  for (const name of ['index.html', 'tokens.css', 'tokens.json', 'blueprint.json']) {
    assert.equal(exported.files[name], recompilation.value.files[name], `${name} byte equality`);
  }
});

test('family:soft의 Core shape를 Code부터 Studio 시작 URL·Blueprint·HTML까지 보존한다', async () => {
  await loadCore();
  const spec = getComponentSpec({type: 'select-control', catalogVersion: '2.6.0'});
  const material = getMaterial({id: 'component:select-control'});
  const family = getPlatformMaterial({id: 'family:soft'});
  assert.equal(spec.ok, true);
  assert.equal(material.ok, true);
  assert.equal(family.ok, true);

  const view = {
    type: 'select-control', material: material.value, example: spec.value.example, variantIds: [],
    variantGroups: Object.entries(material.value.variants).map(([name, values]) => ({name, values, defaultValue: material.value.defaults[name]})),
    playground: {base: 'base-component:select-control', defaults: {mode: 'light', density: 'comfortable'}},
  };
  const selection = {
    palette: 'palette:static-kit', subtokenSet: 'subtoken-set:standard', typeSystem: 'type-system:mkt-launch',
    visualFamily: 'family:soft', density: 'comfortable', mode: 'light',
    shape: 'soft', 'variant.mode': 'multiple', search: 'local', size: 'md', state: 'ready', maxMenuHeight: 192,
  };
  const code = exportComponentView(view, selection);
  assert.equal(code.ok, true, code.reason);
  assert.match(code.files['index.html'], /class="kit-select"[^>]*data-mode="multiple"[^>]*data-search="local"[^>]*data-size="md"[^>]*data-shape="pill"[^>]*data-state="ready"[^>]*data-menu-height="192"/);

  const omittedShape = {...selection};
  delete omittedShape.shape;
  const omittedShapeCode = exportComponentView(view, omittedShape);
  assert.equal(omittedShapeCode.ok, true, omittedShapeCode.reason);
  assert.match(omittedShapeCode.files['index.html'], /data-shape="pill"/);
  const componentAxes = buildStudioComponentAxes(view.variantGroups, omittedShape, family.value.members['base-component:select-control'].preset);
  const url = startUrl({catalogVersion: '2.6.0', component: 'select-control', componentAxes});
  const request = parseUrl(new URL(url, 'http://localhost').search).start;
  assert.equal(request.componentAxes.shape, 'pill');
  assert.equal(request.componentAxes.mode, 'multiple');
  assert.equal(request.componentAxes.search, 'local');
  assert.equal(request.componentAxes.maxMenuHeight, '192');

  let state = reducer(initialState, {type: 'boot', state: {phase: 'start', doc: null, origin: null, picked: {}, selection: [], modified: false, view: {}, notices: [], recovery: null, storage: {status: 'idle'}}});
  state = reducer(state, {type: 'edit', intent: {kind: 'start', request}, at: 1});
  const node = state.document.doc?.tree.children.find(child => child.type === 'select-control');
  assert.equal(node.shape, 'pill');
  const studio = core().service.compileBlueprint(state.document.doc, {include: ['html']});
  assert.equal(studio.ok, true);
  assert.match(studio.value.html, /class="kit-select"[^>]*data-mode="multiple"[^>]*data-search="local"[^>]*data-size="md"[^>]*data-shape="pill"[^>]*data-state="ready"[^>]*data-menu-height="192"/);
  assert.equal(state.session.error, null);
});

test('Code permits a legal standalone shape and Core rejects a caller override of a family-locked shape', () => {
  const spec = getComponentSpec({type: 'select-control', catalogVersion: '2.6.0'});
  const material = getMaterial({id: 'component:select-control'});
  const variantGroups = Object.entries(material.value.variants).map(([name, values]) => ({name, values, defaultValue: material.value.defaults[name]}));
  const view = {type: 'select-control', material: material.value, example: spec.value.example, variantIds: [], variantGroups};
  const manual = exportComponentView(view, {shape: 'square'});
  assert.equal(manual.ok, true, manual.reason);
  assert.match(manual.files['index.html'], /data-shape="square"/);

  const locked = exportComponentView({...view, playground: {base: 'base-component:select-control', defaults: {mode: 'light', density: 'comfortable'}}}, {
    palette: 'palette:static-kit', subtokenSet: 'subtoken-set:standard', typeSystem: 'type-system:mkt-launch', visualFamily: 'family:soft',
    shape: 'square', 'variant.mode': 'single', mode: 'light', search: 'none', size: 'md', state: 'ready', maxMenuHeight: 288,
  });
  assert.equal(locked.ok, false);
  assert.match(locked.reason, /shape는 family:soft가 pill로 고정합니다/);

  const familyView = {...view, playground: {base: 'base-component:select-control', defaults: {mode: 'light', density: 'comfortable'}}};
  const lockedPill = exportComponentView(familyView, {
    palette: 'palette:static-kit', subtokenSet: 'subtoken-set:standard', typeSystem: 'type-system:mkt-launch', visualFamily: 'family:soft',
    shape: 'pill', 'variant.mode': 'single', mode: 'light', search: 'none', size: 'md', state: 'ready', maxMenuHeight: 288,
  });
  assert.equal(lockedPill.ok, false);
  assert.match(lockedPill.reason, /shape는 family:soft가 pill로 고정합니다/);
});
