import Link from 'next/link';
import {HashRedirect} from './HashRedirect';
import {Thumb} from '@/features/explore/Thumb';
import {designTarget} from '@/features/explore/previews.server';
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
  const {hero, gallery, samePage, styles: styleRows, counts} = homeData();
  const materials = homeMaterials();
  return (
    <div className="page">
      <HashRedirect />
      <section className={styles.hero} aria-labelledby="home-title">
        <div className={styles.heroText}>
          <p className={styles.heroEyebrow}>DESIGN MATERIALS / COMPOSABLE CODE</p>
          <h1 className="page-title" id="home-title">디자인을 고르고, 재료를 조합하고, 코드로.</h1>
          <p className="page-lead">색, 타이포그래피, 컴포넌트부터 완성 페이지까지. 등록된 재료를 직접 비교하고 같은 입력에서 같은 HTML·CSS를 만드는 디자인 시스템입니다.</p>
          <div className="btn-row">
            <ButtonLink href="/explore">디자인 둘러보기</ButtonLink>
            <ButtonLink href="/studio" variant="secondary">Studio에서 만들기</ButtonLink>
          </div>
        </div>
        <Shot design={hero} className={styles.heroShot} capClass={`${styles.cap} ${styles.heroCap}`} />
      </section>

      <section className={styles.homeSection} aria-labelledby="home-start">
        <h2 className="section-title" id="home-start">어디서 시작할까요?</h2>
        <ul className={styles.start}>
          <li><Link href="/explore" className={styles.startCard}><strong>Explore</strong><span>페이지 유형 {counts.pageTypes}가지 · 완성 디자인 탐색</span></Link></li>
          <li><Link href="/materials" className={styles.startCard}><strong>Materials</strong><span>팔레트·서브토큰·타이포그래피</span></Link></li>
          <li><Link href="/components" className={styles.startCard}><strong>Components</strong><span>변형·상태·크기 비교와 코드</span></Link></li>
          <li><Link href="/studio" className={styles.startCard}><strong>Studio</strong><span>디자인 조립 및 문서 편집</span></Link></li>
        </ul>
      </section>

      {materials ? <section className={styles.homeSection} aria-labelledby="home-materials" data-testid="home-material-inventory">
        <div className={styles.sectionHeading}><h2 className="section-title" id="home-materials">디자인을 이루는 재료</h2><Link href="/materials" prefetch={false}>재료 전체 보기</Link></div>
        <p className={styles.sectionLead}>카탈로그에서 실제로 등록된 재료를 골라 확인합니다. 색상 견본과 서체 역할은 Core의 원본 값입니다.</p>
        <div className={styles.materialGrid}>
          <article className={styles.materialCard}><h3>팔레트와 서브토큰</h3><p className={styles.materialCount}>{materials.palettes}개 팔레트 · {materials.sets}개 세트</p>
            {materials.paletteSamples.map(sample=><Link key={sample.id} href={`/materials/color?palette=${sample.id}&tab=sets`} prefetch={false} className={styles.materialSample} data-palette={sample.id}>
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
              <Link href="/components" prefetch={false}><strong>{materials.families}</strong> 시각 패밀리</Link>
            </div>
            <Link href="/components" prefetch={false} className={styles.materialAction}>컴포넌트 카탈로그 열기</Link>
          </article>
        </div>
      </section> : null}

      <section className={styles.homeSection} aria-labelledby="home-gallery">
        <div className={styles.sectionHeading}><h2 className="section-title" id="home-gallery">완성된 디자인 예시</h2><Link href="/explore?view=types" prefetch={false}>페이지 유형별 보기</Link></div>
        <p className={styles.sectionLead}>Core가 컴파일한 실제 사례 {counts.designs}개 중 대표 화면입니다. 열어서 구성을 보고 Studio에서 이어 편집할 수 있습니다.</p>
        <ul className={styles.gallery}>
          {gallery.map(d => <li key={d.id}><Shot design={d} /></li>)}
        </ul>
      </section>

      <section aria-labelledby="home-styles">
        <h2 className="section-title" id="home-styles">분위기로 둘러보기</h2>
        <p className={styles.sectionLead}>테마 {counts.themes}개가 스타일 묶음으로 나뉘어 있습니다. 하나를 고르면 그 분위기의 디자인만 모아 보여 줍니다.</p>
        <ul className={styles.chips} aria-label="스타일 묶음">
          {styleRows.map(row => <li key={row.id}><Link href={`/explore?style=${encodeURIComponent(row.id)}`}>{row.label}<small>{row.count}</small></Link></li>)}
          <li><Link href="/explore?view=styles" prefetch={false}>스타일 전체 보기</Link></li>
        </ul>
      </section>

      <section aria-labelledby="home-how">
        <h2 className="section-title" id="home-how">이렇게 조립됩니다</h2>
        <ol className={styles.steps}>
          <li><strong>고른다</strong><span>페이지 유형과 템플릿에서 시작합니다.</span></li>
          <li><strong>재료를 바꾼다</strong><span>테마, 팔레트, 모드, 스타일 축을 바꿔 봅니다. 글과 구조는 그대로입니다.</span></li>
          <li><strong>규칙이 검사한다</strong><span>어울리지 않는 조합은 누르기 전에 막고, 색 대비는 컴파일할 때 확인합니다.</span></li>
          <li><strong>코드를 받는다</strong><span>HTML, CSS, 토큰, Blueprint JSON을 내려받거나 링크로 공유합니다.</span></li>
        </ol>
        <div className={styles.sectionHeading}><h3 className={styles.subTitle}>같은 페이지, 다른 재료</h3>{materials ? <Link href="/explore/materials" prefetch={false}>직접 재료 비교</Link> : null}</div>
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

      <section aria-labelledby="home-studio">
        <h2 className="section-title" id="home-studio">Studio에서 직접 만들어 보세요</h2>
        <div className={styles.studio}>
          <div>
            <h3>목적에 맞게 조립하거나 문서를 편집하세요</h3>
            <p>새 디자인은 페이지 목적과 재료를 선택해 조립합니다. 기존 문서는 템플릿이나 Blueprint에서 시작할 수 있습니다.</p>
            <div className="btn-row">{materials ? <ButtonLink href="/studio/assemble">새 디자인 조립</ButtonLink> : null}<ButtonLink href="/studio" variant="secondary">Studio 열기</ButtonLink></div>
          </div>
          <ul>
            <li>호환 여부와 Core 검증 이유 확인</li>
            <li>문서 편집의 실행 취소·자동 저장</li>
            <li>모바일·데스크톱 미리보기</li>
            <li>HTML과 Blueprint JSON 내보내기</li>
          </ul>
        </div>
      </section>

      <section aria-labelledby="home-features">
        <h2 className="section-title" id="home-features">핵심 기능</h2>
        <dl className={styles.features}>
          <div><dt>완성 디자인 {counts.designs}개</dt><dd>템플릿 기본 화면과 어울리는 테마 조합을 모았습니다.</dd></div>
          <div><dt>등록 재료와 검증 규칙</dt><dd>카탈로그에 등록된 선택을 사용하고, 지원하지 않는 조합의 이유를 확인합니다.</dd></div>
          <div><dt>접근성 대비 검사</dt><dd>색 조합의 대비를 컴파일할 때 모두 계산하고 기준에 못 미치면 결과를 만들지 않습니다.</dd></div>
          <div><dt>같은 입력, 같은 결과</dt><dd>같은 선택은 항상 같은 코드가 됩니다. 결과를 다시 만들어 비교할 수 있습니다.</dd></div>
          <div><dt>링크로 공유</dt><dd>Studio 주소에 작업이 담겨 다른 사람과 같은 화면을 바로 볼 수 있습니다.</dd></div>
          <div><dt>코드로 가져가기</dt><dd>HTML, CSS, 토큰 파일을 그대로 내려받아 프로젝트에 넣습니다.</dd></div>
        </dl>
      </section>

      <aside className={styles.dev} aria-label="개발자용 안내">
        <p>개발자라면 CLI, REST API, MCP로 같은 검증과 컴파일 결과를 받을 수 있습니다. 규약과 명령어는 Docs에 있습니다.</p>
        <div className="btn-row">
          <ButtonLink href="/docs/integrations" variant="secondary">연동 보기</ButtonLink>
          <ButtonLink href="/docs/guide/getting-started" variant="quiet">시작 가이드</ButtonLink>
        </div>
      </aside>
    </div>
  );
}
