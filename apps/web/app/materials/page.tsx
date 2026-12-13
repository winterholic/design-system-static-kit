import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {MaterialsNav} from '@/features/materials/MaterialsNav';
import {colorView, overview} from '@/features/materials/materials.server';
import {studioForColor} from '@/features/materials/studio-link';
import {ButtonLink} from '@/ui';
import styles from '@/features/materials/materials.module.css';
import {material, materials, platformReady} from '@/features/platform/platform.server';

export const metadata = {title: 'Library', description: '색, 타이포그래피, 간격·반경·깊이 같은 기초 재료를 한곳에서 찾아보고 Studio에서 바로 씁니다.'};

export default function MaterialsPage() {
  const count = overview();
  const color = colorView();
  const typeSystems = materials('type-system').length;
  const palettes = materials('palette');
  const swatches = new Map<string, {id: string; color: string}>();
  for (const palette of palettes) {
    const group = palette.tags?.find(tag => tag.startsWith('group:'));
    if (!group || swatches.has(group)) continue;
    const detail = material(palette.id);
    const license = (detail?.source as {license?: string} | undefined)?.license;
    const color = detail?.seeds?.brand;
    if (color && license && license !== 'unverified') swatches.set(group, {id: palette.id, color});
  }
  return (
    <PageShell eyebrow="Library" title="디자인을 이루는 재료 둘러보기" lead="화면은 코드로 정의한 재료만으로 조립됩니다. 색과 글자, 간격과 모서리 같은 기초 재료를 직접 확인하고, 마음에 드는 것을 Studio에서 바로 써 보세요.">
      <MaterialsNav current="overview" />
      <p><Link href="/studio/library" prefetch={false}>전문 작업 공간 견본 및 도메인 갭 보기</Link> · <Link href="/studio/visual-study" prefetch={false}>시각 패밀리 비교 연구</Link></p>
      <form className={styles.librarySearch} action="/components" method="get" role="search" aria-label="Library 전체 재료 검색">
        <label><span>전체 재료 검색</span><input name="q" type="search" maxLength={80} placeholder="팔레트, 서체, 카드, 차트…" enterKeyHint="search" required /></label>
        <button type="submit">검색</button>
      </form>
      {platformReady() ? (
        <ul className={`${styles.cards} ${styles.cardsWide}`} data-testid="platform-materials">
          <li className={styles.card}>
            <h2>색상 작업대</h2>
            <p>팔레트 {palettes.length}개와 서브토큰 세트 {materials('subtoken-set').length}개를 비교하고 실제 색상 토큰을 확인합니다.</p>
            <div className={styles.strip} aria-hidden="true" data-testid="overview-palette-swatches">
              {[...swatches.values()].map(({id, color}) => <span key={id} data-palette-id={id} className={styles.stripChip} style={{background: color}} />)}
            </div>
            <div className={styles.cardLink}><ButtonLink href="/materials/palettes">팔레트 비교하기</ButtonLink></div>
            <div><ButtonLink href="/materials/color" variant="secondary">색 보기</ButtonLink></div>
          </li>
          <li className={styles.card}>
            <h2>스타일 맥락</h2>
            <p>표면·모션·배경을 묶은 스타일 맥락 {materials('style-context').length}개를 같은 페이지에 적용해 비교합니다.</p>
            <div className={styles.cardLink}><ButtonLink href="/materials/styles">스타일 비교하기</ButtonLink></div>
          </li>
        </ul>
      ) : null}
      <ul className={styles.cards}>
        {!platformReady() ? <li className={styles.card}>
          <h2>색 토큰</h2>
          <p>원본 시드 {count.colorSeeds}개에서 계산한 50–950 램프와 역할·상태·부품 토큰 {count.colorTokens}개를 라이트와 다크로 비교합니다.</p>
          <div className={styles.strip} aria-hidden="true">{color.seeds.map(s => <span key={s.id} className={styles.stripChip} style={{background: s.hex}} />)}</div>
          <div className={styles.cardLink}><ButtonLink href="/materials/color" variant="secondary">색 보기</ButtonLink></div>
        </li> : null}
        <li className={styles.card}>
          <h2>타이포그래피</h2>
          <p>{typeSystems}개 타이포 시스템을 같은 제목·본문으로 비교하고, 한 시스템의 27개 역할과 버튼·입력·표 적용 결과, 네 시스템 동시 비교를 봅니다.</p>
          <p className={styles.cardMeta}>한글과 영문, 숫자, 코드가 섞여도 줄바꿈이 무너지지 않는지 봅니다.</p>
          <div className={styles.cardLink}><ButtonLink href="/materials/typography">타이포그래피 보기</ButtonLink></div>
        </li>
        <li className={styles.card}>
          <h2>기초 재료</h2>
          <p>간격, 모서리, 깊이, 움직임, 아이콘 같은 {count.axes}개 축과 아이콘 {count.icons}개, 배치 원형 {count.layoutPrimitives}개입니다.</p>
          <p className={styles.cardMeta}>축마다 값을 비교하고 Studio에서 적용할 수 있는지 미리 알려 줍니다.</p>
          <div className={styles.cardLink}><ButtonLink href="/materials/foundations" variant="secondary">기초 재료 보기</ButtonLink></div>
        </li>
      </ul>

      <section aria-labelledby="library-ui-title" data-testid="library-ui-entry">
        <h2 className="section-title" id="library-ui-title">UI 부품과 화면 구조</h2>
        <ul className={styles.cards}>
          <li className={styles.card}><h3>컴포넌트</h3><p>버튼, 입력, 카드, 표, 내비게이션 등 실제 변형과 상태를 비교합니다.</p><div className={styles.cardLink}><ButtonLink href="/components">컴포넌트 탐색</ButtonLink></div></li>
          <li className={styles.card}><h3>차트</h3><p>데이터 표현 방식과 시각 스타일을 비교합니다.</p><div className={styles.cardLink}><ButtonLink href="/components?category=charts">차트 탐색</ButtonLink></div></li>
          <li className={styles.card}><h3>레이아웃</h3><p>페이지 구조와 배치에 사용할 재료를 확인합니다.</p><div className={styles.cardLink}><ButtonLink href="/components?category=layouts">레이아웃 탐색</ButtonLink></div></li>
        </ul>
      </section>
      <h2 className="section-title">찾고, 확인하고, 만들어 보기</h2>
      <ol className={styles.flow}>
        <li><strong>찾기</strong><span>검색하고 필터로 좁힙니다.</span></li>
        <li><strong>확인하기</strong><span>실제 렌더링과 라이트·다크를 비교합니다.</span></li>
        <li><strong>가져가기</strong><span>토큰을 복사하거나 CSS·JSON으로 내보냅니다.</span></li>
        <li><strong>만들어 보기</strong><span>Studio에서 사용하기로 문서에 적용합니다.</span></li>
      </ol>
      <p className={styles.intro} style={{marginTop: 'var(--space-5)'}}>
        바로 시작하려면 <Link href={studioForColor()}>Static Kit 색을 켠 채로 Studio 열기</Link>를 눌러 보세요.
      </p>
    </PageShell>
  );
}
