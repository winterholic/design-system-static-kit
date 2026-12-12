export function attachExpression(doc,input,api){
 const panels=[...doc.querySelectorAll('[data-purpose="table.inspector"]')];if(panels.length!==2||panels.some(p=>p.dataset.expressionAttached))return false;
 const [a,b]=panels.map(p=>p.querySelector('.pf-inspector'));if(!a||!b)return false;
 const make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const section=(label)=>{const e=make('section',undefined,'expr-view');e.setAttribute('aria-label',label);return e;};
 const view=section('표현 작업 공간'),detail=section('데이터 상세'),body=make('div'),status=make('p');status.setAttribute('role','status');
 const summary=make('p'),out=make('textarea');out.readOnly=true;out.rows=5;out.setAttribute('aria-label','표현 초안 JSON');const disclosure=make('details');disclosure.append(make('summary','재생 가능한 기록 JSON'),out);
 const btn=(label,fn,disabled=false)=>{const el=make('button',label);el.type='button';el.disabled=disabled;el.addEventListener('click',fn);return el;};
 let data=api.normalizeExpression(input),selected=null;
 const svg=(w,h)=>{const s=doc.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 '+w+' '+h);s.setAttribute('aria-hidden','true');s.classList.add('expr-svg');return s;};
 const shape=(s,tag,attrs)=>{const e=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));s.append(e);return e;};
 const color=t=>'var(--kit-'+t+')';
 const apply=op=>{try{data=api.editExpression(data,op);render();status.textContent='로컬 초안 반영';}catch(e){status.textContent=e.message;}};
 const choose=id=>{selected=id;render();body.querySelector('[data-selected=true]')?.focus();};
 function selectable(label,id){const e=btn(label,()=>choose(id));e.dataset.selected=String(selected===id);e.setAttribute('aria-pressed',String(selected===id));return e;}
 function table(headers,rows){const wrap=make('div',undefined,'expr-scroll'),t=make('table'),head=make('thead'),tr=make('tr');for(const h of headers){const th=make('th',h);th.scope='col';tr.append(th);}head.append(tr);const tb=make('tbody');for(const row of rows){const tr=make('tr');row.forEach((v,i)=>{const el=make(i===0?'th':'td',String(v));if(i===0)el.scope='row';tr.append(el);});tb.append(tr);}t.append(head,tb);wrap.append(t);return wrap;}
 const val=x=>x===null?'미수집':String(x);
 function render(){
  body.replaceChildren();summary.replaceChildren();const d=data.data,k=data.kind;
  out.value=JSON.stringify({version:1,kind:'expression',mode:api.mode,input:data},null,2);
  if(k==='waveform'){
   if(!d.samples.length){body.append(make('p','파형 기록 없음'));summary.textContent='미디어 미수집';return;}
   const s=svg(320,120);shape(s,'line',{x1:0,y1:60,x2:320,y2:60,stroke:color('border')});
   const step=320/d.samples.length;d.samples.forEach((v,i)=>shape(s,'rect',{x:i*step,y:60-v*.5,width:Math.max(1,step*.7),height:Math.max(1,v),fill:color('action')}));
   shape(s,'line',{x1:320*d.position/d.duration,y1:0,x2:320*d.position/d.duration,y2:120,stroke:color('warning'),'stroke-width':2});
   const range=make('input');range.type='range';range.min='0';range.max=String(d.duration);range.value=String(d.position);range.setAttribute('aria-label','모의 재생 위치');range.addEventListener('input',()=>{const v=Number(range.value);data=api.editExpression(data,{kind:'seek',position:v});const line=s.lastElementChild;line.setAttribute('x1',String(320*v/d.duration));line.setAttribute('x2',String(320*v/d.duration));summary.textContent=v+' / '+d.duration+'초 · 실제 오디오 재생 없음';out.value=JSON.stringify({version:1,kind:'expression',mode:api.mode,input:data},null,2);});
   body.append(s,range,make('p','기록된 진폭 표본 · 재생 위치만 조작'));summary.textContent=d.position+' / '+d.duration+'초 · 실제 오디오 재생 없음';
  }else if(k==='layers'){
   const s=svg(320,230);shape(s,'rect',{x:0,y:0,width:320,height:230,fill:color('sunken')});
   for(const l of d.layers)if(l.visible)shape(s,'rect',{x:l.x*3.2,y:l.y*2.3,width:l.w*3.2,height:l.h*2.3,fill:color(l.tone),opacity:.75,stroke:selected===l.id?color('text'):'none','stroke-width':2});
   body.append(s);const list=make('div',undefined,'expr-list');for(const l of [...d.layers].reverse())list.append(selectable(l.label+' · '+(l.visible?'표시':'숨김')+(l.locked?' · 잠김':''),l.id));body.append(list);
   const l=d.layers.find(x=>x.id===selected);summary.textContent=l?l.label+' · '+l.w+' × '+l.h+' · '+(l.locked?'잠김':'편집 가능'):'레이어를 선택하세요';
   if(l){const controls=make('div',undefined,'expr-list');for(const [op,label] of [['toggle','표시 전환'],['raise','앞으로'],['lower','뒤로']])controls.append(btn(label,()=>apply({kind:op,id:l.id}),l.locked));body.append(controls);}
  }else if(k==='inventory'){
   const grid=make('div',undefined,'expr-grid');for(let i=1;i<=d.capacity;i++){const item=d.items.find(x=>x.slot===i);if(item){const el=selectable(i+' · '+item.label+' ×'+item.quantity,item.id);el.dataset.rarity=item.rarity;grid.append(el);}else grid.append(make('div',i+' · 빈 슬롯','expr-empty'));}body.append(grid);
   const item=d.items.find(x=>x.id===selected);summary.textContent=item?item.label+' · '+item.quantity+'개 · '+item.rarity:'사용 '+d.items.length+' / '+d.capacity+' 슬롯';
  }else if(k==='portfolio'){
   const grid=make('div',undefined,'expr-works');for(const w of d.works){const card=selectable(w.label,w.id);const art=make('span',undefined,'expr-art');art.dataset.ratio=w.ratio;art.style.setProperty('--expr-art',color(w.tone));art.setAttribute('aria-hidden','true');card.prepend(art);card.append(make('span',String(w.year)));grid.append(card);}body.append(grid);if(!d.works.length)body.append(make('p','작품 없음'));
   const w=d.works.find(x=>x.id===selected);summary.textContent=w?w.label+' · '+w.year+' · '+w.description:'합성 기하학 견본 · 작품을 선택하세요';
  }else if(k==='matrix'){
   const p=api.planExpression(data),all=p.flatMap(r=>r.values).filter(v=>v!==null),min=Math.min(0,...all),max=Math.max(0,...all),span=max-min||1;
   const t=table(['관측',...d.columns.map(c=>c.label)],p.map(r=>[r.label,...r.values.map(val)]));
   t.querySelectorAll('tbody tr').forEach((tr,i)=>[...tr.querySelectorAll('td')].forEach((td,j)=>{const v=p[i].values[j];if(v!==null){td.style.setProperty('--expr-cell',String(Math.round((v-min)/span*35)));td.classList.add('expr-cell');}else td.classList.add('expr-missing');}));
   body.append(t);if(!p.length)body.append(make('p','관측 기록 없음'));summary.textContent='단위 '+d.unit+' · 관측 '+all.length+'개 · 미수집 '+(p.length*d.columns.length-all.length)+'개 · 숫자와 색을 함께 표시';
  }else{
   const p=api.planExpression(data),valid=p.filter(r=>r.value!==null),lo=Math.min(0,...valid.map(r=>r.low)),hi=Math.max(0,...valid.map(r=>r.high)),span=hi-lo||1;
   const x=v=>24+(v-lo)/span*272,s=svg(320,Math.max(64,p.length*28+38));
   shape(s,'line',{x1:x(0),y1:4,x2:x(0),y2:p.length*28+12,stroke:color('border'),'stroke-dasharray':'3 3'});
   p.forEach((r,i)=>{if(r.value===null)return;const y=18+i*28;shape(s,'line',{x1:x(r.low),x2:x(r.high),y1:y,y2:y,stroke:color('text'),'stroke-width':2});for(const v of [r.low,r.high])shape(s,'line',{x1:x(v),x2:x(v),y1:y-5,y2:y+5,stroke:color('text')});if(k==='boxplot')shape(s,'rect',{x:x(r.q1),y:y-8,width:Math.max(1,x(r.q3)-x(r.q1)),height:16,fill:color('info'),opacity:.45,stroke:color('text')});shape(s,'circle',{cx:x(r.value),cy:y,r:4,fill:color('action')});});
   const axis=make('p',lo+' — '+hi+' '+d.unit+' · 0 기준선','expr-axis');
   body.append(s,axis,table(k==='boxplot'?['그룹','n','최소','Q1','중앙값','Q3','최대']:['그룹','하한','관측','상한'],p.map(r=>k==='boxplot'?[r.label,r.count,val(r.low),val(r.q1),val(r.value),val(r.q3),val(r.high)]:[r.label,val(r.low),val(r.value),val(r.high)])));
   if(!valid.length)body.append(make('p','측정 기록 없음'));summary.textContent=k==='boxplot'?'선형 보간 분위수 · 수염은 최솟값/최댓값 (이상치 분류 아님) · '+d.unit:'제공된 하한·관측·상한 · 신뢰 수준을 추정하지 않음 · '+d.unit;
  }
 }
 view.append(body,status);detail.append(summary,disclosure);a.replaceWith(view);b.replaceWith(detail);panels.forEach(p=>p.dataset.expressionAttached='true');render();return true;
}
export const EXPRESSION_CSS='.expr-view,.expr-view>div{display:grid;gap:var(--kit-sp-near);min-width:0;overflow-wrap:anywhere}.expr-view button{font:inherit;min-height:44px;min-width:44px;max-width:100%;padding:var(--kit-sp-near);background:var(--kit-surface);color:var(--kit-text);border:1px solid var(--kit-border);border-radius:var(--kit-radius);cursor:pointer;overflow-wrap:anywhere}.expr-view button[aria-pressed=true]{border-color:var(--kit-action);box-shadow:inset 0 0 0 1px var(--kit-action)}.expr-view button:disabled{opacity:.6;cursor:not-allowed}.expr-view :focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}.expr-view textarea,.expr-view input[type=range]{width:100%;box-sizing:border-box;min-width:0;accent-color:var(--kit-action)}.expr-svg{width:100%;height:auto;display:block;background:var(--kit-sunken)}.expr-list{display:flex;flex-wrap:wrap;gap:var(--kit-sp-tight)}.expr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,7rem),1fr));gap:var(--kit-sp-tight)}.expr-empty{padding:var(--kit-sp-near);border:1px dashed var(--kit-border);min-height:44px;display:grid;place-items:center;color:var(--kit-muted)}.expr-works{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr));gap:var(--kit-sp-near);align-items:start}.expr-works button{display:grid;text-align:start;gap:var(--kit-sp-tight)}.expr-art{display:block;aspect-ratio:1;background:linear-gradient(125deg,var(--expr-art) 50%,var(--kit-sunken) 50%)}.expr-art[data-ratio=wide]{aspect-ratio:16/9}.expr-art[data-ratio=tall]{aspect-ratio:3/4}.expr-scroll{overflow:auto;max-width:100%;min-width:0}.expr-scroll table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}.expr-scroll :is(th,td){text-align:start;padding:var(--kit-sp-near);border-bottom:1px solid var(--kit-border);white-space:nowrap}.expr-scroll td{text-align:end}.expr-cell{background:color-mix(in srgb,var(--kit-action) calc(var(--expr-cell)*1%),var(--kit-surface))}.expr-missing{color:var(--kit-muted)}.expr-axis{font-variant-numeric:tabular-nums}';
