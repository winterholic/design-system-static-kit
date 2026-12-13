import Link from 'next/link';
import {Suspense} from 'react';
import {PageShell} from '@/shell/PageShell';
import {ExploreControls, type Options} from '@/features/explore/ExploreControls';
import {ExploreNav} from '@/features/explore/ExploreNav';
import {readExploreView, exploreViewHref, exploreGroups} from '@/features/explore/explore-workspace.mjs';
import {Thumb} from '@/features/explore/Thumb';
import {ExhibitionThumb} from '@/features/explore/ExhibitionThumb';
import {exhibitionHref, exhibitionId, exhibitionStudioHref, isResponsiveChat, responsiveChatPalette} from '@/features/explore/responsive-chat.server';
import {curatedDesigns, type Design} from '@/features/explore/designs.server';
import {filterRows, paginate, readQuery, writeQuery} from '@/features/explore/list-query';
import styles from '@/features/explore/list.module.css';
import {ButtonLink} from '@/ui';
import {PLATFORM_CASES} from '@/features/platform/cases';
import {material, platformReady, probeDesign} from '@/features/platform/platform.server';
import {renderSrc} from '@/features/platform/render-url';
import {readState, requestOf, writeState, type AssembleState} from '@/features/platform/assemble-state';
import {purposeOf, shortId} from '@/features/platform/labels';

export const metadata = {title: 'Exhibition'};

/** 맨 위 "같은 페이지, 다른 재료" 사례에 쓰는 템플릿. 같은 템플릿의 조합이 여러 개 있는 것을 고른다. */
const FEATURED_TEMPLATE = 'saas-landing';

/** 카드의 조립 요약. 사람이 읽는 말(테마, 팔레트 이름, 모드)만 쓰고 내부 값은 상세의 "구성"에 둔다. */
function Recipe({d, modeLabel}: {d: Design; modeLabel: (mode: string) => string}) {
  const revised = isResponsiveChat(d);
  const palette = revised ? responsiveChatPalette() : {label:d.paletteName, colors:d.paletteColors};
  return (
    <p className={styles.recipe}>
      <span className={styles.swatches} aria-hidden="true">{palette.colors.slice(0, 5).map(c => <i key={c} style={{background: c}} />)}</span>
      <span>{revised ? `반응형 개정판 · ${palette.label} · 모바일 앱 타이포 · ${modeLabel(d.resolvedMode)} 모드` : `테마 ${d.themeName}${d.variantLabel ? ` · ${d.variantLabel}` : ''} · ${d.paletteName} · ${modeLabel(d.resolvedMode)} 모드`}</span>
    </p>
  );
}

/** The same canonical DesignRef drives both preview and edit links. No client bundle or compile per card. */
async function ExhibitionCard({d,modeLabel,comparison=false}:{d:Design;modeLabel:(mode:string)=>string;comparison?:boolean}) {
  return <li className={`${styles.card} ${styles.exhibitionCard}`} data-design={exhibitionId(d)} data-page-type={d.pageType} data-style={d.styleId}>
    <Link href={exhibitionHref(d)} className={styles.link} prefetch={false}>
      <ExhibitionThumb design={d} title={`${d.label} (${d.themeName}) 미리보기`} />
      <h3 className={styles.title}>{comparison?d.themeName+(d.variantLabel?` · ${d.variantLabel}`:''):d.label}</h3>
      <p className={styles.meta}>{d.pageTypeLabel} · {d.styleLabel}</p>
      <Recipe d={d} modeLabel={modeLabel}/>
      {d.curationLabel?<p className={styles.badge}>여러 재료를 함께 바꾼 사례</p>:null}
    </Link>
    <div className={styles.cardActions}>
      <Link href={await exhibitionStudioHref(d)} prefetch={false} data-testid="design-studio-link" aria-label={`${d.label} · ${d.themeName} Studio 편집`}>Studio 편집</Link>
      <Link href={exploreViewHref('gallery',writeQuery({q:'',type:d.pageType,style:d.styleId,theme:'',sort:'recommended',page:1}))} prefetch={false} aria-label={`비슷한 화면: ${d.label}와 같은 유형·스타일 보기`}>비슷한 화면</Link>
    </div>
  </li>;
}

type Props = {searchParams: Promise<Record<string, string | string[] | undefined>>};
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function ExplorePage({searchParams}: Props) {
  const sp = await searchParams;
  const designs = curatedDesigns();

  // 클라이언트로 보내는 것은 필터 선택지뿐이다(디자인 목록과 카탈로그는 서버에만 있다).
  const options: Options = {
    types: [...new Map(designs.map(d => [d.pageType, d.pageTypeLabel])).entries()].map(([id, label]) => ({id, label})),
    styles: [...new Map(designs.map(d => [d.styleId, d.styleLabel])).entries()].map(([id, label]) => ({id, label})),
    themes: [...new Map(designs.map(d => [d.themeId, {id: d.themeId, name: d.themeName, styleId: d.styleId}])).values()].sort((a, b) => a.name.localeCompare(b.name, 'ko')),
  };
  const query = readQuery({get: name => first(sp[name])}, {types: options.types.map(t => t.id), styles: options.styles.map(s => s.id), themes: options.themes.map(t => t.id)});
  const found = filterRows(designs, query);
  const view = paginate(found, query.page);
  const workspace = readExploreView(first(sp.view));
  const href = (page: number) => exploreViewHref(workspace, writeQuery({...query, page}));
  const groupOverview = workspace === 'types' && !query.type || workspace === 'styles' && !query.style;
  const groups = groupOverview ? exploreGroups(designs, workspace) : [];
  const gallery = workspace !== 'cases' && !groupOverview;

  const featured = workspace === 'cases' ? designs.filter(d => d.template === FEATURED_TEMPLATE).slice(0, 4) : [];
  const modeLabel = (mode: string) => (mode === 'dark' ? '다크' : mode === 'light' ? '라이트' : '자동');

  return (
    <PageShell eyebrow="Exhibition" title="디자인 탐색" lead={`페이지 구조를 찾거나 스타일을 비교하고, Core가 컴파일한 완성 화면 ${designs.length}개에서 Studio 편집으로 이어갈 수 있습니다.`}>
      <ExploreNav active={workspace} availableCases={platformReady()} />
      <p><Link href="/studio/library" prefetch={false}>전문 디자인 백과사전 · 40개 도메인 과업 탐색</Link> · <Link href="/studio/visual-study" prefetch={false}>동일 조건 시각 언어 비교</Link></p>
      {groupOverview ? <section aria-labelledby="explore-groups" data-testid="explore-groups">
        <h2 className="section-title" id="explore-groups">{workspace === 'types' ? '어떤 화면을 만들고 싶으세요?' : '어떤 분위기를 찾으세요?'}</h2>
        <p className={styles.featuredLead}>대표 미리보기는 등록된 실제 디자인입니다. 그룹을 열면 해당 조건의 모든 사례를 볼 수 있습니다.</p>
        <ul className={styles.grid}>
          {groups.map((group: {id:string;label:string;count:number;representative:Design}) => <li key={group.id} className={styles.card} data-group={group.id} data-count={group.count}>
            <Link href={exploreViewHref(workspace, writeQuery({...query, q:'', type:workspace==='types'?group.id:'', style:workspace==='styles'?group.id:'', theme:'', page:1}))} prefetch={false} className={styles.link}>
              <ExhibitionThumb design={group.representative} title={group.label + ' 대표 디자인'} />
              <h3 className={styles.title}>{group.label}</h3><p className={styles.meta}>{group.count}개 완성 디자인 · 사례 보기</p>
            </Link>
          </li>)}
        </ul>
      </section> : null}
      {workspace === 'cases' && platformReady() ? <PlatformCases /> : null}
      {featured.length ? (
        <section aria-labelledby="explore-featured" className={styles.featured}>
          <h2 className="section-title" id="explore-featured">같은 페이지, 다른 재료로 조립한 사례</h2>
          <p className={styles.featuredLead}>{featured[0].label} 하나에 테마·팔레트·모드를 바꿔 끼운 결과입니다. 글과 구조는 같고 분위기만 다릅니다.</p>
          <ul className={styles.grid}>
            {featured.map(d=><ExhibitionCard key={d.id} d={d} modeLabel={modeLabel} comparison />)}
          </ul>
        </section>
      ) : null}
      {gallery ? <>
      <div className={styles.galleryHeading}>
        <h2 className="section-title" id="explore-all">{workspace === 'types' ? options.types.find(t=>t.id===query.type)?.label : workspace === 'styles' ? options.styles.find(t=>t.id===query.style)?.label : '모든 완성 디자인'}</h2>
        {workspace !== 'gallery' ? <Link href={exploreViewHref(workspace)} prefetch={false}>전체 {workspace==='types'?'페이지 유형':'스타일'} 보기</Link> : null}
      </div>
      <Suspense fallback={<div aria-label="검색 조건 준비 중" />}>
        <ExploreControls options={options} total={found.length} />
      </Suspense>
      {view.items.length ? (
        <ul className={styles.grid} aria-labelledby="explore-all">
          {view.items.map(d=><ExhibitionCard key={d.id} d={d} modeLabel={modeLabel}/>)}
        </ul>
      ) : (
        <div className={styles.empty}>
          <p>조건에 맞는 디자인이 없습니다.</p>
          <ButtonLink href={exploreViewHref(workspace)} variant="secondary">필터 초기화</ButtonLink>
        </div>
      )}
      {view.pages > 1 ? (
        <nav className={styles.pager} aria-label="쪽 이동">
          {view.page>1?<Link href={href(view.page - 1)} rel="prev" prefetch={false}>이전</Link>:<span role="link" aria-disabled="true">이전</span>}
          <span>{view.page} / {view.pages}</span>
          {view.page<view.pages?<Link href={href(view.page + 1)} rel="next" prefetch={false}>다음</Link>:<span role="link" aria-disabled="true">다음</span>}
        </nav>
      ) : null}
      </> : null}
      <p className={styles.aside}>
        컴파일러가 들어 있는 단일 파일을 내려받아 오프라인에서 쓰려면 <a href="/gallery/index.html">오프라인 갤러리</a>를 여세요.
      </p>
    </PageShell>
  );
}

/** 조립 플랫폼으로 만든 사례. 페이지 유형마다 서로 다른 팔레트·세트·서체(·패밀리)를 고른 요청을 Core 가 조립한 결과다. */
function PlatformCases() {
  return (
    <section aria-labelledby="explore-platform" className={styles.featured} data-testid="platform-cases">
      <h2 className="section-title" id="explore-platform">조립 플랫폼으로 만든 사례</h2>
      <p className={styles.featuredLead}>SaaS 랜딩, 업무 대시보드, 에디토리얼, 커머스를 서로 다른 팔레트·서브토큰 세트·서체로 조립했습니다. 열어서 재료를 바꿔 볼 수 있습니다.</p>
      <ul className={styles.grid}>
        {PLATFORM_CASES.map(k => {
          const state: AssembleState = readState(new URLSearchParams(writeState({...k.state, step: 'swap'}).split('?')[1]));
          const request = requestOf(state);
          if (!request || !probeDesign(request).ok) return null;
          const names = [k.state.palette && `palette:${k.state.palette}`, k.state.set && `subtoken-set:${k.state.set}`, k.state.type && `type-system:${k.state.type}`, k.state.family && `family:${k.state.family}`].filter(Boolean) as string[];
          return (
            <li key={k.id} className={styles.card} data-case={k.id}>
              <Link href={writeState({...k.state, step: 'swap'})} className={styles.link} prefetch={false}>
                <Thumb src={renderSrc(request)} preview={{kind: 'assemble', request}} title={`${k.title} 미리보기`} />
                <h3 className={styles.title}>{k.title}</h3>
                <p className={styles.meta}>{purposeOf(k.state.purpose)?.label} · {names.map(id => material(id)?.label ?? shortId(id)).join(' · ')}</p>
                <span className={styles.caseAction}>이 조합을 Studio에서 열기</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
