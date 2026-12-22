export function attachAssessment(doc,input,api){
 const panels=[...doc.querySelectorAll('[data-purpose="table.inspector"]')];if(panels.length!==2||panels.some(p=>p.dataset.assessmentAttached))return false;
 const [a,b]=panels.map(p=>p.querySelector('.pf-inspector'));if(!a||!b)return false;
 const make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const questionPanel=make('section',undefined,'assessment-view');questionPanel.setAttribute('aria-label','시험 문항 작업 공간');
 const progressPanel=make('section',undefined,'assessment-view');progressPanel.setAttribute('aria-label','응답 및 결과 작업 공간');
 const nav=make('div',undefined,'assessment-nav');nav.setAttribute('role','group');nav.setAttribute('aria-label','문항 이동');
 const body=make('div',undefined,'assessment-body'),state=make('p');state.setAttribute('role','status');state.dataset.assessmentState='true';
 const progress=make('progress');progress.setAttribute('aria-label','응답 진행률');progress.max=input.questions.length;
 const summary=make('p'),score=make('p',undefined,'assessment-score'),message=make('p');message.setAttribute('role','status');message.dataset.assessmentMessage='true';
 const button=s=>{const b=make('button',s);b.type='button';return b;};
 const prev=button('이전 문항'),next=button('다음 문항'),advance=button('30초 진행 (모의)'),expire=button('시간 종료 (모의)'),submit=button('제출'),retry=button('재시험');
 const confirm=make('input');confirm.type='checkbox';const confirmLabel=make('label','미응답 문항을 포함해 제출');confirmLabel.prepend(confirm);
 const output=make('textarea');output.readOnly=true;output.rows=5;output.setAttribute('aria-label','시험 초안 JSON');
 const details=make('details');details.append(make('summary','재생 가능한 기록 JSON'),output);
 let data=api.normalizeAssessment(input),index=0;
 const labels={draft:'진행 중',submitted:'제출됨',expired:'시간 종료'};
 function apply(op){try{data=api.editAssessment(data,op);confirm.checked=false;if(op.kind==='retry')index=0;render();message.textContent='로컬 기록 반영 · 실제 성적 저장 없음';}catch(e){message.textContent=e.message;}}
 function render(){
  const p=api.planAssessment(data),q=data.questions[index],row=p.rows[index],draft=data.state==='draft';
  nav.replaceChildren(...data.questions.map((q,i)=>{const r=p.rows[i],btn=button(String(i+1));btn.dataset.questionId=q.id;btn.dataset.answerState=draft?(r.answer?'answered':'unanswered'):r.result;btn.setAttribute('aria-current',i===index?'step':'false');btn.setAttribute('aria-label',(i+1)+'번 문항 · '+(draft?(r.answer?'응답함':'미응답'):({correct:'정답',incorrect:'오답',unanswered:'미응답'}[r.result])));btn.addEventListener('click',()=>{index=i;render();nav.querySelector('[aria-current=step]')?.focus();});return btn;}));
  const field=make('fieldset'),legend=make('legend',(index+1)+'번 · '+q.points+'점 — '+q.prompt);field.append(legend);
  for(const o of q.options){const label=make('label',o.label,'assessment-choice'),radio=make('input');radio.type='radio';radio.name='assessment-answer';radio.value=o.id;radio.checked=row.answer===o.id;radio.disabled=!draft;radio.addEventListener('change',()=>{if(radio.checked){apply({kind:'answer',questionId:q.id,optionId:o.id});body.querySelector('input:checked')?.focus();}});label.prepend(radio);field.append(label);}
  body.replaceChildren(field);
  if(draft){const clear=button('응답 지우기');clear.disabled=row.answer===null;clear.addEventListener('click',()=>apply({kind:'answer',questionId:q.id,optionId:null}));body.append(clear);}
  else {const result=make('p',({correct:'정답',incorrect:'오답',unanswered:'미응답'}[row.result])+' · '+row.earned+'/'+row.points+'점','assessment-result');result.dataset.answerState=row.result;body.append(result,make('p','정답: '+q.options.find(o=>o.id===q.correct).label),make('p',q.explanation));}
  prev.disabled=index===0;next.disabled=index===data.questions.length-1;advance.disabled=!draft;expire.disabled=!draft;submit.disabled=!draft;confirm.disabled=!draft;retry.disabled=!p.canRetry;confirmLabel.hidden=!draft||p.unanswered===0;
  state.dataset.phase=data.state;state.textContent=labels[data.state]+' · '+data.attempt+'/'+data.maxAttempts+'회 · 남은 모의 시간 '+p.remaining+'초';
  progress.value=p.answered;summary.textContent='응답 '+p.answered+' / '+data.questions.length+' · 미응답 '+p.unanswered;
  score.dataset.graded=String(p.score!==null);score.textContent=p.score===null?'제출 전 미채점':'결과 '+p.score+' / '+p.possible+'점';
  output.value=JSON.stringify({version:1,mode:api.mode,input:data},null,2);
 }
 prev.addEventListener('click',()=>{index--;render();});next.addEventListener('click',()=>{index++;render();});
 advance.addEventListener('click',()=>apply({kind:'advance',seconds:30}));expire.addEventListener('click',()=>apply({kind:'advance',seconds:api.planAssessment(data).remaining}));
 submit.addEventListener('click',()=>apply({kind:'submit',confirmUnanswered:confirm.checked}));retry.addEventListener('click',()=>apply({kind:'retry'}));
 const paging=make('div',undefined,'assessment-nav');paging.append(prev,next);
 questionPanel.append(make('p','합성 학습용 문항입니다. 실제 시험 감독이나 시간 측정은 하지 않습니다.','assessment-note'),nav,body,paging);
 progressPanel.append(state,progress,summary,score,confirmLabel,submit,advance,expire,retry,message,details);
 a.replaceWith(questionPanel);b.replaceWith(progressPanel);panels.forEach(p=>p.dataset.assessmentAttached='true');render();return true;
}
export const ASSESSMENT_CSS='.assessment-view,.assessment-body{display:grid;gap:var(--kit-sp-near);min-width:0;overflow-wrap:anywhere}.assessment-note{color:var(--kit-muted);font-size:max(14px,var(--kit-t-small))}.assessment-view [hidden]{display:none!important}.assessment-nav{display:flex;flex-wrap:wrap;gap:var(--kit-sp-tight)}.assessment-view button{min-height:44px;min-width:44px;max-width:100%;padding:var(--kit-sp-near);font:inherit;color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius);cursor:pointer;overflow-wrap:anywhere}.assessment-view button:disabled{opacity:.6;cursor:not-allowed}.assessment-nav button[aria-current=step]{border-color:var(--kit-action);box-shadow:inset 0 0 0 1px var(--kit-action)}.assessment-view fieldset{display:grid;gap:var(--kit-sp-tight);min-width:0;padding:0;border:0;margin:0}.assessment-view legend{font-weight:650;padding:0;margin-block-end:var(--kit-sp-near);max-width:100%;overflow-wrap:anywhere}.assessment-view label{display:flex;align-items:center;gap:var(--kit-sp-near);min-height:44px;overflow-wrap:anywhere}.assessment-choice{padding:var(--kit-sp-near);border:1px solid var(--kit-border);border-radius:var(--kit-radius)}.assessment-choice:has(input:checked){border-color:var(--kit-action)}.assessment-view input{accent-color:var(--kit-action);width:20px;height:20px;flex:none}.assessment-view progress{width:100%;accent-color:var(--kit-action)}.assessment-score{font-weight:650;font-variant-numeric:tabular-nums}.assessment-view textarea{box-sizing:border-box;width:100%;min-width:0;background:var(--kit-sunken);color:var(--kit-text);border:1px solid var(--kit-border)}.assessment-view :focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}.assessment-nav [data-answer-state=answered],.assessment-nav [data-answer-state=correct]{border-block-end:3px solid var(--kit-success)}.assessment-nav [data-answer-state=incorrect]{border-block-end:3px solid var(--kit-danger)}.assessment-nav [data-answer-state=unanswered]{border-style:dashed}.assessment-result,.assessment-view [data-assessment-state],.assessment-score[data-graded=true]{margin:0;padding:var(--kit-sp-near);background:var(--kit-soft);border-inline-start:3px solid var(--kit-border)}.assessment-result[data-answer-state=correct]{border-inline-start-color:var(--kit-success)}.assessment-result[data-answer-state=incorrect]{border-inline-start-color:var(--kit-danger)}.assessment-view [data-phase=expired]{border-inline-start-color:var(--kit-warning)}.assessment-view [data-phase=submitted]{border-inline-start-color:var(--kit-success)}.assessment-nav button[aria-current=step]{border-style:solid}.assessment-score[data-graded=true]{font-size:max(20px,var(--kit-t-sub))}';
