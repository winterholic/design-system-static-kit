'use client';
import {useEffect, useMemo, useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {designTokenName, colorWorkbenchHref, filterPalettesBySaturation, normalizeSeedInput, readColorWorkbenchQuery, readColorWorkbenchTab, visiblePalettePage, colorRoleSwatches, readSetComparison } from './color-workbench-state.mjs';
import {buildColorWorkbenchDisplay} from './color-workbench-display.mjs';
import {shortId} from './labels';
import type {ColorDetailValue, Material, PaletteMetadata, ProposeValue} from './types';
import styles from './color-workbench.module.css';

type Tab = 'library' | 'sets' | 'tokens' | 'custom';
type QueryState = {palette:string;set:string;mode:'light'|'dark';tab:Tab;q:string;group:string;tone:string;saturation:string;context:string;page:string;seeds:string;browse:string;compare:string};
type Props = {entry:'color'|'palettes'|'custom'|'detail';path:string;palettes:Material[];sets:Material[];palette:Material|null;paletteMetadata:PaletteMetadata|null;activeTab:string;mode:'light'|'dark';selectedSet:string;initialFilters:Partial<QueryState>;browse:string;proposals:ProposeValue|null;selectedDetail:ColorDetailValue|null;assembled:Record<string,unknown>|null;assemblyErrors:string[];studioHref:string;initialSeeds:string;customResult:ProposeValue|null;customError:string|null};
const tabs: {id:Tab;label:string}[] = [{id:'library',label:'팔레트 라이브러리'},{id:'sets',label:'서브토큰 세트'},{id:'tokens',label:'전체 색상 토큰'},{id:'custom',label:'직접 색상 입력'}];
const seedKeys = ['brand','accent','neutral','success','warning','danger','info'];
const stateOf = (palette:string, set:string, mode:'light'|'dark', tab:Tab, extra:Partial<QueryState> = {}):QueryState => ({palette,set,mode,tab,q:'',group:'',tone:'',saturation:'',context:'',page:'1',seeds:'',browse:'',compare:'',...extra});
const familyOf = (p:Material) => p.tags?.find(t => t.startsWith('family:'))?.slice(7) ?? 'other';
const groupOf = (p:Material) => p.tags?.find(t => t.startsWith('group:'))?.slice(6) ?? familyOf(p);
const colorVars = (source:unknown) => source && typeof source === 'object' ? source as Record<string,string> : {};

export function ColorWorkbench(props:Props) {
  const router=useRouter();
  const {palettes,sets,palette,paletteMetadata,mode,selectedSet,initialFilters,proposals,selectedDetail,assembled,assemblyErrors,studioHref,initialSeeds,customResult,customError} = props;
  const [query,setQuery] = useState<QueryState>(() => stateOf(palette?.id ? shortId(palette.id) : '',selectedSet ? shortId(selectedSet) : '',mode,props.activeTab as Tab,{...initialFilters,seeds:initialSeeds,browse:props.browse}));
  const [seedText,setSeedText] = useState(initialSeeds);
  const [notice,setNotice] = useState('');
  const setQueryUrl = (next:QueryState, replace=false) => {
    setQuery(next);
    const url=hrefFromCurrent(props.path,next);
    window.history[replace?'replaceState':'pushState']({},'',url);
  };
  useEffect(()=>{
    const restore=()=>{const q=new URLSearchParams(window.location.search);const seeds=q.get('seeds')??'';setSeedText(seeds);setQuery(stateOf(q.get('palette')??(palette?.id?shortId(palette.id):''),q.get('set')??(selectedSet?shortId(selectedSet):''),(q.has('mode')?(q.get('mode')==='dark'?'dark':'light'):mode),readColorWorkbenchTab(props.entry,q.get('tab')) as Tab,{...readColorWorkbenchQuery(window.location.search),seeds,browse:q.get('browse')==='1'&&!q.get('set')?'1':''}));};
    restore();
    window.addEventListener('popstate',restore);return()=>window.removeEventListener('popstate',restore);
  },[palette?.id,selectedSet,mode,props.entry]);
  const activeTab=query.tab;
  const [palettePickerOpen,setPalettePickerOpen]=useState(false);
  const browsePalettes=activeTab==='library'||activeTab==='sets';
  const paletteSearch=useMemo(()=>browsePalettes?palettes.map(p=>({p,text:`${p.label} ${p.id} ${(p.tags??[]).join(' ')} ${(p.contexts??[]).join(' ')}`.toLowerCase(),group:groupOf(p)})):[],[browsePalettes,palettes]);
  const facets=useMemo(()=>browsePalettes?({groups:unique(palettes.map(groupOf)),tones:unique(palettes.map(p=>String(p.tone??'')).filter(Boolean)),contexts:unique(palettes.flatMap(p=>p.contexts??[]))}):({groups:[],tones:[],contexts:[]}),[browsePalettes,palettes]);
  const filtered=useMemo(()=>{
    if(!browsePalettes)return [];
    const needle=query.q.toLowerCase();
    return paletteSearch.filter(({p,text,group})=>(!needle||text.includes(needle))&&(!query.group||group===query.group)&&(!query.tone||p.tone===query.tone)&&(!query.context||p.contexts?.includes(query.context))).map(({p})=>p);
  },[browsePalettes,paletteSearch,query.q,query.group,query.tone,query.context]);
  const saturationFiltered=useMemo(()=>filterPalettesBySaturation(filtered,query.saturation) as Material[],[filtered,query.saturation]);
  const pageCount=Math.max(1,Math.ceil(saturationFiltered.length/24)), page=Math.min(Math.max(1,Number(query.page)||1),pageCount);
  const visible=useMemo(()=>visiblePalettePage(saturationFiltered,page) as Material[],[saturationFiltered,page]);
  // Rank is supplied by Core. Never recalculate compatibility or aesthetic fit in the UI.
  const rankedSets=useMemo(()=>{
    const rank=new Map(proposals?.candidates.map(candidate=>[candidate.set,candidate.rank]));
    return sets.filter(set=>rank.has(set.id)).sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));
  },[sets,proposals]);
  const rejectedSets=useMemo(()=>sets.filter(set=>proposals?.rejected.some(row=>row.set===set.id)),[sets,proposals]);
  const selectedProposal=proposals?.candidates.find(x=>x.set===selectedSet);
  const invalidSelection=!!(proposals&&selectedSet&&!selectedProposal&&(activeTab==='sets'||activeTab==='tokens'));
  const rejectedSelection=invalidSelection?proposals?.rejected.find(row=>row.set===selectedSet):undefined;
  const comparison=readSetComparison(query.compare, rankedSets.map(set=>set.id));
  const updateComparison=(index:number,value:string)=>{
    const next=index===0?(value?[value,...comparison.slice(1).filter(id=>id!==value)]:[]):[...comparison.slice(0,1),...(value?[value]:[])];
    setQueryUrl({...query,compare:readSetComparison(next.join(','),rankedSets.map(set=>set.id)).join(',')});
  };
  const tokenMap=useMemo(()=>colorVars((assembled as any)?.tokens),[assembled]);
  const tokenEntries=useMemo(()=>activeTab==='tokens'?Object.entries(tokenMap).filter(([,value])=>/^#[0-9a-f]{6}$/i.test(value)):[],[activeTab,tokenMap]);
  const tokenGroups=useMemo(()=>activeTab==='tokens'?groupTokens(tokenEntries,palette?.seeds??{}):[],[activeTab,tokenEntries,palette?.seeds]);
  const colorDisplay=useMemo(()=>activeTab==='tokens'&&selectedDetail&&palette?buildColorWorkbenchDisplay({paletteSeeds:palette.seeds,mode,core:selectedDetail,compiledTokens:tokenMap,adjustments:selectedDetail.adjustments}):null,[activeTab,selectedDetail,palette,mode,tokenMap]);
  const share=(tab:Tab, extra:Partial<QueryState>={})=>hrefFromCurrent(props.path,{...query,tab,...extra});
  const shareSelection=()=>copy(new URL(share(activeTab,{palette:palette?shortId(palette.id):'',set:shortId(selectedSet),mode}),window.location.origin).href,'공유 링크');
  const paletteHref=(p:Material)=>hrefFromCurrent('/materials/color',{...query,palette:shortId(p.id),set:'',tab:'sets',browse:'1',compare:''});
  const setHref=(set:string)=>hrefFromCurrent('/materials/color',{...query,palette:palette?shortId(palette.id):'',set:shortId(set),tab:'sets',browse:''});
  const setMode=(value:'light'|'dark')=>{if(value!==mode) router.push(hrefFromCurrent('/materials/color',{...query,mode:value}),{scroll:false});};
  const copy=async(text:string,label:string)=>{try{await navigator.clipboard.writeText(text);setNotice(`${label} 복사됨`);}catch{setNotice('복사하지 못했습니다. 내보내기 영역에서 직접 선택해 주세요.');}};
  const tokenCss=()=>tokenEntries.map(([key,value])=>`  ${key}: ${value};`).join('\n');
  const assemblyRequest=(assembled as any)?.request??null;
  const tokenJson=()=>JSON.stringify({assemblyRequest,palette:palette?.id??null,subtokenSet:selectedSet||null,mode,primitiveSeeds:palette?.seeds??{},tokens:Object.fromEntries(tokenEntries)},null,2);
  const toDtcg=(value:string)=>({$value:{colorSpace:'srgb',components:hexComponents(value),hex:value},$type:'color'});
  const dtcg=()=>JSON.stringify({$schema:'https://design-tokens.github.io/community-group/format/',$extensions:{'com.static-kit.core-assembly-request':assemblyRequest},primitive:Object.fromEntries(Object.entries(palette?.seeds??{}).map(([key,value])=>[key,toDtcg(value)])),color:Object.fromEntries(tokenEntries.map(([key,value])=>[designTokenName(key),toDtcg(value)]))},null,2);
  const download=(name:string,body:string,type:string)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type}));a.download=name;document.body.append(a);a.click();a.remove();URL.revokeObjectURL(a.href);};
  const seedState=useMemo(()=>normalizeSeedInput(seedText),[seedText]);

  // One inventory renderer: local facets, bounded 24-row page and URL state are shared.
  const paletteInventory=()=> <>
      <div className={styles.libraryTop}><div><h3>팔레트 라이브러리</h3>{activeTab==='library' ? <p>원색 계열·명도·채도·사용 맥락을 조합해 찾으세요. 선택한 카드의 색은 Core 원본입니다.</p> : null}</div><span className={styles.count} role="status">{saturationFiltered.length}개 결과 · {page}/{pageCount}페이지</span></div>
      <div className={styles.filters} role="search" aria-label="팔레트 필터">
        <label>검색<input type="search" value={query.q} onChange={e=>setQueryUrl({...query,q:e.target.value,page:'1'},true)} placeholder="이름, 계열, 용도" /></label>
        <label>색상 계열<select value={query.group} onChange={e=>setQueryUrl({...query,group:e.target.value,page:'1'},true)}><option value="">전체 계열</option>{facets.groups.map(v=><option key={v} value={v}>{groupLabel(v)}</option>)}</select></label>
        <label>밝기<select value={query.tone} onChange={e=>setQueryUrl({...query,tone:e.target.value,page:'1'},true)}><option value="">전체 밝기</option>{facets.tones.map(v=><option key={v} value={v}>{({pale:'밝음',mid:'중간',deep:'어두움'} as Record<string,string>)[v]??v}</option>)}</select></label>
        <label>채도<select value={query.saturation} onChange={e=>setQueryUrl({...query,saturation:e.target.value,page:'1'},true)}><option value="">전체 채도</option><option value="neutral">중립</option><option value="soft">부드러움</option><option value="balanced">중간</option><option value="vivid">선명</option></select></label>
        <label>사용 맥락<select value={query.context} onChange={e=>setQueryUrl({...query,context:e.target.value,page:'1'},true)}><option value="">전체 맥락</option>{facets.contexts.map(v=><option key={v} value={v}>{contextLabel(v)}</option>)}</select></label>
      </div>
      {visible.length ? <ul className={styles.paletteGrid} data-testid="palette-list">{visible.map(p=><li key={p.id}><Link href={paletteHref(p)} prefetch={false} onClick={()=>setPalettePickerOpen(false)} className={styles.paletteCard} aria-current={palette?.id===p.id?'true':undefined} data-palette={shortId(p.id)}>
        <span className={styles.swatches} aria-label={`${p.label} 색상 견본`}>{seedKeys.map(k=>p.seeds?.[k]&&<i key={k} style={{background:p.seeds[k]}} />)}</span>
        <span className={styles.paletteText}><strong>{p.label}</strong><small>{groupLabel(groupOf(p))} · {p.tone?({pale:'밝음',mid:'중간',deep:'어두움'} as Record<string,string>)[String(p.tone)]??p.tone:''}</small><small>{(p.contexts??[]).slice(0,2).map(contextLabel).join(' · ')}</small></span>
        <span className={styles.check}>{palette?.id===p.id?'선택됨':'선택'}</span>
      </Link></li>)}</ul> : <div className={styles.empty}><strong>조건에 맞는 팔레트가 없습니다.</strong><button type="button" onClick={()=>setQueryUrl({...query,q:'',group:'',tone:'',saturation:'',context:'',page:'1'},true)}>필터 지우기</button></div>}
      <div className={styles.pagination} aria-label="팔레트 페이지 이동"><button type="button" disabled={page<=1} onClick={()=>setQueryUrl({...query,page:String(page-1)})}>이전</button><span>페이지 {page} / {pageCount}</span><button type="button" disabled={page>=pageCount} onClick={()=>setQueryUrl({...query,page:String(page+1)})}>다음</button></div>
  </>;
  return <div className={styles.workbench} data-testid="color-workbench">
    <div className={styles.workbenchHead}><div><p className={styles.kicker}>COLOR MATERIALS</p><h2>색을 고르고, 실제 결과로 확인합니다</h2><p>{palettes.length}개 팔레트에서 시작해 호환 세트, 토큰, Studio까지 같은 선택 상태로 이동합니다.</p></div>
      {palette ? <div className={styles.current}><span>선택 팔레트</span><strong>{palette.label}</strong><span>{invalidSelection?'사용 불가 세트':sets.find(s=>s.id===selectedSet)?.label ?? '세트 미선택'} · {mode==='light'?'라이트':'다크'}</span><span className={styles.currentSwatches}>{seedKeys.map(k=>palette.seeds?.[k]&&<i key={k} title={`${k} ${palette.seeds[k]}`} style={{background:palette.seeds[k]}} />)}</span></div> : <span className={styles.counter}>팔레트 {palettes.length}개 · 세트 {sets.length}개</span>}
    </div>
    <nav className={styles.tabs} role="tablist" aria-label="색상 작업대 단계">
      {tabs.map(t=><Link key={t.id} href={share(t.id)} prefetch={false} role="tab" aria-selected={activeTab===t.id} aria-controls={`color-panel-${t.id}`} id={`color-tab-${t.id}`} className={styles.tab}>{t.label}</Link>)}
    </nav>

    {invalidSelection?<div className={styles.error} role="alert" data-testid="set-selection-error">
      <strong>{rejectedSelection?'요청한 서브토큰 세트는 이 팔레트와 호환되지 않습니다.':'요청한 서브토큰 세트를 찾을 수 없습니다.'}</strong>
      <p>{rejectedSelection?.label??selectedSet}</p>
      {rejectedSelection?.reasons?.length?<ul>{rejectedSelection.reasons.map((reason,index)=><li key={index}>{reason.mode?`${reason.mode} · `:''}{reason.message}</li>)}</ul>:null}
      <Link href={share('sets',{set:'',browse:'1'})} prefetch={false}>호환 세트 다시 선택</Link>
    </div>:null}
    {activeTab==='library' ? <section id="color-panel-library" role="tabpanel" aria-labelledby="color-tab-library" className={styles.panel}>
      {paletteInventory()}
      {palette ? <p className={styles.selectionNotice} role="status">현재 선택: <strong>{palette.label}</strong> · <Link href={share('sets')} prefetch={false}>호환 세트 보기</Link></p> : <p className={styles.selectionNotice}>팔레트를 선택하면 Core 호환 평가가 시작됩니다.</p>}
    </section> : null}

    {activeTab==='sets' ? <section id="color-panel-sets" role="tabpanel" aria-labelledby="color-tab-sets" className={styles.panel}>
      <span id="sets" className={styles.anchor} aria-hidden="true" />
      {!palette ? <div className={styles.empty}><strong>먼저 팔레트를 선택하세요.</strong><Link href={share('library')} prefetch={false}>팔레트 라이브러리 열기</Link></div> : <>
        <div className={styles.relationshipWorkspace} data-testid="palette-set-workspace">
          <aside className={styles.paletteSidebar} aria-label="다른 팔레트 탐색">
            <button type="button" className={styles.palettePickerToggle} aria-expanded={palettePickerOpen} aria-controls="related-palette-inventory" onClick={()=>setPalettePickerOpen(open=>!open)}>{palettePickerOpen?'팔레트 목록 닫기':'다른 팔레트 선택'}</button>
            <div id="related-palette-inventory" className={styles.relatedPaletteInventory} data-open={palettePickerOpen}>{paletteInventory()}</div>
          </aside>
          <div className={styles.relationshipResults}>
        <div className={styles.libraryTop}><div><h3>{palette.label}와 서브토큰 세트</h3><p>등록 팔레트의 색으로 각 세트의 호환성과 대비를 확인합니다.</p></div><div className={styles.modeSwitch} aria-label="미리보기 모드"><button type="button" aria-pressed={mode==='light'} onClick={()=>setMode('light')}>라이트</button><button type="button" aria-pressed={mode==='dark'} onClick={()=>setMode('dark')}>다크</button></div></div>
        <p className={styles.rights}>출처: {String((palette as any).source?.origin??'Core 팔레트 레지스트리')} · 권리: {String((palette as any).source?.license??'확인 정보 없음')}</p>
        {assemblyErrors.length&&!proposals?<p className={styles.error} role="alert">{assemblyErrors.join(' · ')}</p>:null}
        <div className={styles.libraryTop}><div><h3 id="recommended-sets">추천 서브토큰 세트</h3><p>같은 팔레트에서 역할 배분을 비교하세요. Core 추천 순서이며 미감의 보증은 아닙니다.</p></div>{selectedProposal ? <a href="#preview-title">선택 조합 미리보기</a> : null}</div>
        {proposals ? <p className={styles.selectionNotice} data-testid="set-summary">호환 {rankedSets.length}개 · 사용 불가 {rejectedSets.length}개</p> : null}
        {proposals && !rankedSets.length ? <p className={styles.error} role="status">이 팔레트와 호환되는 서브토큰 세트가 없습니다. 다른 팔레트를 선택하세요.</p> : null}
        {rankedSets.length>=2?<details className={styles.setComparison} open={comparison.length?true:undefined} data-testid="set-comparison">
          <summary>서브토큰 세트 두 개 직접 비교{comparison.length? ` · ${comparison.length}/2개 선택`:''}</summary>
          <p>같은 팔레트와 모드의 Core 역할을 비교합니다. 전체 조립은 아래에서 세트를 선택할 때만 실행됩니다.</p>
          <div className={styles.comparisonColumns}>{[0,1].map(index=><label key={index}>비교 세트 {index===0?'A':'B'}<select aria-label={`비교 세트 ${index===0?'A':'B'}`} value={comparison[index]??''} disabled={index===1&&!comparison[0]} onChange={event=>updateComparison(index,event.target.value)}><option value="">선택 안 함</option>{rankedSets.filter(set=>shortId(set.id)!==comparison[1-index]).map(set=><option key={set.id} value={shortId(set.id)}>{set.label}</option>)}</select></label>)}</div>
          {comparison.length===2?<div className={styles.comparisonColumns} data-testid="set-comparison-results">{comparison.map(id=>{
            const candidate=proposals?.candidates.find(row=>shortId(row.set)===id);
            if(!candidate)return null;
            const vars=candidate.modes[mode]?.vars??{};
            return <section key={id} className={styles.comparisonItem} data-compare-set={id}><h4>{candidate.label}</h4><p>Core 순위 {candidate.rank} · 점수 {candidate.score}</p><ul className={styles.roleSwatches} aria-label="비교 색상 역할">{colorRoleSwatches(vars).map(({key,label,value})=><li key={key} data-role={key} data-value={value}><i style={{background:value}} aria-hidden="true"/><span>{label}</span><code>{value}</code></li>)}</ul><TokenDrivenPreview tokens={vars} compact comparison/><Link href={`${setHref(candidate.set).split('#')[0]}#preview-title`} prefetch={false} className={styles.chooseSet}>이 조합 조립하기</Link></section>;
          })}</div>:<p>두 세트를 선택하면 색상 역할과 UI 예시가 표시됩니다.</p>}
          {comparison.length?<button type="button" className={styles.comparisonClear} onClick={()=>setQueryUrl({...query,compare:''})}>비교 선택 지우기</button>:null}
        </details>:null}
        <ul className={styles.setGrid} data-testid="set-list">{rankedSets.map(set=>{
          const candidate=proposals?.candidates.find(x=>x.set===set.id), evaluation=proposals?.evaluations.find(x=>x.id===set.id), picked=set.id===selectedSet;
          const vars=candidate?.modes?.[mode]?.vars??{};
          const accepted=!!candidate;
          return <li key={set.id} className={styles.setCard} data-set={shortId(set.id)} data-compatible={accepted} data-selected={picked} data-rank={candidate?.rank}>
            <div className={styles.setTitle}><div><h4>{set.label}</h4><p>{(set.contexts??[]).slice(0,3).map(contextLabel).join(' · ')}</p></div><span className={accepted?styles.good:styles.bad}>{accepted?'호환':'사용 불가'}</span></div>
            <div className={styles.setFacts}><span>Core 호환 <b>{accepted?'통과':'거부'}</b></span><span>추천 순위 <b>{candidate?`${candidate.rank}/${proposals?.candidates.length}`:'—'}</b></span><span>추천 점수 <b>{candidate?.score??'—'}</b></span>{candidate?.margin!=null?<span>대비 여유 <b>{candidate.margin.toFixed(2)}</b></span>:null}</div>
            {accepted && candidate.modes[mode] ? <><ul className={styles.roleSwatches} data-testid="set-role-swatches" aria-label="실제 색상 역할">{colorRoleSwatches(vars).map(({key,label,value})=><li key={key} data-role={key} data-value={value}><i style={{background:value}} aria-hidden="true"/><span>{label}</span><code>{value}</code></li>)}</ul><TokenDrivenPreview tokens={vars} compact /></> : null}
            {accepted && evaluation?.reasons.length ? <details className={styles.reasons}><summary>적합도 근거</summary><ul>{evaluation.reasons.map(reason=><li key={reason}>{reason}</li>)}</ul></details> : null}
            {accepted ? <Link href={`${setHref(set.id).split('#')[0]}#preview-title`} prefetch={false} className={styles.chooseSet} aria-current={picked?'true':undefined}>{picked?'선택된 세트':'이 세트 미리보기'}</Link> : null}
          </li>;
        })}</ul>
        {selectedProposal ? <section className={styles.previewArea} aria-labelledby="preview-title"><div className={styles.previewIntro}><div><p className={styles.kicker}>CORE ASSEMBLY PREVIEW</p><h3 id="preview-title">{sets.find(x=>x.id===selectedSet)?.label} · {mode==='light'?'라이트':'다크'}</h3><p>선택된 팔레트 × 세트 × 모드의 Core 출력 토큰을 그대로 적용했습니다.</p><a href="#recommended-sets">다른 서브토큰 비교</a></div><div className={styles.previewActions}>{assembled ? <><Link href={share('tokens')} prefetch={false}>전체 색상 토큰 보기</Link><Link href={studioHref} prefetch={false}>Studio에서 열기</Link></> : null}<button type="button" onClick={shareSelection}>공유 링크 복사</button></div></div>
          {notice?<p role="status" className={styles.notice}>{notice}</p>:null}
          {assembled ? <TokenDrivenPreview tokens={tokenMap} request={assemblyRequest} /> : <p role="alert" className={styles.error}>{assemblyErrors.join(' · ')||'선택 조합을 조립할 수 없습니다.'}</p>}
          <ContrastEvidence quality={(assembled as any)?.quality?.contrast} />
          <p className={styles.provenance}>Core 조립 결과 · {String((assembled as any)?.manifest?.catalogVersion??'')} · {String((assembled as any)?.manifest?.mode??mode)} · 목적 {String(assemblyRequest?.purpose??'')} · 선택 조합 외 렌더 0</p>
        </section> : rankedSets.length&&!invalidSelection?<p className={styles.error} role="status">위 목록에서 세트를 선택하면 실제 조립 미리보기가 표시됩니다. 지금은 색상 역할만 비교하고 있습니다.</p>:null}
        {rejectedSets.length ? <details className={styles.rejected} data-testid="rejected-sets"><summary>사용 불가 세트 {rejectedSets.length}개와 사유</summary><ul>{rejectedSets.map(set=>{
          const denied=proposals?.rejected.find(row=>row.set===set.id);
          return <li key={set.id} data-set={shortId(set.id)} data-compatible="false"><strong>{set.label}</strong>{denied?.reasons?.length ? <ul className={styles.reasons} aria-label="거부 사유">{denied.reasons.map((r,i)=><li key={`${r.code}-${i}`}>{r.mode?`${r.mode} · `:''}{r.message}</li>)}</ul> : null}</li>;
        })}</ul></details> : null}
        {paletteMetadata ? <PaletteMetadataPanel metadata={paletteMetadata} /> : null}
          </div>
        </div>
      </>}</section> : null}

    {activeTab==='tokens' ? <section id="color-panel-tokens" role="tabpanel" aria-labelledby="color-tab-tokens" className={styles.panel}>
      {!palette ? <div className={styles.empty}><strong>선택 조합의 토큰을 보려면 팔레트가 필요합니다.</strong><Link href={share('library')} prefetch={false}>팔레트 선택</Link></div> : !assembled ? <div className={styles.empty}><strong>{assemblyErrors.length?'선택 조합의 토큰을 조립할 수 없습니다.':'서브토큰 세트를 먼저 선택해 실제 토큰을 조립하세요.'}</strong>{assemblyErrors.length?<p role="alert">{assemblyErrors.join(' · ')}</p>:null}<Link href={invalidSelection||!selectedSet?share('sets',{set:'',browse:'1'}):share('sets')} prefetch={false}>세트 호환 확인</Link></div> : <>
        <div className={styles.libraryTop}><div><h3 id="tokens">{palette.label} · {sets.find(x=>x.id===selectedSet)?.label}</h3><p>Core 팔레트 원본 시드와 assembleDesign 출력 {tokenEntries.length}개를 함께 보여줍니다. 조합을 바꾸면 미리보기와 내보내기도 함께 바뀝니다.</p></div><span className={styles.counter}>{mode==='light'?'라이트':'다크'} · Core tokens</span></div>
        <TokenDrivenPreview tokens={tokenMap} request={assemblyRequest} />
        {colorDisplay ? <section className={styles.coreColorLayers} data-testid="color-core-layers" aria-label="선택한 Core 색 토큰 계층">
          <div className={styles.layerIntro}><div><h4>선택한 조합의 Core 색 계층</h4><p>{palette.label} · {sets.find(x=>x.id===selectedSet)?.label} · {mode==='light'?'라이트':'다크'} 결과</p></div><span>{colorDisplay.layers.length}계층 · Core 바인딩</span></div>
          {colorDisplay.layers.map(layer=><details key={layer.id} open data-color-layer={layer.id}>
            <summary>{layer.label}<span>{layer.rows.length}</span></summary>
            <ul>{layer.rows.map(row=><li key={row.key} data-token-key={row.key} data-token-value={row.value} data-ramp-slot={layer.id==='primitive'?row.key:undefined} data-seed={layer.id==='primitive'?row.seed:undefined}>
              <code>{layer.id==='primitive'?`seed.${row.key}`:row.key}</code>
              {row.value ? <span className={styles.tokenValue}><i style={{background:row.value}} aria-hidden="true" />{row.value}</span> : null}
              {row.variable ? <small>{row.variable}</small> : null}
              {row.source ? <small>출처 {row.source}</small> : null}
              {row.ramp ? <ol className={styles.rampSteps} aria-label={`${row.key} Core 램프 단계`}>{Object.entries(row.ramp).sort(([a],[b])=>Number(a)-Number(b)).map(([step,value])=><li key={step} data-ramp-step={step} data-token-value={value}><span>{step}</span><i style={{background:value}} aria-hidden="true"/><code>{value}</code></li>)}</ol> : null}
            </li>)}</ul>
          </details>)}
        </section> : null}
        <section className={styles.adjustments} data-testid="color-adjustments" aria-label="선택 모드의 색상 보정">
          <h4>Core 색상 보정 · {colorDisplay?.adjustments.length??0}건</h4>
          {colorDisplay?.adjustments.length ? <ul>{colorDisplay.adjustments.map((change,index)=><li key={`${change.role}-${change.from}-${change.originalStep}-${index}`} data-adjusted-role={change.role} data-adjusted-value={change.adjusted}><code>{change.role}</code><span>{change.from} {change.originalStep}: {change.initial} → {change.adjusted}</span></li>)}</ul> : <p>선택한 모드에는 보정된 역할이 없습니다.</p>}
        </section>
        <div className={styles.tokenExports}><button type="button" onClick={()=>copy(`/* Core assembly request: ${JSON.stringify(assemblyRequest)} */\n:root {\n${tokenCss()}\n}`, 'CSS 토큰')}>CSS 복사</button><button type="button" onClick={()=>copy(tokenJson(),'JSON 토큰')}>JSON 복사</button><button type="button" onClick={()=>download('color-tokens.json',tokenJson(),'application/json')}>JSON 내보내기</button><button type="button" onClick={()=>download('design-tokens.json',dtcg(),'application/json')}>디자인 토큰 내보내기</button><Link href={studioHref} prefetch={false}>Studio 시작</Link><button type="button" onClick={shareSelection}>조합 공유 링크</button></div>
        {notice?<p role="status" className={styles.notice}>{notice}</p>:null}
        <div className={styles.tokenGroups} data-testid="color-token-list">{tokenGroups.map(([group,rows])=><details key={group} open><summary>{group} <span>{rows.length}</span></summary><ul>{rows.map(([key,value])=><li key={key}><code>{key}</code><span className={styles.tokenValue}><i style={{background:value}} aria-hidden="true" />{value}</span><button type="button" onClick={()=>copy(key.startsWith('seed.')?value:`${key}: ${value};`,key)}>복사</button></li>)}</ul></details>)}</div>
      </>}</section> : null}

    {activeTab==='custom' ? <section id="color-panel-custom" role="tabpanel" aria-labelledby="color-tab-custom" className={styles.panel}>
      <div className={styles.libraryTop}><div><h3>직접 색상 입력</h3><p>3–6개 hex 색을 Core 제안 서비스에 보내 호환 세트와 거부 근거를 확인합니다. 값은 URL에만 담깁니다.</p></div><span className={styles.counter}>저장·공개 캐시 없음</span></div>
      <form className={styles.seedForm} action="/materials/palettes/custom" method="get">{Object.entries({...query,tab:'custom'}).filter(([key,value])=>key!=='seeds'&&value).map(([key,value])=><input key={key} type="hidden" name={key} value={value} />)}<label htmlFor="color-seeds">hex 색상 (공백 또는 쉼표로 구분)</label><textarea id="color-seeds" name="seeds" rows={3} value={seedText} onChange={e=>setSeedText(e.target.value)} placeholder="0D6E8E 576B7E 6A52C9" spellCheck={false}/><div className={styles.seedRow}><span>{Math.min(seedState.seeds.length,6)}/6 · {seedState.seeds.length>6?'6개까지 입력 가능':seedState.invalid.length?'오류 있음':seedState.enough?'검증 요청 가능':'3개 이상 필요'}</span><button type="submit">Core에 제안 요청</button></div></form>
      {seedState.seeds.length ? <div className={styles.miniSwatches} aria-label="입력 색 견본">{seedState.seeds.map((s,i)=><i key={`${s}-${i}`} title={s} data-invalid={seedState.invalid.includes(s)||undefined} style={{background:/^#[0-9A-F]{6}$/.test(s)?s:undefined}} />)}</div>:null}
      {customError ? <p className={styles.error} role="alert" data-testid="custom-error">{customError}</p>:null}
      {customResult ? <div data-testid="custom-result"><p className={styles.good}>Core 제안 결과 · 호환 {customResult.candidates.length}개 · 거부 {customResult.rejected.length}개</p><p className={styles.selectionNotice}>Core 역할 배정: {customResult.assignments.map(x=>`${x.slot} ${x.seed}${x.source==='derived'?' · 자동 보정':''}`).join(' · ')}</p><ul className={styles.customResults}>{customResult.candidates.map(c=><li key={c.set}><strong>{c.label}</strong><span>호환 · Core 대비 검사 통과</span><div className={styles.miniSwatches}>{Object.entries(c.modes[mode]?.vars??{}).slice(0,6).map(([k,v])=><i key={k} title={`${k} ${v}`} style={{background:v}} />)}</div></li>)}</ul>{customResult.rejected.length?<details className={styles.rejected}><summary>사용 불가 {customResult.rejected.length}개와 사유</summary><ul>{customResult.rejected.map(r=><li key={r.set}><strong>{r.label}</strong><span>{r.reasons.map(x=>x.message).join(' · ')}</span></li>)}</ul></details>:null}</div>:null}
    </section> : null}
  </div>;
}

function TokenDrivenPreview({tokens, compact = false, request, comparison = false}:{tokens:Record<string,string>;compact?:boolean;request?:Record<string,unknown>|null;comparison?:boolean}) {
  return <div className={`${styles.tokenPreview} ${compact?styles.compactPreview:''}`} style={tokens as React.CSSProperties}
    data-testid={comparison?'set-comparison-sample':compact?'set-color-sample':'token-preview'} data-color-source="core" data-core-request={compact||!request?undefined:JSON.stringify(request)}>
    <div className={styles.previewCard}>
      <div className={styles.previewTop}>
        <div><h4>분기 성과 요약</h4><p>제품 사용 현황과 주요 변화를 확인합니다.</p></div>
        <div className={styles.sampleActions}><span>새 리포트</span><span>상세</span></div>
      </div>
      {compact ? null : <div className={styles.previewMetrics}><div><span>월간 활성 사용자</span><strong>24,860</strong><small>지난달보다 12.4% 증가</small></div><div><span>완료율</span><strong>86%</strong><small>목표 범위 안</small></div><div><span>응답 시간</span><strong>142ms</strong><small>안정적</small></div></div>}
      <div className={styles.previewBottom}>
        <label>프로젝트 이름<input value="Northstar" readOnly tabIndex={compact?-1:undefined} aria-label="실제 토큰으로 적용된 입력 예시" /></label>
        <div className={styles.previewBadges}><span>정상</span><span>확인 필요</span></div>
        <div className={styles.chart}>
          {compact ? null : <div><strong>주간 활성</strong><span>최근 6주</span></div>}
          <svg viewBox="0 0 240 72" role="img" aria-label="실제 차트 토큰을 적용한 간단한 추세">
            <path d="M2 60H238M2 36H238M2 12H238" stroke="var(--kit-chart-grid)" fill="none"/>
            <path d="M4 54 48 42 88 48 128 25 168 32 208 12 236 18" stroke="var(--kit-chart1)" strokeWidth="3" fill="none"/>
            <path d="M4 62 48 57 88 44 128 49 168 37 208 41 236 30" stroke="var(--kit-chart2)" strokeWidth="2" fill="none"/>
          </svg>
        </div>
      </div>
    </div>
  </div>;
}

function PaletteMetadataPanel({metadata}:{metadata:PaletteMetadata}) {
  const harmonyLabel = ({neutral:'중립',monochromatic:'단색조',analogous:'유사색','split-complementary':'분할 보색',complementary:'보색',triadic:'삼각 배색',mixed:'혼합'} as Record<string,string>)[metadata.harmony.type] ?? metadata.harmony.type;
  const saturationLabel = ({neutral:'중립',soft:'부드러움',balanced:'중간',vivid:'선명'} as Record<string,string>)[metadata.saturation.class] ?? metadata.saturation.class;
  const candidates = [
    ['브랜드 후보', metadata.candidates.brand], ['보조 후보', metadata.candidates.secondary],
    ['강조 후보', metadata.candidates.accent], ['중립 후보', metadata.candidates.neutral],
  ] as const;
  return <section className={styles.paletteMetadata} data-testid="palette-metadata" aria-labelledby="palette-metadata-title">
    <div className={styles.libraryTop}><div><h4 id="palette-metadata-title">선택한 팔레트 메타데이터</h4><p>등록 원색과 Core 변환 특성입니다. 제안 후보는 원색 슬롯을 가리키며 색을 바꾸지 않습니다.</p></div></div>
    <dl className={styles.metadataFacts}>
      <div><dt>계열</dt><dd>{groupLabel(metadata.palette.group)} · {metadata.palette.family}</dd></div>
      <div><dt>톤</dt><dd>{metadata.palette.tone}</dd></div>
      <div><dt>조화</dt><dd>{harmonyLabel}{metadata.harmony.hueDistance === null ? '' : ` · 브랜드/강조 색상각 ${metadata.harmony.hueDistance.toFixed(1)}°`}</dd></div>
      <div><dt>채도</dt><dd>{saturationLabel} · 평균 OKLCH C {metadata.saturation.chroma.toFixed(3)}</dd></div>
      <div><dt>맥락</dt><dd>{metadata.palette.contexts.map(contextLabel).join(' · ')}</dd></div>
    </dl>
    <ul className={styles.paletteTraits} aria-label="원색 후보와 OKLCH 특성">
      {candidates.map(([label,candidate])=><li key={label} data-testid="palette-trait">
        <div className={styles.traitTitle}><i style={{background:candidate.hex}} aria-hidden="true"/><strong>{label}</strong><code>{candidate.hex}</code></div>
        <small>원본 슬롯: {candidate.slot} · H {metadata.colors[candidate.slot].oklch.h === null ? '—' : `${metadata.colors[candidate.slot].oklch.h!.toFixed(1)}°`} · C {metadata.colors[candidate.slot].oklch.C.toFixed(3)} · L {metadata.colors[candidate.slot].oklch.L.toFixed(3)}</small>
        <div className={styles.roleMapping}><small>매핑 가능 역할</small><ul className={styles.roleList} aria-label={`${label} 매핑 가능 역할`}>{candidate.roles.map(role=><li key={role}>{role}</li>)}</ul></div>
      </li>)}
    </ul>
    <details className={styles.metadataColors}>
      <summary>원색 전체 7개 특성</summary>
      <ul>{Object.entries(metadata.colors).map(([slot,color])=><li key={slot}>
        <code>{slot}</code><span><i style={{background:color.hex}} aria-hidden="true"/>{color.hex}</span>
        <small>H {color.oklch.h === null ? '—' : `${color.oklch.h.toFixed(1)}°`} · C {color.oklch.C.toFixed(3)} · L {color.oklch.L.toFixed(3)}</small>
        <div className={styles.roleMapping}><small>역할</small><ul className={styles.roleList} aria-label={`${slot} 역할`}>{metadata.roleMapping[slot].map(role=><li key={role}>{role}</li>)}</ul></div>
      </li>)}</ul>
    </details>
    <details className={styles.metadataColors}>
      <summary>선호 세트와 추천 근거</summary>
      <ul>{metadata.palette.preferredSets.map(set=><li key={set.id}><strong>{set.id.replace('subtoken-set:','')}</strong><small>우선순위 {set.priority} · {set.reason}</small></li>)}</ul>
    </details>
  </section>;
}

function ContrastEvidence({quality}:{quality?:{ok?:boolean;roles?:number;failures?:{fg?:string;bg?:string;ratio?:number;minimum?:number}[];derived?:{fg?:string;bg?:string;ratio?:number;minimum?:number;ok?:boolean}[]}}){
  if(!quality)return null;
  const checks=quality.derived??[];
  return <details className={styles.contrast}><summary>조립 대비 근거 · {quality.roles??0} 역할 · {quality.ok?'기준 통과':'확인 필요'}</summary><ul>{checks.map((x,i)=><li key={`${x.fg}-${x.bg}-${i}`}>{x.fg}/{x.bg} · {x.ratio?.toFixed(2)}:1 (기준 {x.minimum}:1) · {x.ok?'통과':'실패'}</li>)}</ul>{quality.failures?.length?<p>{quality.failures.map(x=>`${x.fg}/${x.bg} ${x.ratio}:1 (기준 ${x.minimum}:1)`).join(' · ')}</p>:null}</details>;
}

function groupTokens(entries:[string,string][],seeds:Record<string,string>) {
  const groups=new Map<string,[string,string][]>();
  groups.set('Primitive',Object.entries(seeds).map(([key,value])=>[`seed.${key}`,value]));
  for(const row of entries){const name=row[0].toLowerCase();const group=/chart|seq\d|div\d/.test(name)?'Chart':/hover|active|disabled|error|focus|selected|success|warning|danger|info/.test(name)?'State':/button|control|input|table|card|component/.test(name)?'Component':/palette|ramp|seed|primitive/.test(name)?'Primitive':'Semantic';const bucket=groups.get(group);if(bucket)bucket.push(row);else groups.set(group,[row]);}
  return ['Primitive','Semantic','State','Component','Chart'].map(key=>[key,groups.get(key)??[]] as [string,[string,string][]]);
}
function hexComponents(value:string){const h=/^#([a-f\d]{6})$/i.exec(value)?.[1];return h?[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255):[0,0,0];}
function hrefFromCurrent(path:string,state:QueryState){
  if(typeof window==='undefined')return colorWorkbenchHref(path,state);
  const prior=new URLSearchParams(window.location.search);
  const known=new Set(['palette','set','mode','tab','q','group','tone','saturation','context','page','seeds','browse','compare']);
  for(const key of [...prior.keys()])if(known.has(key))prior.delete(key);
  for(const [key,value] of Object.entries(state))if(value)prior.set(key,value);
  const query=prior.toString();
  return `${path}${query?`?${query}`:''}${window.location.hash}`;
}
function unique(values:string[]){return [...new Set(values)].sort();}
function groupLabel(value:string){return ({'blue-cyan':'파랑·청록','green-teal':'초록·청록','purple-pink':'보라·분홍','multi-color':'다색',vivid:'선명',neutral:'중립',pastel:'파스텔',luxury:'럭셔리',warm:'따뜻한 색',cool:'차가운 색',earth:'어스 톤',mono:'단색'} as Record<string,string>)[value]??value;}
function contextLabel(value:string){return ({any:'범용',landing:'랜딩',dashboard:'대시보드',commerce:'커머스',docs:'문서',pricing:'가격',general:'일반',data:'데이터',article:'아티클',blog:'블로그',portfolio:'포트폴리오',community:'커뮤니티',listing:'목록',form:'입력 폼',settings:'설정',auth:'인증',error:'오류',erp:'ERP'} as Record<string,string>)[value]??value;}
