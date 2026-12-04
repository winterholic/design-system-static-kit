import {NextResponse} from 'next/server';
import {readState, requestOf, withQueryChoice} from '@/features/platform/assemble-state';
import {materials, probeDesign, purposeFamilies} from '@/features/platform/platform.server';

const PARAMS = new Set(['style', 'palette', 'set', 'type', 'family', 'layout', 'component', 'state', 'surface', 'motion', 'background', 'media', 'shell', 'width', 'density']);

export async function POST(request: Request) {
  let body: {query?: unknown; param?: unknown; values?: unknown};
  try { body = await request.json(); }
  catch { return NextResponse.json({error: '잘못된 JSON 요청입니다.'}, {status: 400}); }
  if (typeof body.query !== 'string' || body.query.length > 12_000 || typeof body.param !== 'string' || !PARAMS.has(body.param) || !Array.isArray(body.values) || body.values.length > 300 || body.values.some(value => typeof value !== 'string' || value.length > 128)) {
    return NextResponse.json({error: '선택지 Core 판정 요청 형식이 잘못됐습니다.'}, {status: 400});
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
  if (!state.purpose || state.domainContext !== 'erp' || state.step !== 'swap') {
    return NextResponse.json({error: 'ERP Studio 재료 선택에서만 사용할 수 있습니다.'}, {status: 400});
  }
  const results = (body.values as string[]).map(value => {
    const next = withQueryChoice(state, body.param as string, value);
    const candidate = requestOf(next, 1);
    if (!candidate) return {value, ok: false, reason: '현재 Studio 요청을 만들 수 없습니다.'};
    const verdict = probeDesign(candidate);
    return verdict.ok ? {value, ok: true} : {value, ok: false, reason: verdict.reason};
  });
  return NextResponse.json({results}, {headers: {'cache-control': 'private, no-store'}});
}
