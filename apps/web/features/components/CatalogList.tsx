'use client';

import {useEffect, useMemo, useState, type FormEvent} from 'react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {CATALOG_CATEGORIES, KIND_LABELS, classificationLabels, filterCatalogMaterials, readCatalogQuery, readCatalogKind} from './catalog-model.mjs';
import {CategoryTabs} from './CategoryTabs';
import {catalogPresentation, CATEGORY_DESCRIPTIONS} from './catalog-presentation.mjs';
import {createCatalogPayloadCache} from './catalog-payload-cache.mjs';
import {studioForChartPreset} from '../platform/chart-handoff.mjs';
import styles from './components.module.css';

type Material = {
  id: string; kind: string; category: string; label: string; purpose: string; contexts: string[]; tags: string[];
  previewUrl: string | null; previewUrlsByFamily: Record<string, string>; variantsCount: number; statesCount: number;
  qualityStatus: 'implemented' | 'verified'; relatedCategories: string[]; url: string;
};
type Chunk = {category: string; itemCount: number; page: number; pages: number; materials: Material[]};
const EMPTY_ROWS: Material[] = [];
type Props = {category: string; q: string; page: number; family: string; kind: string; kindOptions: {id:string;label:string}[]; counts: Record<string, number>; familyOptions: {id: string; label: string}[]};

export function CatalogList({category: initialCategory, q: initialQ, page: initialPage, family: initialFamily, kind:initialKind, kindOptions, counts, familyOptions}: Props) {
  // Catalog metadata is fixed for this build. Query changes affect only static
  // client-side chunks; native history integrates with Next's search params.
  const params = useSearchParams();
  const {category, q, page} = params ? readCatalogQuery(params) : {category: initialCategory, q: initialQ, page: initialPage};
  const family = params ? params.get('family') ?? 'family:soft' : initialFamily;
  const kind = params ? readCatalogKind(params, kindOptions) : initialKind;
  const indexedSearch = !!(q || kind);
  const requestKey = JSON.stringify([category, q, page, kind]);
  const [result, setResult] = useState<{key: string; rows: Material[]; total: number; pages: number; page: number | null; error: string} | null>(null);
  const current = result?.key === requestKey ? result : null;
  const rows = current?.rows ?? EMPTY_ROWS;
  const total = current?.total ?? 0;
  const pages = current?.pages ?? 1;
  const loadedPage = current?.page ?? null;
  const loading = !current;
  const error = current?.error ?? '';
  const [searchValue, setSearchValue] = useState(q);
  const [payloadCache] = useState(() => createCatalogPayloadCache());
  const categoryCount = counts[category] ?? 0;
  const activeFamily = familyOptions.some(option => option.id === family) ? family : 'family:soft';

  useEffect(() => setSearchValue(q), [q]);
  useEffect(() => {
    const controller = new AbortController();
    const categoryPages = Math.max(1, Math.ceil(categoryCount / 24));
    const requestedPage = indexedSearch ? page : Math.min(page, categoryPages);
    const source = indexedSearch
      ? payloadCache.read('/search-index.json', () => fetch('/search-index.json', {signal: controller.signal}).then(r => {
          if (!r.ok) throw new Error('검색 색인을 불러오지 못했습니다.');
          return r.json();
        }), controller.signal).then((materials: Material[]) => {
          const found = filterCatalogMaterials(materials, {category, q, kind});
          const pages = Math.max(1, Math.ceil(found.length / 24));
          return {materials: found, itemCount: found.length, page: Math.min(requestedPage, pages), pages} as Chunk;
        })
      : payloadCache.read(`/catalog-chunks/${category}-${requestedPage}.json`, () => fetch(`/catalog-chunks/${category}-${requestedPage}.json`, {signal: controller.signal}).then(r => {
          if (!r.ok) throw new Error('카테고리 청크를 불러오지 못했습니다.');
          return r.json() as Promise<Chunk>;
        }), controller.signal) as Promise<Chunk>;
    source.then(chunk => {
      if (controller.signal.aborted) return;
      const start = (chunk.page - 1) * 24;
      const materials = indexedSearch ? chunk.materials.slice(start, start + 24) : chunk.materials;
      setResult({key: requestKey, rows: materials, total: chunk.itemCount, pages: chunk.pages, page: chunk.page, error: ''});
    }).catch(reason => {
      if (controller.signal.aborted || reason.name === 'AbortError') return;
      setResult({key: requestKey, rows: EMPTY_ROWS, total: 0, pages: 1, page: null, error: reason.message ?? '카탈로그를 불러오지 못했습니다.'});
    });
    return () => controller.abort();
  }, [category, q, page, kind, indexedSearch, categoryCount, payloadCache, requestKey]);

  const categoryLabel = CATALOG_CATEGORIES.find(item => item.id === category)?.label ?? '전체';
  const route = (next: {category?: string; q?: string; page?: number; family?: string; kind?: string}) => {
    const params = new URLSearchParams();
    const nextCategory = next.category ?? category;
    const nextQuery = next.q ?? q;
    const nextPage = next.page ?? 1;
    const nextFamily = next.family ?? activeFamily;
    if (nextCategory !== 'all') params.set('category', nextCategory);
    if (nextQuery) params.set('q', nextQuery);
    const nextKind = next.kind ?? kind;
    if (nextKind) params.set('kind', nextKind);
    if (nextPage > 1) params.set('page', String(nextPage));
    if (nextFamily !== 'family:soft') params.set('family', nextFamily);
    const search = params.toString();
    const href = search ? `/components?${search}` : '/components';
    if (href !== window.location.pathname + window.location.search) window.history.pushState(null, '', href);
  };
  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    route({q: searchValue.trim(), page: 1});
  };
  const changeFamily = (value: string) => route({family: value, page});

  // Search input and loading/status changes must not rebuild the SVG card tree.
  // Category, committed rows and visual family remain the exact display inputs.
  const cards = useMemo(() => (
    <ul className={styles.catalogGrid}>
          {rows.map(material => {
            const hasFamilyPreviews = Object.keys(material.previewUrlsByFamily ?? {}).length > 0;
            const preview = hasFamilyPreviews ? material.previewUrlsByFamily[activeFamily] : material.previewUrl;
            const related = classificationLabels(material);
            return <li className={styles.catalogCard} data-presentation={catalogPresentation(material, category)} key={material.id}>
              <Link className={styles.catalogCardLink} href={material.url || '/materials'} prefetch={false}>
                {preview ? <div className={styles.catalogPreview} data-preview="static"><img src={preview} alt={`${material.label} ${activeFamily} 대표 렌더`} loading="lazy" decoding="async" /></div>
                  : <div className={styles.catalogPreviewUnavailable} data-preview="unavailable">{hasFamilyPreviews ? '이 패밀리의 미리보기 없음' : '사전 생성 미리보기 없음'}</div>}
                <div className={styles.catalogCardBody}>
                  <p className={styles.catalogKind}>{KIND_LABELS[material.kind as keyof typeof KIND_LABELS] ?? material.kind}</p>
                  <h3>{material.label}</h3>
                  <p className={styles.catalogPurpose}>{material.purpose}</p>
                  <p className={styles.catalogStats}>변형 {material.variantsCount} · 지원 상태 {material.statesCount}</p>
                  <p className={styles.catalogQuality}>{material.qualityStatus === 'verified' ? '검증됨' : '구현됨'}</p>
                  <p className={styles.catalogRelated} aria-label="관련 카테고리">{related.join(' · ')}</p>
                  <span className={styles.detailLink}>상세 보기 <span aria-hidden="true">→</span></span>
                </div>
              </Link>
              {material.kind === 'chart-preset' ? <Link href={studioForChartPreset(material.id)} prefetch={false} className={styles.detailLink}>Studio에서 조립 시험</Link> : null}
            </li>;
          })}
        </ul>
  ), [rows, category, activeFamily]);

  return (
    <section className={styles.catalog} data-first-page-pending={loading && category === 'all' && !indexedSearch && page === 1 ? 'true' : undefined}>
      <form className={styles.catalogToolbar} role="search" aria-label="컴포넌트 전체 검색" onSubmit={submitSearch}>
        <label className={styles.barField}>
          <span>전체 재료 검색</span>
          <input type="search" aria-label="검색" value={searchValue} onChange={event => setSearchValue(event.target.value)} placeholder="이름, 목적, 태그" autoComplete="off" enterKeyHint="search" maxLength={80} />
        </label>
        <button className={styles.searchButton} type="submit">검색</button>
        <label className={styles.barField}>
          <span>시각 패밀리</span>
          <select aria-label="시각 패밀리" value={activeFamily} onChange={event => changeFamily(event.target.value)}>
            {familyOptions.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
        </label>
        <label className={styles.barField}><span>재료 종류</span><select aria-label="재료 종류 필터" value={kind} onChange={event=>route({kind:event.target.value,category:'all'})}><option value="">모든 재료</option>{kindOptions.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
      </form>
      <div className={styles.catalogWorkspace}>
      <CategoryTabs selected={category} counts={counts} onSelect={value => route({category: value, q: '', kind:'', page: 1})} />
      <div className={styles.catalogContent} id="catalog-panel" role="tabpanel" aria-labelledby={`catalog-tab-${category}`} data-testid="components-list" aria-busy={loading} data-loaded-page={loadedPage ?? undefined}>
        <div className={styles.catalogHeading}>
          <h2>{indexedSearch ? '검색 결과' : categoryLabel}</h2>
          <p className={styles.count} data-testid="components-count" data-total={total} role="status" aria-live="polite">{loading ? '불러오는 중…' : `${total}개 재료`}</p>
        </div>
        <p className={styles.catalogDescription}>{indexedSearch ? '전체 재료에서 검색한 결과입니다. 각 항목에서 실제 렌더와 상세 명세를 확인할 수 있습니다.' : CATEGORY_DESCRIPTIONS[category as keyof typeof CATEGORY_DESCRIPTIONS]}</p>
        {error ? <p role="alert">{error}</p> : null}
        {!loading && !error && rows.length === 0 ? <div className={styles.empty}>
          <p>{indexedSearch ? '검색 결과가 없습니다.' : `${categoryLabel} 재료가 아직 없습니다.`}</p>
          {indexedSearch ? <p>전체 재료 색인에서 이름, 목적, 태그를 검색합니다.</p> : <p>레지스트리에 재료가 등록되면 이 카테고리에 자동으로 표시됩니다.</p>}
        </div> : null}
        {cards}
        {pages > 1 && loadedPage !== null ? <nav className={styles.pager} aria-label="쪽 이동">
          <button type="button" onClick={() => route({page: loadedPage - 1})} disabled={loadedPage <= 1}>이전</button>
          <span>{loadedPage} / {pages}</span>
          <button type="button" onClick={() => route({page: loadedPage + 1})} disabled={loadedPage >= pages}>다음</button>
        </nav> : null}
      </div>
      </div>
    </section>
  );
}
