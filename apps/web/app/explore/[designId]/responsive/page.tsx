import Link from 'next/link';
import {Suspense} from 'react';
import {notFound} from 'next/navigation';
import {PreviewFrame} from '@/features/explore/PreviewFrame';
import {CopyJson} from '@/features/explore/CopyJson';
import {responsiveChatStudioHref, RESPONSIVE_CHAT_ID, responsiveChatPalette} from '@/features/explore/responsive-chat.server';
import {ButtonLink} from '@/ui';
import styles from '@/features/explore/detail.module.css';

export const metadata = {title:'팀 대화 · 반응형 개정판'};
export function generateStaticParams(){return [{designId:RESPONSIVE_CHAT_ID}];}
export const dynamicParams = false;
export default async function ResponsiveChatPage({params}:{params:Promise<{designId:string}>}){
  if((await params).designId!==RESPONSIVE_CHAT_ID)notFound();
  const studio=await responsiveChatStudioHref();
  const palette=responsiveChatPalette();
  const base='/explore/team-chat/responsive';
  return <div className="page">
    <p className={styles.crumb}><Link href="/explore" prefetch={false}>Exhibition</Link> / <Link href="/explore/team-chat" prefetch={false}>팀 대화 · 기존 디자인</Link></p>
    <div className={styles.head}><div><h1 className="page-title">팀 대화 · 반응형 개정판</h1><p className={styles.sub}>Blueprint 2.7.0 · responsive-1</p></div>
      <div className={styles.actions}><ButtonLink href={base+'/render'} variant="secondary" newTab>새 창으로 전체 화면</ButtonLink>{studio?<ButtonLink href={studio}>Studio에서 개정판 열기</ButtonLink>:null}</div>
    </div>
    <p className="prose" data-testid="responsive-chat-description">기존 대화 내용과 페이지 구조를 유지하면서 좁은 모바일 화면의 메시지 읽기 폭을 개선한 개정판입니다. 전시에서는 이 개정판을 사용하며 기존 출력은 호환성 보존용으로 별도 제공합니다.</p>
    <Suspense fallback={<div className={styles.previewFallback} aria-label="미리보기 준비 중"/>}><PreviewFrame src={base+'/render'} title="팀 대화 반응형 개정판 컴파일 결과"/></Suspense>
    <h2 className="section-title">사용한 재료</h2>
    <dl className={styles.facts}><div><dt>팔레트</dt><dd>{palette.label} <small>palette:static-kit</small></dd></div><div><dt>서브토큰 세트</dt><dd>표준 분배 <small>subtoken-set:standard</small></dd></div><div><dt>타이포 시스템</dt><dd>모바일 앱 <small>type-system:mobile-app</small></dd></div></dl>
    <CopyJson src={base+'/blueprint.json'} label="Blueprint JSON"/>
    <p><Link href="/explore/team-chat" prefetch={false}>기존 디자인과 원본 Blueprint 보기</Link></p>
  </div>;
}
