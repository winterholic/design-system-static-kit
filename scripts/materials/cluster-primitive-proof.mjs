/** Static evidence of the selected legacy Cluster path. Measured responsive wrap
 * remains a separate browser gate: e2e/cluster-primitive-quality.spec.mjs. */
import {createHash} from 'node:crypto';
import postcss from 'postcss';
import {assembleBlueprint, compileBlueprint, getMaterial} from '../../src/service/index.mjs';
import {PATTERNS} from '../../src/profiles/index.mjs';
import {CLUSTER_PRIMITIVE_ID, CLUSTER_PATTERN, CLUSTER_KIND, CLUSTER_MODE, CLUSTER_ACTION_LABELS, CLUSTER_TAG_LABELS, clusterPrimitiveSelection, clusterPrimitiveHref, renderClusterPrimitive} from '../../apps/web/features/platform/cluster-primitive-studio.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const scope = 'selected-legacy-pattern-cluster';
const fail = reason => ({scope, ok: false, reason});

function wrapRule(css, selector) {
  let found = false;
  postcss.parse(css).walkRules(rule => {
    if (!rule.selectors.includes(selector)) return;
    const values = Object.fromEntries(rule.nodes.filter(n => n.type === 'decl').map(n => [n.prop, n.value]));
    if (values.display === 'flex' && values['flex-wrap'] === 'wrap' && values.gap) found = true;
  });
  return found;
}

export function selectedClusterPrimitiveProof(id = CLUSTER_PRIMITIVE_ID) {
  if (id !== CLUSTER_PRIMITIVE_ID) return null;
  const material = getMaterial({id});
  if (!material.ok || material.value.kind !== 'layout-primitive' || material.value.blueprint !== null) return fail('Registered legacy primitive is missing or no longer a primitive');
  const pattern = PATTERNS[CLUSTER_PATTERN.slice('pattern:'.length)];
  if (!pattern?.primitives.includes('cluster') || !CLUSTER_KIND.every(kind => pattern.slots.some(s => s.id === 'toolbar' && s.accepts.includes(kind)))) return fail('Selected registered pattern has no wrapping toolbar slot');
  const records = [];
  for (const kind of CLUSTER_KIND) for (const mode of CLUSTER_MODE) {
    const selection = {kind, mode}, rendered = renderClusterPrimitive(selection);
    if (!rendered.ok) return fail(rendered.reason);
    const labels = kind === 'actions' ? CLUSTER_ACTION_LABELS : CLUSTER_TAG_LABELS;
    const selector = kind === 'actions' ? '.kit-actions' : '.kit-tags ul';
    const slotNode = rendered.request.content.slots.toolbar[0];
    const selectedSlot = rendered.materials.pattern === CLUSTER_PATTERN && rendered.blueprint.tree.children.some(n => JSON.stringify(n) === JSON.stringify(slotNode));
    const markup = rendered.html.includes(`data-theme="${mode}"`) && rendered.html.includes(kind === 'actions' ? 'class="kit-actions" data-align="start"' : 'class="kit-tags" data-variant="chips"') && labels.every(label => rendered.html.includes(label));
    const wrapCss = wrapRule(rendered.css, selector);
    const replay = renderClusterPrimitive(selection), deterministic = replay.ok && replay.html === rendered.html && replay.css === rendered.css && JSON.stringify(replay.files) === JSON.stringify(rendered.files);
    const uri = clusterPrimitiveHref(selection), decoded = clusterPrimitiveSelection(new URL(uri, 'https://local.invalid').searchParams);
    const selectionRoundtrip = decoded?.kind === kind && decoded?.mode === mode;
    const changed = structuredClone(rendered.request), node = changed.content.slots.toolbar[0];
    if (node.type === 'actions') node.items[0].label += ' · 확인'; else node.items[0] += ' · 확인';
    const edited = assembleBlueprint(changed), compiled = edited.ok && compileBlueprint(edited.value.blueprint, {include: ['html','css']});
    const contentChanged = Boolean(compiled?.ok && compiled.value.html.includes(labels[0] + ' · 확인') && compiled.value.html !== rendered.html);
    const invalid = structuredClone(rendered.request); invalid.content.slots.toolbar[0] = {type: 'prose', text: 'not a toolbar'};
    const invalidRejected = !assembleBlueprint(invalid).ok;
    const ok = selectedSlot && markup && wrapCss && deterministic && selectionRoundtrip && contentChanged && invalidRejected;
    records.push({kind, mode, ok, selectedSlot, markup, wrapCss, deterministic, selectionRoundtrip, contentChanged, invalidRejected, items: labels.length, htmlBytes: rendered.sizes.html, cssBytes: rendered.sizes.css, outputHash: hash(rendered.html + rendered.css)});
  }
  const invalidSelection = clusterPrimitiveSelection(new URLSearchParams('kind=card&mode=light')) === null && clusterPrimitiveSelection(new URLSearchParams('kind=tags&mode=unknown')) === null && clusterPrimitiveSelection(new URLSearchParams('kind=tags&extra=1')) === null && !renderClusterPrimitive({kind:'card',mode:'light'}).ok;
  const distinctOutputs = new Set(records.map(r => r.outputHash)).size === records.length;
  return {scope, ok: records.every(r => r.ok) && invalidSelection && distinctOutputs, primitive: id, pattern: CLUSTER_PATTERN, profile:'erp', slot:'toolbar', invalidSelection, distinctOutputs, records, outputHash: hash(records.map(r => r.outputHash).join(',')), responsiveBrowserTest:'e2e/cluster-primitive-quality.spec.mjs'};
}
