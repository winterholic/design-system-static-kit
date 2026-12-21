import Link from 'next/link';
import {registeredExtensionAnchors} from './registered-extension-anchors.mjs';

export function RegisteredExtensionAnchors({candidateKey,mode,device=1280}:{candidateKey:string;mode:string;device?:number}){
 const anchors=registeredExtensionAnchors(candidateKey,mode,device);
 if(!anchors.length)return null;
 return <section aria-label="확장 후보의 등록 기반" data-testid="registered-extension-anchors">
  <h3>정식 등록된 기반 재료</h3>
  <p>아래는 기존 Core 재료입니다. 연구용 확장 동작이 정식 조립에 적용되었다는 뜻은 아닙니다.</p>
  <ul>{anchors.map(a=><li key={a.target}><Link href={a.href} prefetch={false}>{a.target} · {a.kind==='purpose'?'기존 컴포넌트 편집':'기존 스타일 조립'}</Link></li>)}</ul>
 </section>;
}
