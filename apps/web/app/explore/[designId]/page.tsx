import Link from 'next/link';
import {Suspense} from 'react';
import {notFound} from 'next/navigation';
import {PageShell} from '@/shell/PageShell';
import {CopyJson} from '@/features/explore/CopyJson';
import {PreviewFrame} from '@/features/explore/PreviewFrame';
import {curatedDesigns, findDesign} from '@/features/explore/designs.server';
import {studioHref} from '@/features/explore/id';
import styles from '@/features/explore/detail.module.css';
import {ButtonLink} from '@/ui';

type Props = {params: Promise<{designId: string}>};

export function generateStaticParams() {
  return curatedDesigns().map(d => ({designId: d.id}));
}

export async function generateMetadata({params}: Props) {
  const design = findDesign((await params).designId);
  return {title: design ? `${design.label} · ${design.themeName}` : '디자인을 찾을 수 없음'};
}

const MODE_LABEL: Record<string, string> = {light: '라이트', dark: '다크', auto: '시스템 설정 따름'};

export default async function DesignPage({params}: Props) {
  const {designId} = await params;
  const design = findDesign(designId);
  if (!design) notFound();

  const render = `/explore/${design.id}/render`;
  const siblings = curatedDesigns().filter(d => d.template === design.template && d.id !== design.id);
  const layout = Object.entries(design.layout ?? {});

  return (
    <div className="page">
      <p className={styles.crumb}><Link href="/explore" prefetch={false}>Exhibition</Link> / <Link href={'/explore?'+new URLSearchParams({type:design.pageType,view:'types'})} prefetch={false}>{design.pageTypeLabel}</Link></p>
      <div className={styles.head}>
        <div>
          <h1 className="page-title">{design.label}</h1>
          <p className={styles.sub}>{design.themeName}{design.variantLabel ? ` · ${design.variantLabel}` : ''} · {design.pageTypeLabel}</p>
        </div>
        <div className={styles.actions}>
          <ButtonLink href={render} variant="secondary" newTab>새 창으로 전체 화면</ButtonLink>
          <ButtonLink href={studioHref(design)}>Studio에서 열기</ButtonLink>
        </div>
      </div>

      {design.id === 'team-chat' ? <p className="note">이 디자인은 호환성 보존용 기존 출력입니다. 320px 화면에서는 일부 긴 메시지의 읽기 폭이 좁습니다. <Link href="/explore/team-chat/responsive" prefetch={false}>좁은 모바일 화면을 개선한 반응형 개정판 보기</Link></p> : null}

      <Suspense fallback={<div className={styles.previewFallback} aria-label="미리보기 준비 중" />}>
        <PreviewFrame src={render} title={`${design.label} (${design.themeName}) 컴파일 결과`} />
      </Suspense>

      <h2 className="section-title">이 화면은 이렇게 조립됐습니다</h2>
      <p className={styles.recipeLine}>
        <span className={styles.swatches} aria-hidden="true">{design.paletteColors.map(c => <span key={c} className={styles.swatch} style={{background: c}} />)}</span>
        <span>{design.label}에 <strong>{design.themeName}{design.variantLabel ? ` · ${design.variantLabel}` : ''}</strong> 테마, <strong>{design.paletteName}</strong> 팔레트, <strong>{MODE_LABEL[design.resolvedMode] ?? design.resolvedMode}</strong> 모드를 적용했습니다.</span>
      </p>
      <details className={styles.json}>
        <summary>구성 값 자세히</summary>
        <dl className={styles.facts}>
          <div><dt>템플릿</dt><dd>{design.label} <small>{design.template}</small></dd></div>
          <div><dt>테마</dt><dd>{design.themeName} <small>{design.themeId} · {design.styleLabel}</small></dd></div>
          <div><dt>변형</dt><dd>{design.variantLabel ? <>{design.variantLabel} <small>{design.variant}</small></> : '테마 기본'}</dd></div>
          <div><dt>팔레트</dt><dd>{design.paletteName} <small>{design.paletteId}</small></dd></div>
          <div><dt>모드</dt><dd>{MODE_LABEL[design.resolvedMode] ?? design.resolvedMode} <small>{design.resolvedMode}</small></dd></div>
          {layout.length ? <div><dt>구성 변형</dt><dd>{layout.map(([slot, option]) => `${slot}:${option}`).join(', ')}</dd></div> : null}
        </dl>
      </details>

      <nav className={styles.relatedScopes} aria-label="비슷한 디자인 탐색">
        <Link href={'/explore?'+new URLSearchParams({type:design.pageType})} prefetch={false}>같은 페이지 유형</Link>
        <Link href={'/explore?'+new URLSearchParams({style:design.styleId})} prefetch={false}>같은 스타일</Link>
        <Link href={'/explore?'+new URLSearchParams({theme:design.themeId})} prefetch={false}>같은 테마</Link>
      </nav>
      <CopyJson src={`/explore/${design.id}/blueprint.json`} label="Blueprint JSON" />

      {siblings.length ? (
        <div className={styles.related}>
          같은 템플릿의 다른 테마
          <ul>{siblings.map(s => <li key={s.id}><Link href={`/explore/${s.id}`} prefetch={false}>{s.themeName}{s.variantLabel ? ` · ${s.variantLabel}` : ''}</Link></li>)}</ul>
        </div>
      ) : null}
    </div>
  );
}
