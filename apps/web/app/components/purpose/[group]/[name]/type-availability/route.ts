import {materials, purposeFamilies, platformReady, probeComponents} from '@/features/platform/platform.server';
import {evaluatePurposeTypeChoices} from '@/features/platform/purpose-type-availability.mjs';

export async function POST(request: Request, {params}: {params:Promise<{group:string;name:string}>}) {
  let body;
  try { body = await request.json(); } catch { return Response.json({error:'잘못된 JSON 요청입니다.'}, {status:400}); }
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.query !== 'string' || body.query.length > 64000 ||
      !Array.isArray(body.values) || !body.values.length || body.values.length > 12) return Response.json({error:'잘못된 판정 요청입니다.'}, {status:400});
  if (!platformReady()) return Response.json({error:'Core 준비 중입니다.'}, {status:503});
  const {group, name} = await params;
  const list = purposeFamilies();
  if (!list.ok) return Response.json({error:'재료 목록을 읽지 못했습니다.'}, {status:503});
  const family = list.value.items.find(f => f.id === 'purpose:' + group + '.' + name);
  if (!family) return Response.json({error:'등록되지 않은 목적 패밀리입니다.'}, {status:404});
  const registry = {visuals:list.value.visuals.map(v => 'family:' + v.id), palettes:materials('palette').map(m => m.id), sets:materials('subtoken-set').map(m => m.id), types:materials('type-system').map(m => m.id)};
  const results = evaluatePurposeTypeChoices({family, registry, query:body.query, values:body.values, probe:probeComponents});
  if (!results) return Response.json({error:'등록된 타이포 선택지가 아닙니다.'}, {status:400});
  return Response.json({results}, {headers:{'cache-control':'private, no-store'}});
}
