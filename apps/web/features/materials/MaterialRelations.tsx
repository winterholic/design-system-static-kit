import Link from 'next/link';
import {material} from '@/features/platform/platform.server';
import {studioForChartPreset} from '@/features/platform/chart-handoff.mjs';
import {slotMaterialHref} from './related-materials.mjs';
import styles from './materials.module.css';

type Slot={name:string;label?:string;required:boolean;min:number;max:number;accepts:string[]};
/** Show only registered contract edges. Chart presets are not platform recommendMaterials anchors. */
export function MaterialRelations({id,kind}:{id:string;kind:'layout'|'chart-preset'}) {
  const record=material(id);
  if(!record)return null;
  if(kind==='layout'){
    const slots=Array.isArray(record.slots)?record.slots as Slot[]:[];
    return <section className={styles.relatedPanel} data-testid="layout-relations" aria-label="레이아웃 슬롯 관계"><h2 className="section-title">레이아웃 슬롯별 재료</h2><p>등록된 슬롯의 허용 종류와 수량입니다. 실제 배치 성공 여부는 전체 조립에서 검사합니다.</p><details><summary>슬롯 계약 {slots.length}개 보기</summary><ul className={styles.contractSlots}>{slots.map(slot=><li key={slot.name} data-slot={slot.name} data-min={slot.min} data-max={slot.max}><strong>{slot.label??slot.name} ({slot.name})</strong><p>{slot.required?'필수':'선택'} · {slot.min}~{slot.max}개</p><div className={styles.relatedNav}>{slot.accepts.map(id=>{const href=slotMaterialHref(id);return href?<Link key={id} href={href} prefetch={false} data-accept={id}>{id}</Link>:<code key={id} data-accept={id}>{id}</code>;})}</div></li>)}</ul></details></section>;
  }
  const tokens=Array.isArray(record.tokens)?record.tokens.filter((token):token is string=>typeof token==='string'):[];
  return <section className={styles.relatedPanel} data-testid="chart-relations" aria-label="차트 색상 계약"><h2 className="section-title">차트 토큰과 조립</h2><p>독립 프리셋은 고정된 예시 스타일로 렌더됩니다. 팔레트와 서브토큰 조합은 Studio에서 실제 조립으로 확인하세요.</p><details><summary>등록 토큰 {tokens.length}개 보기</summary><ul className={styles.contractSlots}>{tokens.map(token=><li key={token} data-token={token}><code>{token}</code></li>)}</ul></details><div className={styles.relatedNav}><Link href="/materials/palettes" prefetch={false}>팔레트와 서브토큰 비교</Link><Link href={studioForChartPreset(id)} prefetch={false}>이 차트로 Studio 조립 시험</Link></div></section>;
}
