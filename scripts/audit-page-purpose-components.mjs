#!/usr/bin/env node
// Opt-in coverage audit: registration, planner, HTML and byte replay are separate evidence.
import {PURPOSE_FAMILIES} from '../src/platform/families/index.mjs';
import {PURPOSES, normalizePageRequest, planPage} from '../src/platform/page-content.mjs';
import {platformEnv} from '../src/platform/compile.mjs';
import {PATTERNS} from '../src/profiles/data.mjs';
import {templates} from '../src/catalog/index.mjs';
import {assembleDesign, compileBlueprint} from '../src/service/index.mjs';

const INCLUDE = ['standalone', 'css', 'blueprint'];
const patterns = [
  ...Object.entries(PURPOSES).flatMap(([purpose, def]) => def.patterns.map(pattern => ({purpose, pattern}))),
  ...['mobile-navigation', 'mobile-form'].map(pattern => ({purpose: 'work-dashboard', pattern, domainContext: 'mobile-app'})),
];
const hasNode = (node, predicate) => Boolean(node && (predicate(node) || (node.children ?? []).some(child => hasNode(child, predicate))));
const diagnostic = errors => (errors ?? []).map(({code, path, message}) => ({code, path, message}));
const routeOf = (pattern, slot) => ({...pattern, slot: slot ?? null});
const unique = values => [...new Set(values)];

function requestsFor(family) {
  return patterns.flatMap(route => {
    const pattern = PATTERNS[route.pattern], pageType = templates[pattern.template].pageType;
    if (!family.contexts.includes('any') && !family.contexts.includes(pageType)) return [];
    return [undefined, ...pattern.slots.map(slot => slot.id)].map(slot => {
      const {variant, props, content} = structuredClone(family.example);
      return {
        route: routeOf(route, slot),
        request: {...route, candidates: 1, components: [{purpose: family.id, variant, props, content, ...(slot === undefined ? {} : {slot})}]},
      };
    });
  });
}
function planRoute(request, env) {
  const normalized = normalizePageRequest(request);
  if (normalized.diagnostics.length) return {ok: false, errors: diagnostic(normalized.diagnostics)};
  const result = planPage(normalized.intent, env);
  if (!result.plan) return {ok: false, errors: diagnostic(result.diagnostics)};
  const marked = result.plan.slots.some(slot => slot.nodes.some(node => hasNode(node, n => n.$component === 0)));
  return {ok: marked, errors: marked ? [] : [{code: 'AUDIT_MARKER_MISSING', message: 'Requested component was not placed'}]};
}
function executeRoute(request, family) {
  const result = assembleDesign(request, {include: INCLUDE});
  if (!result.ok) return {ok: false, stage: 'assembly', errors: diagnostic(result.errors), blocked: diagnostic(result.warnings)};
  const value = result.value.candidates[0]?.value;
  const materialIndex = value?.blueprint?.materials?.purposes?.findIndex(p => p.id === family.id) ?? -1;
  const marked = materialIndex >= 0 && hasNode(value.blueprint.tree, n => n.type === 'metric' && n.label === 'platform-purpose-' + materialIndex);
  const rendered = typeof value?.standalone === 'string' && value.standalone.includes('data-purpose="' + family.id.slice('purpose:'.length) + '"');
  if (!marked || !rendered) return {ok: false, stage: 'render', marked, rendered, errors: [{code: 'AUDIT_RENDER_MISSING', message: 'Requested material, marker or rendered component is absent'}]};
  const replay = compileBlueprint(JSON.parse(JSON.stringify(value.blueprint)), {include: ['html', 'css']});
  const replayed = replay.ok && replay.value.html === value.standalone && replay.value.css === value.css;
  return {ok: replayed, stage: replayed ? 'complete' : 'replay', marked, rendered, replayed, errors: replay.ok ? (replayed ? [] : [{code: 'AUDIT_REPLAY_MISMATCH', message: 'Recompiled HTML or CSS differs'}]) : diagnostic(replay.errors)};
}
function safe(run, stage) {
  try { return run(); } catch (error) { return {ok: false, stage, errors: [{code: 'AUDIT_EXCEPTION', message: String(error?.message ?? error)}]}; }
}

const args = process.argv.slice(2);
const flags = new Set(['--strict', '--plan-only', '--all-routes']);
const unknown = args.filter(arg => arg.startsWith('--') && !flags.has(arg));
const filters = args.filter(arg => !arg.startsWith('--'));
if (unknown.length || filters.length > 1) throw new Error('Usage: node scripts/audit-page-purpose-components.mjs [purpose:id|group] [--plan-only] [--all-routes] [--strict]');
const filter = filters[0], planOnly = args.includes('--plan-only'), allRoutes = args.includes('--all-routes');
const families = PURPOSE_FAMILIES.filter(f => !filter || f.id === filter || f.group === filter);
if (!families.length) throw new Error('Unknown purpose family or group: ' + filter);
const env = platformEnv(), rows = [];
for (const family of families) {
  const attempts = requestsFor(family);
  const routes = attempts.map(({route, request}) => ({...route, plan: safe(() => planRoute(request, env), 'plan')}));
  let successful = false;
  if (!planOnly) for (const [index, route] of routes.entries()) {
    if (!route.plan.ok || (successful && !allRoutes)) continue;
    route.execution = safe(() => executeRoute(attempts[index].request, family), 'assembly');
    successful ||= route.execution.ok;
  }
  const planned = routes.some(route => route.plan.ok);
  const stage = !attempts.length ? 'no-compatible-pattern' : !planned ? 'placement-blocked' : planOnly ? 'planned-only' : successful ? 'verified' : 'execution-blocked';
  rows.push({
    id: family.id, group: family.group, contexts: family.contexts, parents: family.parents,
    planned, verified: planOnly ? null : successful, stage,
    plannedRoutes: routes.filter(route => route.plan.ok).length,
    executedRoutes: routes.filter(route => route.execution).length,
    verifiedRoutes: routes.filter(route => route.execution?.ok).length,
    errorCodes: unique(routes.flatMap(route => [...(route.plan.errors ?? []), ...(route.execution?.errors ?? [])].map(error => error.code))),
    routes,
  });
}
const byGroup = Object.fromEntries(unique(rows.map(row => row.group)).map(group => {
  const items = rows.filter(row => row.group === group);
  return [group, {tested: items.length, planned: items.filter(row => row.planned).length, verified: planOnly ? null : items.filter(row => row.verified).length}];
}));
const planned = rows.filter(row => row.planned).length, verified = rows.filter(row => row.verified).length;
console.log(JSON.stringify({
  registered: PURPOSE_FAMILIES.length, tested: rows.length, mode: planOnly ? 'plan-only' : allRoutes ? 'all-routes' : 'first-verified-route',
  planned, verified: planOnly ? null : verified, placementBlocked: rows.length - planned,
  executionBlocked: planOnly ? null : planned - verified, byGroup, rows,
}, null, 2));
if (args.includes('--strict') && ((planOnly ? planned : verified) !== rows.length || (!planOnly && allRoutes && rows.some(row => row.routes.some(route => route.execution && !route.execution.ok))))) process.exitCode = 1;
