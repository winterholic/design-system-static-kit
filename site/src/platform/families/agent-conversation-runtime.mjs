// Internal DOM enhancement for a validated, read-only agent snapshot.
export function attachAgentConversation(doc,data){
 const panels=[...doc.querySelectorAll('[data-purpose="table.inspector"]')];
 if(panels.length!==2||panels.some(p=>p.dataset.agentAttached))return false;
 const [conversation,evidence]=panels.map(p=>p.querySelector('.pf-inspector'));
 if(!conversation||!evidence)return false;
 const make=(tag,value,cls)=>{const n=doc.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n};
 const label={pending:'대기',awaiting:'승인 대기',approved:'승인됨 · 실행 전',running:'실행 중',completed:'완료',failed:'실패',rejected:'거부',cancelled:'취소'};
 const sources=new Map(data.sources.map(s=>[s.id,s])),attachments=new Map(data.attachments.map(a=>[a.id,a]));
 const cited=new Set(data.messages.flatMap(m=>m.sourceIds)),sourceDetails=new Map();
 const feed=make('ol',undefined,'agent-feed');feed.setAttribute('aria-label','대화 메시지');
 const detail=make('div',undefined,'agent-evidence');
 const section=(title)=>{const s=make('section',undefined,'agent-section');s.append(make('h4',title));detail.append(s);return s};
 const sourceSection=section('연결된 출처');
 sourceSection.append(make('p',cited.size+'개 연결 · '+data.messages.filter(m=>m.role==='assistant'&&!m.sourceIds.length).length+'개 출처 없는 AI 응답','agent-count'));
 sourceSection.append(make('p','제공된 기록의 근거이며 내용의 사실성은 별도 검증되지 않았습니다.','agent-muted'));
 if(!cited.size)sourceSection.append(make('p','연결된 출처 없음','agent-muted'));
 for(const s of data.sources.filter(s=>cited.has(s.id))){
  const disclosure=make('details',undefined,'agent-source');
  disclosure.dataset.sourceId=s.id;
  const summary=make('summary',s.title+' · '+s.locator);
  const excerpt=make('blockquote',s.excerpt);
  disclosure.append(summary,excerpt);const back=make('button','인용으로 돌아가기','agent-button agent-citation-back');back.type='button';back.hidden=true;disclosure.append(back);back.addEventListener('click',()=>{const origin=sourceDetails.get(s.id)?.origin;if(origin?.isConnected)origin.focus();});sourceSection.append(disclosure);sourceDetails.set(s.id,{disclosure,summary,back,origin:null});
 }
 const button=(name)=>{const el=make('button',name,'agent-button');el.type='button';return el};
 for(const m of data.messages){
  const item=make('li',undefined,'agent-message');item.dataset.messageId=m.id;item.dataset.role=m.role;
  const h=make('h4',m.role==='user'?'사용자':data.model+' · AI 응답');
  item.append(h,make('p',m.text,'agent-message-text'));
  if(m.sourceIds.length){
   const refs=make('div',undefined,'agent-chips');refs.setAttribute('role','group');refs.setAttribute('aria-label','메시지 인용');
   for(const id of m.sourceIds){
    const source=sources.get(id),b=button(source.title+' · '+source.locator);
    b.dataset.citationId=id;b.addEventListener('click',()=>{const target=sourceDetails.get(id);if(target){target.origin=b;target.back.hidden=false;target.disclosure.open=true;target.summary.focus();}});
    refs.append(b);
   }
   item.append(refs);
  }else if(m.role==='assistant')item.append(make('p','연결된 출처 없음','agent-muted'));
  if(m.attachmentIds.length){
   const list=make('ul',undefined,'agent-attachments');list.setAttribute('aria-label','첨부파일 기록');
   for(const id of m.attachmentIds){const a=attachments.get(id);list.append(make('li',a.name+' · '+(a.status==='available'?'제공됨':'사용 불가')));}
   item.append(list);
  }
  feed.append(item);
 }
 const steps=section('기록된 실행 단계');
 const overview=make('ul',undefined,'agent-state-summary');overview.setAttribute('aria-label','실행 단계 상태별 개수');
 for(const state of Object.keys(label)){const count=data.steps.filter(s=>s.state===state).length;if(!count)continue;const cell=make('li',label[state]+' '+count+'개');cell.dataset.summaryState=state;overview.append(cell);}steps.append(overview);
 const ordered=make('ol',undefined,'agent-steps');ordered.setAttribute('aria-label','실행 단계');
 for(const step of data.steps){
  const item=make('li',undefined,'agent-step');item.dataset.stepId=step.id;item.dataset.recordedState=step.state;
  const heading=make('div',undefined,'agent-step-heading');const state=make('span',label[step.state],'agent-state');state.dataset.stepState=step.state;heading.append(make('strong',step.label),state);item.append(heading);
  if(step.dependsOn.length)item.append(make('p','선행 단계: '+step.dependsOn.map(id=>data.steps.find(s=>s.id===id).label).join(', '),'agent-muted'));
  const events=data.events.filter(e=>e.stepId===step.id);
  if(events.length){
   const list=make('details',undefined,'agent-step-events');list.append(make('summary','기록된 이벤트 '+events.length+'건'));
   const ol=make('ol');for(const e of events)ol.append(make('li','+'+e.at+' ms · '+label[e.kind]+' · '+e.summary));list.append(ol);item.append(list);
  }else item.append(make('p','기록된 이벤트 없음','agent-muted'));
  if(step.state==='awaiting'){
   const preview=make('div',undefined,'agent-approval');preview.setAttribute('role','group');preview.setAttribute('aria-label',step.label+' 승인 시연');
   preview.append(make('p','로컬 승인 시연 · 기록 변경 및 실제 실행 없음','agent-muted'));
   const actions=make('div',undefined,'agent-chips'),approve=button('승인 시연'),reject=button('거부 시연'),reset=button('시연 초기화');
   approve.setAttribute('aria-pressed','false');reject.setAttribute('aria-pressed','false');
   const status=make('p','선택 없음 · 기록된 상태: 승인 대기','agent-muted');status.setAttribute('role','status');status.dataset.approvalPreview=step.id;
   const decide=choice=>{approve.setAttribute('aria-pressed',String(choice==='approve'));reject.setAttribute('aria-pressed',String(choice==='reject'));status.textContent=(choice==='approve'?'로컬 승인 선택':choice==='reject'?'로컬 거부 선택':'선택 없음')+' · 기록된 상태: 승인 대기';};
   approve.addEventListener('click',()=>decide('approve'));reject.addEventListener('click',()=>decide('reject'));reset.addEventListener('click',()=>decide(''));
   actions.append(approve,reject,reset);preview.append(actions,status);item.append(preview);
  }
  ordered.append(item);
 }
 steps.append(ordered);
 conversation.replaceWith(feed);evidence.replaceWith(detail);
 panels.forEach(p=>p.dataset.agentAttached='true');return true;
}
export const AGENT_CONVERSATION_CSS = '.agent-feed,.agent-steps,.agent-attachments{list-style:none;padding:0;margin:0;min-width:0;display:grid;gap:var(--kit-sp-item)}.agent-feed h4,.agent-evidence h4{margin:0;font:600 max(16px,var(--kit-t-sub))/1.4 var(--kit-heading);overflow-wrap:anywhere}.agent-message{display:grid;gap:var(--kit-sp-near);min-width:0;padding-block:var(--kit-sp-item);border-block-end:1px solid var(--kit-border)}.agent-message[data-role=user]{padding:var(--kit-sp-item);background:var(--kit-soft);border:1px solid var(--kit-border);border-radius:var(--kit-radius)}.agent-message-text{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65}.agent-muted,.agent-state{color:var(--kit-muted);font-size:max(12px,var(--kit-t-small));overflow-wrap:anywhere}.agent-attachments li{border:1px solid var(--kit-border);border-radius:var(--kit-radius);padding:var(--kit-sp-near);overflow-wrap:anywhere}.agent-chips{display:flex;flex-wrap:wrap;gap:var(--kit-sp-tight);min-width:0}.agent-button{font:inherit;color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius);padding:var(--kit-sp-near);min-height:44px;max-width:100%;overflow-wrap:anywhere;text-align:start;cursor:pointer}.agent-button[aria-pressed=true]{background:var(--kit-soft);border-color:var(--kit-action);font-weight:600}.agent-evidence,.agent-section,.agent-step,.agent-approval{display:grid;gap:var(--kit-sp-near);min-width:0}.agent-section+.agent-section{border-block-start:1px solid var(--kit-border);padding-block-start:var(--kit-sp-item)}.agent-step{border-inline-start:2px solid var(--kit-border);padding-inline-start:var(--kit-sp-item)}.agent-step-heading{display:flex;flex-wrap:wrap;justify-content:space-between;gap:var(--kit-sp-tight);overflow-wrap:anywhere}.agent-source summary,.agent-step-events summary{cursor:pointer;min-height:44px;align-content:center;overflow-wrap:anywhere}.agent-source blockquote{margin:0;padding:var(--kit-sp-near);border-inline-start:2px solid var(--kit-border);overflow-wrap:anywhere}.agent-step-events ol{padding-inline-start:1.5em;margin:0;overflow-wrap:anywhere}.agent-approval{border:1px solid var(--kit-border);padding:var(--kit-sp-near);border-radius:var(--kit-radius)}.agent-feed :focus-visible,.agent-evidence :focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}.agent-count{font-weight:650;font-variant-numeric:tabular-nums}.agent-state-summary{display:flex;flex-wrap:wrap;gap:var(--kit-sp-tight);list-style:none;padding:0;margin:0}.agent-state-summary li,.agent-state[data-step-state]{border:1px solid var(--kit-border);border-radius:var(--kit-radius);padding:var(--kit-sp-tight) var(--kit-sp-near);background:var(--kit-soft);font-weight:600;overflow-wrap:anywhere}.agent-state-summary [data-summary-state=failed],.agent-state[data-step-state=failed],.agent-state-summary [data-summary-state=rejected],.agent-state[data-step-state=rejected]{border-inline-start:3px solid var(--kit-danger)}.agent-state-summary [data-summary-state=awaiting],.agent-state[data-step-state=awaiting]{border-inline-start:3px solid var(--kit-warning)}.agent-state-summary [data-summary-state=completed],.agent-state[data-step-state=completed]{border-inline-start:3px solid var(--kit-success)}.agent-source .agent-citation-back{margin-block-start:var(--kit-sp-near)}.agent-source .agent-citation-back[hidden]{display:none}';
