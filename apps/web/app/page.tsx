import Link from 'next/link';
import {HashRedirect} from './HashRedirect';
import {Thumb} from '@/features/explore/Thumb';
import {designTarget} from '@/features/explore/previews.server';
import {studioHref} from '@/features/explore/id';
import type {Design} from '@/features/explore/designs.server';
import {homeData, homeMaterials} from '@/features/home/home.server';
import styles from '@/features/home/home.module.css';
import {ButtonLink} from '@/ui';

const caption = (d: Design) => `${d.label} · ${d.themeName}${d.variantLabel ? ` · ${d.variantLabel}` : ''}`;

function Shot({design, className = styles.shot, capClass = styles.cap}: {design: Design; className?: string; capClass?: string}) {
  return (
    <Link href={`/explore/${design.id}`} className={className} prefetch={false}>
      <Thumb src={`/explore/${design.id}/render`} preview={designTarget(design)} title={`${design.template} 템플릿의 컴파일 결과: ${caption(design)}`} />
      <span className={capClass}>{caption(design)}</span>
    </Link>
  );
}

export default function Home() {
  const {hero, gallery, samePage, types, styles: styleRows, counts} = homeData();
  const materials = homeMaterials();
  return (
    <div className="page">
      <HashRedirect />
      <header className={styles.exhibitionIntro}>
        <p className="eyebrow">Exhibition</p>
        <h1 className="page-title" id="home-title">디자인을 고르고, 재료를 조합하고, 코드로.</h1>
        <p className="page-lead">실제 Core로 컴파일한 {counts.designs}개 디자인. 마음에 드는 화면에서 재료를 바꾸고 코드로 가져가세요.</p>
        <div className="btn-row"><Link className={styles.entryLink} href="/explore" prefetch={false}>디자인 둘러보기</Link><Link className={styles.entryLink} href="/studio" prefetch={false}>Studio에서 만들기</Link></div>
      </header>
      <section className={styles.homeSection} aria-labelledby="home-gallery" data-testid="home-exhibition">
        <div className={styles.sectionHeading}><h2 className="section-title" id="home-gallery">완성된 디자인 예시</h2><Link href="/explore?view=types" prefetch={false}>페이지 유형별 보기</Link></div>
        <ul className={styles.chips} aria-label="페이지 유형별 디자인">
          {types.map(row=><li key={row.id}><Link href={'/explore?'+new URLSearchParams({type:row.id,view:'types'})} prefetch={false}>{row.label}<small>{row.count}</small></Link></li>)}
        </ul>
        <ul className={styles.exhibitionGrid}>
          {[hero,...gallery].map(d=><li key={d.id} className={styles.exhibitionCard} data-design={d.id}>
            <Shot design={d}/>
            <p className={styles.designMeta}>{d.pageTypeLabel} · {d.styleLabel} · {d.resolvedMode==='dark'?'다크':d.resolvedMode==='light'?'라이트':'자동'}</p>
            <div className={styles.designFooter}><span className={styles.swatches} role="img" aria-label={'팔레트 '+d.paletteName}>{d.paletteColors.slice(0,5).map((c,i)=><i key={i} style={{background:c}}/>)}</span><Link href={studioHref(d)} prefetch={false} aria-label={caption(d)+' Studio 편집'}>Studio 편집</Link></div>
          </li>)}
        </ul>
      </section>

      <section aria-labelledby="home-styles">
        <h2 className="section-title" id="home-styles">분위기로 둘러보기</h2>
        <ul className={styles.chips} aria-label="스타일 묶음">
          {styleRows.map(row => <li key={row.id}><Link href={`/explore?style=${encodeURIComponent(row.id)}`} prefetch={false}>{row.label}<small>{row.count}</small></Link></li>)}
          <li><Link href="/explore?view=styles" prefetch={false}>스타일 전체 보기</Link></li>
        </ul>
      </section>

      {materials ? <section className={styles.homeSection} aria-labelledby="home-materials" data-testid="home-material-inventory">
        <div className={styles.sectionHeading}><h2 className="section-title" id="home-materials">디자인을 이루는 재료</h2><Link href="/materials" prefetch={false}>재료 전체 보기</Link></div>
        <p className={styles.sectionLead}>카탈로그에서 실제로 등록된 재료를 골라 확인합니다. 색상 견본과 서체 역할은 Core의 원본 값입니다.</p>
        <div className={styles.materialGrid}>
          <article className={styles.materialCard}><h3>팔레트와 서브토큰</h3><p className={styles.materialCount}>{materials.palettes}개 팔레트 · {materials.sets}개 세트</p>
            {materials.paletteSamples.map(sample=><Link key={sample.id} href={`/materials/color?palette=${sample.id}&tab=sets&browse=1`} prefetch={false} className={styles.materialSample} data-palette={sample.id}>
              <span className={styles.materialStrip} aria-label={sample.label + ' 원본 색상'}>{sample.colors.map(color=><i key={color.role} style={{background:color.value}} title={color.role + ' ' + color.value}/>)}</span><span>{sample.label}</span>
            </Link>)}
            <Link href="/materials/palettes" prefetch={false} className={styles.materialAction}>색상 작업대 열기</Link>
          </article>
          <article className={styles.materialCard}><h3>타이포그래피</h3><p className={styles.materialCount}>{materials.types}개 타이포 시스템</p>
            {materials.typeSamples.map(sample=><Link key={sample.id} href={`/materials/typography?system=${sample.id}&view=specimen`} prefetch={false} className={styles.materialSample} data-type={sample.id}>
              <span className={styles.typeSample} style={sample.style}>디자인과 코드 Aa</span><span>{sample.label}</span>
            </Link>)}
            <Link href="/materials/typography" prefetch={false} className={styles.materialAction}>타이포 시스템 비교</Link>
          </article>
          <article className={styles.materialCard}><h3>컴포넌트와 화면 구조</h3><p className={styles.materialCount}>등록 재료 종류별 탐색</p>
            <div className={styles.materialLinks}>
              <Link href="/components?category=charts" prefetch={false}><strong>{materials.charts}</strong> 차트 프리셋</Link>
              <Link href="/components?category=layouts" prefetch={false}><strong>{materials.layouts}</strong> 레이아웃 재료</Link>
              <Link href="/components?kind=family" prefetch={false}><strong>{materials.families}</strong> 시각 패밀리</Link>
            </div>
            <Link href="/components" prefetch={false} className={styles.materialAction}>컴포넌트 카탈로그 열기</Link>
          </article>
        </div>
      </section> : null}

      <section aria-labelledby="home-how">
        <div className={styles.sectionHeading}><h2 className="section-title" id="home-how">같은 페이지, 다른 재료</h2>{materials ? <Link href="/explore/materials" prefetch={false}>직접 재료 비교</Link> : null}</div>
        <ul className={styles.variants}>
          {samePage.slice(0, 3).map(d => (
            <li key={d.id}>
              <Shot design={d} />
              <span className={styles.swatches} role="img" aria-label={`팔레트 ${d.paletteName}`}>{d.paletteColors.map(c => <i key={c} style={{background: c}} />)}</span>
              <span className={styles.cap}>팔레트 {d.paletteName} · {d.resolvedMode === 'dark' ? '다크' : d.resolvedMode === 'light' ? '라이트' : '자동'} 모드</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="home-studio" className={styles.studioEntry}>
        <h2 className="section-title" id="home-studio">Studio에서 직접 만들어 보세요</h2>
        <div className="btn-row">{materials ? <Link href="/studio/assemble" prefetch={false} className={styles.entryLink}>새 디자인 조립</Link> : null}<Link href="/studio" prefetch={false} className={styles.entryLink}>기존 문서 편집</Link></div>
      </section>

      <aside className={styles.dev} aria-label="개발자용 안내">
        <p>CLI · REST · MCP의 사용법은 Developers에서 확인하세요.</p>
        <div className="btn-row">
          <ButtonLink href="/docs/integrations" variant="secondary">연동 보기</ButtonLink>
          <ButtonLink href="/docs/guide/getting-started" variant="quiet">시작 가이드</ButtonLink>
        </div>
      </aside>
    </div>
  );
}
