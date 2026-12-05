import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleComponents, assembleDesign, compileBlueprint, validateBlueprint} from '../src/service/index.mjs';
import {getPurposeFamily} from '../src/platform/families/index.mjs';

const VISUAL = 'family:quiet';

function blueprintWith(id) {
  const source = assembleDesign({
    purpose: 'work-dashboard',
    candidates: 1,
    content: {title: '운영', kpis: [{label: '기본', value: '0'}, {label: '보조', value: '0'}]},
  }, {include: ['blueprint']});
  assert.equal(source.ok, true, JSON.stringify(source.errors));

  const blueprint = structuredClone(source.value.candidates[0].value.blueprint);
  const family = getPurposeFamily(id);
  assert.ok(family, `${id} is registered`);
  const content = structuredClone(family.example.content);
  if (id === 'purpose:form.settings') {
    content.sections[0].title = 'BLUEPRINT_SETTING_SECTION';
    content.sections[0].fields[0].label = 'BLUEPRINT_SETTING_FIELD';
    content.sections[0].fields[0].value = 'BLUEPRINT_SETTING_VALUE';
  } else if (id === 'purpose:form.filter') {
    content.label = 'BLUEPRINT_FILTER_LABEL';
    content.fields[0].label = 'BLUEPRINT_FILTER_FIELD';
    content.fields[0].options[0].label = 'BLUEPRINT_FILTER_OPTION';
  }
  blueprint.materials.purposes = [0, 1].map(index => ({
    id,
    uid: `purpose-form-${index}`,
    visual: VISUAL,
    variant: structuredClone(family.example.variant),
    props: structuredClone(family.example.props),
    content: structuredClone(content),
  }));
  const grid = blueprint.tree.children.find(node => node.type === 'grid');
  grid.columns = 'two';
  grid.children = [0, 1].map(index => ({type: 'metric', label: `platform-purpose-${index}`, value: '0'}));
  return blueprint;
}

function compile(blueprint) {
  return compileBlueprint(blueprint, {include: ['html', 'css', 'tokens', 'manifest']});
}

for (const [id, markers] of [
  ['purpose:form.settings', ['BLUEPRINT_SETTING_SECTION', 'BLUEPRINT_SETTING_FIELD', 'BLUEPRINT_SETTING_VALUE']],
  ['purpose:form.filter', ['BLUEPRINT_FILTER_LABEL', 'BLUEPRINT_FILTER_FIELD', 'BLUEPRINT_FILTER_OPTION']],
]) {
  test(`${id} structured input renders in its Blueprint slots and survives JSON round-trip`, () => {
    const blueprint = blueprintWith(id);
    const first = compile(blueprint);
    assert.equal(first.ok, true, `${id}: ${JSON.stringify(first.errors)}`);

    const html = first.value.html;
    assert.equal((html.match(new RegExp(`data-purpose="${id.slice('purpose:'.length)}"`, 'g')) ?? []).length, 2);
    assert.doesNotMatch(html, /platform-purpose-[01]/);
    for (const marker of markers) assert.ok(html.split(marker).length - 1 >= 2, `${marker} renders in both slots`);

    const roundtrip = compile(JSON.parse(JSON.stringify(blueprint)));
    assert.deepEqual(roundtrip, first, `${id} HTML, CSS, tokens, and manifest remain deterministic`);
  });
}

test('2.7.0 form content rejects unknown fields, unsupported selections, and excess generic nesting', () => {
  const settings = blueprintWith('purpose:form.settings');
  settings.materials.purposes[0].content.sections[0].fields[0].onFocus = 'alert(1)';
  const badField = compile(settings);
  assert.equal(badField.ok, false);
  assert.match(JSON.stringify(badField.errors), /UNKNOWN_KEY|ONE_OF/);

  const filter = blueprintWith('purpose:form.filter');
  filter.materials.purposes[0].content.fields[0].options[0].selected = true;
  const badOption = compile(filter);
  assert.equal(badOption.ok, false);

  const selection = blueprintWith('purpose:form.settings');
  selection.materials.purposes[0].variant.layout = 'compact';
  const badSelection = compile(selection);
  assert.equal(badSelection.ok, false);

  const unrendered = blueprintWith('purpose:form.settings');
  unrendered.materials.purposes[0].content.sections[0].fields[0].disabled = true;
  assert.equal(compile(unrendered).ok, false, 'settings fields do not accept disabled when their renderer ignores it');

  const wrongInputOnlyField = blueprintWith('purpose:form.settings');
  wrongInputOnlyField.materials.purposes[0].content.sections[1].fields[0].kind = 'email';
  assert.equal(compile(wrongInputOnlyField).ok, false, 'select fields do not accept input-only kind');

  const wrongSelectOnlyField = blueprintWith('purpose:form.settings');
  wrongSelectOnlyField.materials.purposes[0].content.sections[0].fields[0].options = [{value: 'a', label: 'A'}, {value: 'b', label: 'B'}];
  assert.equal(compile(wrongSelectOnlyField).ok, false, 'input fields do not accept ignored options');

  const generic = blueprintWith('purpose:card.kpi');
  generic.materials.purposes[0].content = {label: '중첩', value: '1', nested: {one: {two: {three: '값'}}}};
  const excessiveDepth = compile(generic);
  assert.equal(excessiveDepth.ok, false);
});

test('2.7.0 rejects malformed purpose forms at the fields the author can fix', () => {
  const settings = blueprintWith('purpose:form.settings');
  settings.materials.purposes[0].content.sections[0].fields[0].kind = 'date';
  settings.materials.purposes[1].content.action = [];
  const settingsVerdict = validateBlueprint(settings);
  assert.equal(settingsVerdict.ok, false);
  assert.deepEqual(settingsVerdict.errors.map(({code, path}) => [code, path]), [
    ['ENUM', '$.materials.purposes[0].content.sections[0].fields[0].kind'],
    ['STRING', '$.materials.purposes[1].content.action'],
    ['URL', '$.materials.purposes[1].content.action'],
  ]);

  const filter = blueprintWith('purpose:form.filter');
  delete filter.materials.purposes[0].content.fields;
  const filterVerdict = validateBlueprint(filter);
  assert.equal(filterVerdict.ok, false);
  assert.deepEqual(filterVerdict.errors.map(({code, path}) => [code, path]), [
    ['REQUIRED', '$.materials.purposes[0].content.fields'],
  ]);

  filter.catalogVersion = '2.6.0';
  const legacyVerdict = validateBlueprint(filter);
  assert.equal(legacyVerdict.ok, false);
  assert.deepEqual(legacyVerdict.errors.map(({code, path}) => [code, path]), [
    ['ONE_OF', '$.materials.purposes[0]'],
    ['VERSION_FIELD', '$.materials'],
  ]);
});

test('settings multiline input renders as textarea in direct assembly and Blueprint round-trip', () => {
  const family = getPurposeFamily('purpose:form.settings');
  const content = structuredClone(family.example.content);
  content.sections = [{title: '메모', fields: [{type: 'input', kind: 'multiline', label: '설명', value: '여러 줄'}]}];
  const direct = assembleComponents({context: 'settings', items: [{purpose: family.id, visual: VISUAL, ...family.example, content}]});
  assert.equal(direct.ok, true, JSON.stringify(direct.errors));
  assert.match(direct.value.html, /<textarea[^>]*>여러 줄<\/textarea>/);

  const blueprint = blueprintWith(family.id);
  blueprint.materials.purposes[0].content = content;
  blueprint.materials.purposes[1].content = content;
  const first = compile(blueprint);
  assert.equal(first.ok, true, JSON.stringify(first.errors));
  assert.equal((first.value.html.match(/<textarea\b/g) ?? []).length, 2);
  assert.deepEqual(compile(JSON.parse(JSON.stringify(blueprint))), first);

  for (const kind of ['date', 'datetime-local', 'month', 'week', 'time', 'tel', 'url']) {
    const unsupported = blueprintWith(family.id);
    unsupported.materials.purposes[0].content.sections[0].fields[0].kind = kind;
    assert.equal(compile(unsupported).ok, false, `${kind} is outside the input-control contract`);
  }
});

test('settings and filter forms preserve supported actions and reject unsupported URLs before rendering', () => {
  for (const id of ['purpose:form.settings', 'purpose:form.filter']) {
    const allowed = blueprintWith(id);
    allowed.materials.purposes.forEach(purpose => { purpose.content.action = 'https://example.com/save'; });
    const compiled = compile(allowed);
    assert.equal(compiled.ok, true, JSON.stringify(compiled.errors));
    assert.equal((compiled.value.html.match(/action="https:\/\/example\.com\/save"/g) ?? []).length, 2);

    const direct = assembleComponents({context: id.endsWith('settings') ? 'settings' : 'dashboard', items: [{purpose: id, visual: VISUAL, ...getPurposeFamily(id).example, content: {...getPurposeFamily(id).example.content, action: 'https://example.com/save'}}]});
    assert.equal(direct.ok, true, JSON.stringify(direct.errors));
    assert.match(direct.value.html, /action="https:\/\/example\.com\/save"/);

    const rejected = blueprintWith(id);
    rejected.materials.purposes.forEach(purpose => { purpose.content.action = 'ftp://example.invalid/archive'; });
    assert.equal(compile(rejected).ok, false, `${id} rejects ftp before emitting HTML`);

    const rejectedDirect = assembleComponents({context: id.endsWith('settings') ? 'settings' : 'dashboard', items: [{purpose: id, visual: VISUAL, ...getPurposeFamily(id).example, content: {...getPurposeFamily(id).example.content, action: 'ftp://example.invalid/archive'}}]});
    assert.equal(rejectedDirect.ok, false, `${id} rejects ftp in direct assembly`);
  }
});

test('settings and filter Blueprint actions map declared section anchors to rendered section ids', () => {
  for (const id of ['purpose:form.settings', 'purpose:form.filter']) {
    const blueprint = blueprintWith(id);
    blueprint.materials.purposes.forEach(purpose => { purpose.content.action = '#form-result'; });
    blueprint.tree.children.push({
      type: 'section', anchor: 'form-result', title: '결과',
      children: [{type: 'metric', label: '결과 수', value: '1'}],
    });

    const compiled = compile(blueprint);
    assert.equal(compiled.ok, true, `${id}: ${JSON.stringify(compiled.errors)}`);
    assert.equal((compiled.value.html.match(/id="s-form-result"/g) ?? []).length, 1);
    assert.equal((compiled.value.html.match(/action="#s-form-result"/g) ?? []).length, 2);

    const family = getPurposeFamily(id);
    const direct = assembleComponents({
      context: id.endsWith('settings') ? 'settings' : 'dashboard',
      items: [{purpose: id, visual: VISUAL, ...family.example, content: {...family.example.content, action: '#form-result'}}],
    });
    assert.equal(direct.ok, true, JSON.stringify(direct.errors));
    assert.match(direct.value.html, /action="#form-result"/, 'direct assembly keeps the host document target');

    const main = blueprintWith(id);
    main.materials.purposes.forEach(purpose => { purpose.content.action = '#main'; });
    assert.equal(compile(main).value.html.match(/action="#main"/g)?.length, 2);

    const defaultAction = blueprintWith(id);
    defaultAction.materials.purposes.forEach(purpose => { delete purpose.content.action; });
    assert.equal(compile(defaultAction).value.html.match(/action="#"/g)?.length, 2);

    const absolute = blueprintWith(id);
    absolute.materials.purposes.forEach(purpose => { purpose.content.action = 'https://example.com/save?a=1&b=2'; });
    assert.equal(compile(absolute).value.html.match(/action="https:\/\/example\.com\/save\?a=1&amp;b=2"/g)?.length, 2);

    const missing = blueprintWith(id);
    missing.materials.purposes.forEach(purpose => { purpose.content.action = '#missing-section'; });
    assert.equal(compile(missing).ok, false, 'Blueprint still rejects undeclared section anchors');
  }
});
