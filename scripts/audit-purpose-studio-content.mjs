import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';

const root = resolve(process.argv[2] ?? '.');
const outputPath = resolve(process.argv[3] ?? '/private/tmp/purpose-studio-content-audit.json');
const baselinePath = process.argv[4] ? resolve(process.argv[4]) : null;
const baseline = baselinePath ? JSON.parse(readFileSync(baselinePath, 'utf8')) : null;
const digest = value => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
const service = await import(pathToFileURL(resolve(root, 'src/service/index.mjs')));
const stateModule = await import(pathToFileURL(resolve(root, 'apps/web/features/platform/assemble-state.ts')));
const labels = await import(pathToFileURL(resolve(root, 'apps/web/features/platform/labels.ts')));
const listed = service.listPlatformMaterials({kind: 'purpose-family', limit: 200});
if (!listed.ok) throw new Error(JSON.stringify(listed.errors));
const families = listed.value.items.map(row => service.getPlatformMaterial({id: row.id}).value);
const list = kind => service.listPlatformMaterials({kind, limit: 200}).value.items.map(x => x.id);
const registry = {
  families,
  visuals: list('family'), palettes: list('palette'), sets: list('subtoken-set'), types: list('type-system'),
};
const pagePurposes = labels.PURPOSES;
const rows = [];
for (const family of families) {
  const context = family.contexts[0] === 'any' ? 'general' : family.contexts[0];
  const detail = service.assembleComponents({context, mode: 'light', items: [{purpose: family.id, visual: 'family:soft', variant: family.example.variant, props: family.example.props, content: family.example.content}]});
  const matching = pagePurposes.filter(p => family.contexts.includes('any') || family.contexts.includes(p.context));
  const attempts = detail.ok ? (matching.length ? matching : pagePurposes).map(purpose => {
    const href = stateModule.writeState({purpose: purpose.id, step: 'compare', purposeComponent: labels.shortId(family.id), pvisual: 'soft', pvariant: family.example.variant, pprops: family.example.props, pcontent: family.example.content});
    const state = stateModule.readState(new URL(href, 'http://localhost').searchParams, registry);
    const request = stateModule.requestOf(state, 1);
    const output = (state.pcontentIssues?.length ?? 0) ? null : request ? service.assembleDesign(request) : null;
    return {purpose, href, state, request, output};
  }) : [];
  const selected = attempts.find(x => x.output?.ok);
  const candidate = selected?.output.value.candidates[0].value;
  const expected = family.example.content;
  const received = selected?.request.components[0].content ?? null;
  const contentDeepEqual = isDeepStrictEqual(expected, received);
  const before = baseline?.rows.find(row => row.id === family.id) ?? null;
  rows.push({
    id: family.id,
    typeLabels: Object.fromEntries(Object.entries(family.content).map(([field, spec]) => [field, spec.type])),
    exampleContent: expected,
    detailAccepted: detail.ok,
    detailDiagnostics: detail.ok ? [] : detail.errors.map(e => ({code: e.code, path: e.path, message: e.message})),
    studioAccepted: Boolean(selected),
    pagePurpose: selected?.purpose.id ?? null,
    studioAttempts: attempts.map(x => ({purpose: x.purpose.id, accepted: Boolean(x.output?.ok), diagnostics: x.output?.ok ? [] : (x.output?.errors ?? []).map(e => ({code: e.code, path: e.path, message: e.message}))})),
    issues: selected?.state.pcontentIssues ?? [],
    url: selected?.href ?? null,
    requestContent: received,
    contentDeepEqual,
    contentStatus: !selected ? 'no-accepted-route' : contentDeepEqual ? 'preserved' : 'mismatch',
    contentMatchesBefore: before ? isDeepStrictEqual(before.exampleContent, before.requestContent) : null,
    before: before ? {
      studioAccepted: before.studioAccepted,
      pagePurpose: before.pagePurpose,
      requestContent: before.requestContent,
      htmlSha256: before.htmlSha256,
      blueprintSha256: before.blueprintSha256,
      html: before.html,
      blueprint: before.blueprint,
    } : null,
    htmlChanged: before ? before.htmlSha256 !== (candidate ? digest(candidate.html) : null) : null,
    blueprintChanged: before ? before.blueprintSha256 !== (candidate ? digest(candidate.blueprint) : null) : null,
    html: candidate?.html ?? null,
    blueprint: candidate?.blueprint ?? null,
    standalone: candidate?.standalone ?? null,
    css: candidate?.css ?? null,
    htmlSha256: candidate ? digest(candidate.html) : null,
    blueprintSha256: candidate ? digest(candidate.blueprint) : null,
  });
}
const report = {
  schema: 'purpose-studio-content-audit/v1',
  productSha: (await import('node:child_process')).execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], {encoding: 'utf8'}).trim(),
  registered: families.length,
  studioAccepted: rows.filter(x => x.studioAccepted).length,
  studioDenied: rows.filter(x => !x.studioAccepted).length,
  baselineSha: baseline?.productSha ?? null,
  baselineStudioAccepted: baseline ? baseline.rows.filter(x => x.studioAccepted).length : null,
  newlyAccepted: rows.filter(x => x.studioAccepted && baseline && !baseline.rows.find(y => y.id === x.id)?.studioAccepted).map(x => x.id),
  deepContentMatches: rows.filter(x => x.studioAccepted && x.contentDeepEqual).length,
  deepContentMismatches: rows.filter(x => x.studioAccepted && !x.contentDeepEqual).map(x => x.id),
  noAcceptedRoute: rows.filter(x => !x.studioAccepted).map(x => x.id),
  outputChangesAmongBaselineAccepted: rows.filter(x => baseline && baseline.rows.find(y => y.id === x.id)?.studioAccepted && (x.htmlChanged || x.blueprintChanged)).map(x => ({id: x.id, htmlChanged: x.htmlChanged, blueprintChanged: x.blueprintChanged, beforeHtmlSha256: x.before.htmlSha256, afterHtmlSha256: x.htmlSha256, beforeBlueprintSha256: x.before.blueprintSha256, afterBlueprintSha256: x.blueprintSha256})),
  rows,
};
const compactRows = report.rows.map(({html, blueprint, standalone, css, before, ...row}) => {
  const changed = Boolean(row.htmlChanged || row.blueprintChanged);
  return {
    ...row,
    ...(before ? {before: {
      studioAccepted: before.studioAccepted,
      pagePurpose: before.pagePurpose,
      requestContent: before.requestContent,
      htmlSha256: before.htmlSha256,
      blueprintSha256: before.blueprintSha256,
    }} : {before: null}),
    ...(changed ? {outputSnapshots: {
      beforeHtml: before?.html ?? null,
      afterHtml: html,
      beforeBlueprint: before?.blueprint ?? null,
      afterBlueprint: blueprint,
    }} : {}),
  };
});
report.rows = compactRows;
writeFileSync(outputPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({productSha: report.productSha, baselineSha: report.baselineSha, registered: report.registered, studioAccepted: report.studioAccepted, baselineStudioAccepted: report.baselineStudioAccepted, newlyAccepted: report.newlyAccepted, studioDenied: report.studioDenied, deepContentMatches: report.deepContentMatches, deepContentMismatches: report.deepContentMismatches, noAcceptedRouteCount: report.noAcceptedRoute.length, outputChangesAmongBaselineAccepted: report.outputChangesAmongBaselineAccepted, outputPath}, null, 2));
