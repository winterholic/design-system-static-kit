import {NextResponse} from 'next/server';
import {readState, requestOf, withQueryChoice, purposeContentReady} from '@/features/platform/assemble-state';
import {material, materials, probeDesign, purposeFamilies} from '@/features/platform/platform.server';
import {LAYOUT_PAGE_PATTERN} from '@/features/platform/material-library.mjs';
import {shortId} from '@/features/platform/labels';
import {isJsonObject} from '@/features/platform/studio-option-availability-request.mjs';

const PARAMS = new Set(['style', 'palette', 'set', 'type', 'family', 'layout', 'component', 'state', 'surface', 'motion', 'background', 'media', 'shell', 'width', 'density']);
const MATERIAL_KIND: Record<string, string> = {
  style: 'style-context', palette: 'palette', set: 'subtoken-set', type: 'type-system', family: 'family',
  layout: 'layout', component: 'base-component', state: 'state-pattern', surface: 'surface', motion: 'motion', background: 'background', media: 'media',
};

function optionValues(param: string) {
  if (param === 'shell' || param === 'width') return new Set(materials('axis-value').filter(item => item.id.startsWith(`axis-value:${param}.`)).map(item => item.id.slice(`axis-value:${param}.`.length)));
  if (param === 'density') return new Set(materials('spacing').map(item => typeof item.density === 'string' ? item.density : shortId(item.id)));
  return new Set(materials(MATERIAL_KIND[param]).map(item => shortId(item.id)));
}

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({error: '잘못된 JSON 요청입니다.'}, {status: 400}); }
  if (!isJsonObject(body)) return NextResponse.json({error: '선택지 Core 판정 요청 형식이 잘못됐습니다.'}, {status: 400});
  if (typeof body.query !== 'string' || body.query.length > 12_000 || typeof body.param !== 'string' || !PARAMS.has(body.param) || !Array.isArray(body.values) || body.values.length === 0 || body.values.length > 300 || body.values.some(value => typeof value !== 'string' || value.length === 0 || value.length > 128)) {
    return NextResponse.json({error: '선택지 Core 판정 요청 형식이 잘못됐습니다.'}, {status: 400});
  }
  const allowedValues = optionValues(body.param);
  if ((body.values as string[]).some(value => !allowedValues.has(value))) {
    return NextResponse.json({error: '선택지 Core 판정 값이 카탈로그에 없습니다.'}, {status: 400});
  }
  const purposeList = purposeFamilies();
  if (!purposeList.ok) return NextResponse.json({error: 'Core 재료 목록을 불러오지 못했습니다.'}, {status: 503});
  const query = new URLSearchParams(body.query);
  const families = purposeList.value.items;
  const state = readState(query, {
    families,
    visuals: purposeList.value.visuals.map(item => `family:${item.id}`),
    palettes: materials('palette').map(item => item.id),
    sets: materials('subtoken-set').map(item => item.id),
    types: materials('type-system').map(item => item.id),
  });
  if (!state.purpose || state.step !== 'swap' || !purposeContentReady(state)) {
    return NextResponse.json({error: 'Studio 재료 선택 단계에서만 사용할 수 있습니다.'}, {status: 400});
  }
  const results = (body.values as string[]).map(value => {
    if (body.param === 'layout' && !(value in LAYOUT_PAGE_PATTERN)) {
      const layout = material(`layout:${value}`);
      const parts = ((layout?.reuses as string[] | undefined) ?? []).join(', ') || '부분 구성';
      return {value, ok: false, reason: `${layout?.label ?? value}는 페이지 전체 패턴이 아니라 ${parts} 단위라서 조립 요청의 레이아웃(pattern)으로 고를 수 없습니다.`};
    }
    const next = withQueryChoice(state, body.param as string, value);
    const candidate = requestOf(next, 1);
    if (!candidate) return {value, ok: false, reason: '현재 Studio 요청을 만들 수 없습니다.'};
    const verdict = probeDesign(candidate, {retainOutput: true});
    return verdict.ok ? {value, ok: true} : {value, ok: false, reason: verdict.reason};
  });
  return NextResponse.json({results}, {headers: {'cache-control': 'private, no-store'}});
}
