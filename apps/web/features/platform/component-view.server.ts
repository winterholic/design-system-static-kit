import 'server-only';
import {assembleComponents} from './platform.server';
import type {PurposeFamily} from './types';
import {evaluatePurposeStudioHandoff} from './purpose-handoff.mjs';

export {contentOf, contextOf, cqHref, readCQ, requestFor, VISUALS, type CQ} from './component-view-state';
export {evaluatePurposeStudioHandoff};
export {resolvePurposeStudioHandoffDisplay} from './purpose-handoff-display.server.mjs';
import {requestFor, VISUALS, type CQ} from './component-view-state';

export type Probe = {ok: true} | {ok: false; reason: string};
export function probe(fam: PurposeFamily, cq: CQ, patch: Partial<CQ> | ((c: CQ) => CQ)): Probe {
  const next = typeof patch === 'function' ? patch(cq) : {...cq, ...patch};
  const r = assembleComponents(requestFor(fam, next));
  return r.ok ? {ok: true} : {ok: false, reason: r.errors.map(e => e.message).join(' ')};
}

/** 현재 선택이 거부되면 허용되는 가장 가까운 선택으로 조정하고, 무엇을 왜 바꿨는지 돌려준다. */
export function adjust(fam: PurposeFamily, cq: CQ): {cq: CQ; notes: string[]} {
  const notes: string[] = [];
  let cur = cq;
  for (let i = 0; i < 6; i++) {
    const r = assembleComponents(requestFor(fam, cur));
    if (r.ok) return {cq: cur, notes};
    const why = r.errors.map(e => e.message).join(' ');
    const tries: [string, CQ][] = [
      ...Object.keys(fam.props).filter(a => cur.props[a] !== fam.defaults[a]).map(a => [`${a}=${cur.props[a]}`, {...cur, props: {...cur.props, [a]: fam.defaults[a]}}] as [string, CQ]),
      ...Object.keys(fam.variants).filter(a => cur.variant[a] !== fam.defaults[a]).map(a => [`${a}=${cur.variant[a]}`, {...cur, variant: {...cur.variant, [a]: fam.defaults[a]}}] as [string, CQ]),
      ...VISUALS.filter(v => v !== cur.visual).map(v => [`시각 패밀리 ${cur.visual}`, {...cur, visual: v}] as [string, CQ]),
    ];
    const hit = tries.find(([, c]) => assembleComponents(requestFor(fam, c)).ok);
    if (!hit) return {cq: cur, notes};
    notes.push(`${hit[0]}는 함께 쓸 수 없어 자동으로 조정했습니다: ${why}`);
    cur = hit[1];
  }
  return {cq: cur, notes};
}
