export function attachCivicApplication(doc,input,api){
 const panels=[...doc.querySelectorAll('[data-purpose="table.inspector"]')];if(panels.length!==2||panels.some(x=>x.dataset.civicAttached))return false;
 const [a,b]=panels.map(x=>x.querySelector('.pf-inspector'));if(!a||!b)return false;
 const make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const left=make('section',undefined,'civic-view');left.setAttribute('aria-label','단계별 신청서');
 const right=make('section',undefined,'civic-view');right.setAttribute('aria-label','신청 처리 현황');
 const nav=make('div',undefined,'civic-nav');nav.setAttribute('role','group');nav.setAttribute('aria-label','신청 단계');
 const body=make('div',undefined,'civic-body'),message=make('p');message.setAttribute('role','status');message.dataset.civicMessage='true';
 const state=make('p');state.setAttribute('role','status');state.dataset.civicState='true';
 const summary=make('dl',undefined,'civic-summary'),blockers=make('ul');blockers.setAttribute('aria-label','미완료 항목');
 const progress=make('progress');progress.max=5;progress.setAttribute('aria-label','신청 준비 진행률');
 const button=s=>{const e=make('button',s);e.type='button';return e;};
 const prev=button('이전 단계'),next=button('다음 단계'),reset=button('원본으로 초기화'),submit=button('모의 제출');
 const confirm=make('input');confirm.type='checkbox';const confirmLabel=make('label','실제 접수가 아닌 모의 제출임을 확인');confirmLabel.prepend(confirm);
 const json=make('textarea');json.readOnly=true;json.rows=5;json.setAttribute('aria-label','신청 초안 JSON');
 const exportDetails=make('details');exportDetails.append(make('summary','재생 가능한 기록 JSON'),json);
 let data=api.normalizeCivicApplication(input),step=0;
 const stepNames=['신청 정보','서류 준비','검토 및 제출'];
 function go(i,focus=false){step=i;render();if(focus)nav.querySelector('[aria-current=step]')?.focus();}
 function apply(op){try{data=api.editCivicApplication(data,op);confirm.checked=false;render();message.textContent=op.kind==='submit'?'로컬 모의 제출 완료 · 실제 접수 없음':'로컬 초안 변경 · 원본 기록 유지';}catch(e){message.textContent=e.message;}}
 function selectField(label,key,values,editable){
  const el=make('select'),wrap=make('label',label),empty=make('option','선택하세요');empty.value='';el.append(empty);
  for(const [id,name] of values){const o=make('option',name);o.value=id;el.append(o);}
  el.value=data[key]??'';el.disabled=!editable;el.dataset.civicField=key;
  el.addEventListener('change',()=>{apply({kind:'field',field:key,value:el.value||null});body.querySelector('[data-civic-field="'+key+'"]')?.focus();});wrap.append(el);return wrap;
 }
 function render(){
  const p=api.planCivicApplication(data);nav.replaceChildren(...stepNames.map((label,i)=>{const e=button((i+1)+'. '+label);e.setAttribute('aria-current',i===step?'step':'false');e.dataset.stepReadiness=(i===0?p.fields.every(f=>f.ready):i===1?p.checklist.every(d=>d.state==='ready'):p.blockers.length===0)?'ready':'incomplete';e.addEventListener('click',()=>go(i,true));return e;}));
  body.replaceChildren(make('h4',stepNames[step]));
  if(step===0){
   body.append(selectField('신청 유형','category',[['facility','시설 이용'],['certificate','확인서 발급']],p.editable),selectField('희망 처리 방식','channel',[['online','온라인'],['visit','방문']],p.editable));
  }else if(step===1){
   body.append(make('p','실제 파일을 업로드하지 않습니다. 준비 상태만 확인하는 견본입니다.','civic-note'));
   for(const d of p.checklist){
    const row=make('label',d.label+' · '+d.display,'civic-check'),box=make('input');box.type='checkbox';box.checked=d.state==='ready';box.disabled=!p.editable;box.dataset.documentId=d.id;
    box.addEventListener('change',()=>{apply({kind:'document',id:d.id,ready:box.checked});body.querySelector('[data-document-id="'+d.id+'"]')?.focus();});row.dataset.documentState=d.state;row.prepend(box);body.append(row);
   }
  }else{
   for(const f of p.fields)body.append(make('p',f.label+' · '+f.display));
   for(const d of p.checklist)body.append(make('p',d.label+' · '+d.display));
   body.append(make('p',p.blockers.length?'미완료 항목이 남아 있습니다.':'필수 항목 확인 완료'));
   if(p.editable)body.append(confirmLabel,submit);
   else body.append(make('p','현재 기록은 수정할 수 없습니다.'));
  }
  prev.disabled=step===0;next.disabled=step===2;submit.disabled=!p.editable;confirm.disabled=!p.editable;
  state.dataset.phase=p.state;state.textContent=p.stateLabel+' · '+(data.access==='read-only'?'읽기 전용':'로컬 견본');
  progress.value=p.fields.filter(f=>f.ready).length+p.readyCount;
  summary.replaceChildren(...[['원본 기록',api.planCivicApplication(input).stateLabel],['현재 기록',p.stateLabel],['준비 서류',p.readyCount+'/3'],['보완 필요',p.correctionCount+'건']].flatMap(([k,v])=>[make('dt',k),make('dd',v)]));
  blockers.replaceChildren();blockers.dataset.hasBlockers=String(p.blockers.length>0);
 for(const f of p.fields.filter(f=>!f.ready)){const li=make('li'),b=button(f.label+' 미선택');b.addEventListener('click',()=>{go(0);const field=body.querySelector('[data-civic-field="'+f.id+'"]');if(field&&!field.disabled)field.focus();else nav.querySelector('[aria-current=step]')?.focus();});li.append(b);blockers.append(li);}
 for(const d of p.checklist.filter(d=>d.state!=='ready')){const li=make('li'),b=button(d.label+' · '+d.display);b.addEventListener('click',()=>{go(1);const field=body.querySelector('[data-document-id="'+d.id+'"]');if(field&&!field.disabled)field.focus();else nav.querySelector('[aria-current=step]')?.focus();});li.append(b);blockers.append(li);}
 if(!p.blockers.length)blockers.append(make('li','미완료 항목 없음'));
  reset.disabled=input.access==='read-only'||JSON.stringify(data)===JSON.stringify(input);
  json.value=JSON.stringify({version:1,mode:api.mode,input:data},null,2);
 }
 prev.addEventListener('click',()=>{step--;render();});next.addEventListener('click',()=>{step++;render();});
 submit.addEventListener('click',()=>apply({kind:'submit',confirmed:confirm.checked}));
 reset.addEventListener('click',()=>{data=api.normalizeCivicApplication(input);step=0;confirm.checked=false;render();message.textContent='원본 기록으로 초기화';});
 const paging=make('div',undefined,'civic-nav');paging.append(prev,next);
 left.append(make('p','합성 신청 · 이름, 주소, 파일 또는 실제 접수 번호를 입력하지 않습니다.','civic-note'),nav,body,paging,message);
 right.append(state,progress,summary,make('h4','미완료 및 보완 항목'),blockers,reset,exportDetails,make('p','실제 제출·서류 검증·행정 처리 없음. 완료 상태는 제공된 합성 기록만 표시합니다.','civic-note'));
 a.replaceWith(left);b.replaceWith(right);panels.forEach(x=>x.dataset.civicAttached='true');render();return true;
}
export const CIVIC_CSS='.civic-view,.civic-body{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--kit-sp-near);min-width:0;overflow-wrap:anywhere}.civic-note{color:var(--kit-muted);font-size:max(14px,var(--kit-t-small))}.civic-nav{display:flex;flex-wrap:wrap;gap:var(--kit-sp-tight)}.civic-view :is(button,select,textarea){font:inherit;color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius);box-sizing:border-box;padding:var(--kit-sp-near);min-height:44px;min-width:0;max-width:100%;overflow-wrap:anywhere}.civic-view button{cursor:pointer}.civic-view button:disabled{opacity:.6;cursor:not-allowed}.civic-nav button[aria-current=step]{border-color:var(--kit-action);box-shadow:inset 0 0 0 1px var(--kit-action)}.civic-view label{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--kit-sp-tight)}.civic-view label:has(input[type=checkbox]){display:flex;align-items:center;min-height:44px;gap:var(--kit-sp-near)}.civic-view input[type=checkbox]{width:20px;height:20px;flex:none;accent-color:var(--kit-action)}.civic-check{padding:var(--kit-sp-near);border:1px solid var(--kit-border);border-radius:var(--kit-radius)}.civic-view progress{width:100%;accent-color:var(--kit-action)}.civic-summary{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--kit-sp-near);margin:0}.civic-summary dd{margin:0;text-align:end}.civic-view textarea{width:100%;resize:vertical}.civic-view h4{margin:0;font-size:max(16px,var(--kit-t-sub))}.civic-view :focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}.civic-nav [data-step-readiness=ready]{border-block-end:3px solid var(--kit-success)}.civic-check[data-document-state=correction]{border-inline-start:3px solid var(--kit-warning)}.civic-check[data-document-state=ready]{border-inline-start:3px solid var(--kit-success)}.civic-view [data-civic-state]{padding:var(--kit-sp-near);background:var(--kit-soft);border-inline-start:3px solid var(--kit-border);margin:0}.civic-view [data-phase=correction]{border-inline-start-color:var(--kit-warning)}.civic-view [data-has-blockers]{display:grid;gap:var(--kit-sp-tight);list-style:none;margin:0;padding:0}.civic-view [data-has-blockers] button{width:100%;text-align:start;border-inline-start:3px solid var(--kit-warning)}';
