'use client';
import {useState} from 'react';
export function ClusterPrimitiveViewport({html}:{html:string}){
 const [width,setWidth]=useState(390);
 return <>
  <div aria-label="실제 화면 폭" style={{display:'flex',flexWrap:'wrap',gap:8}}>{[320,390,768,1280].map(device=><button key={device} type="button" aria-pressed={width===device} onClick={()=>setWidth(device)}>{device}px</button>)}</div>
  <div style={{maxWidth:'100%',overflowX:'auto'}} tabIndex={0} aria-label="Cluster 실제 너비 보기"><iframe data-testid="cluster-primitive-preview" title="Core 등록 패턴 Cluster 견본" sandbox="" srcDoc={html} width={width} height={700} style={{display:'block',border:'1px solid var(--color-line)'}}/></div>
 </>;
}
