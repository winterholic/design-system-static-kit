import {defineVisualLanguage,VISUAL_LANGUAGES} from './visual.mjs';
import {FAMILIES} from '../data/families.mjs';
import {definePlatformMaterial} from '../contract.mjs';
import {createPlatform,PLATFORM_CHECKS,createPurposeFamilyVisualCheck} from '../examples/minimal.mjs';

// Candidate-only fixed, authored traits. No caller-supplied CSS, no mutation of the released 12.
// Candidate overrides precede base/purpose styles in the emitted CSS. A repeated scope
// wins against base shape/appearance rules and the shared elevated-card rule without !important.
const scope=k=>(':is([data-family='+k+'],[data-family='+k+'] *)').repeat(2);
const emphasis=(secondary,tertiary='ghost')=>({primary:'solid',secondary,emphasis:'solid',tertiary});
const variants={
 swiss:{label:'Swiss Grid',summary:'기준선과 타이포 위계 중심의 국제주의 편집 구조. 직각, 넓은 정렬 여백, 아래 규칙선.',density:'spacious',
  traits:{corner:'square',border:{width:0,tone:'border'},rule:{width:2,tone:'text'},shadow:'flat',surface:{fill:'surface'},controlHeight:42,controlPadX:24,padding:'inset',gap:'item',cellPadY:10,icon:'line-square',buttonEmphasis:emphasis('outline'),state:{focusWidth:3,focusOffset:4},cardStructure:{appearance:'flat',shape:'soft',accentBar:0},navExpression:{appearance:'underline',shape:'soft'},motion:'none',type:{titleWeight:800,labelCase:'none',labelTrack:'-.035em',statScale:1.35,controlWeight:650}},
  preset:{button:{shape:'square'},input:{appearance:'underline',shape:'soft'},modal:{appearance:'outline',shape:'square'},tabs:{appearance:'underline',shape:'soft'},tooltip:{appearance:'inverse',shape:'square'},feedback:{appearance:'plain',shape:'square'},select:{shape:'square'}},
  css:k=>'.kit-ctl-card'+scope(k)+'{border-block-start:2px solid var(--kit-text);border-inline:0;border-block-end:0}.kit-ctl-nav-link'+scope(k)+'{text-align:start}.pf-table-head'+scope(k)+'{border-block-end:2px solid var(--kit-text);padding-block-end:var(--kit-sp-near)}',
  layout:'swiss'},
 terminal:{label:'Terminal Rail',summary:'개발 도구와 관측 화면의 낮은 밀도 비용, 분절 내비와 연속 상태선. 실제 터미널이나 명령 실행 아님.',density:'compact',
  traits:{corner:'square',border:{width:1,tone:'text'},rule:{width:1,tone:'strong'},shadow:'flat',surface:{fill:'surface'},controlHeight:32,controlPadX:10,padding:'near',gap:'tight',cellPadY:5,icon:'line-square',buttonEmphasis:emphasis('soft'),state:{focusWidth:2,focusOffset:2},cardStructure:{appearance:'outline',shape:'square',accentBar:3},navExpression:{appearance:'block',shape:'square'},motion:'none',type:{titleWeight:600,labelCase:'uppercase',labelTrack:'.035em',statScale:.92,controlWeight:500}},
  preset:{button:{shape:'square'},input:{appearance:'filled',shape:'square'},modal:{appearance:'filled',shape:'square'},tabs:{appearance:'segmented',shape:'square'},tooltip:{appearance:'surface',shape:'square'},feedback:{appearance:'solid',shape:'square'},select:{shape:'square'}},
  css:k=>'.kit-ctl-card'+scope(k)+'{border-inline-start:3px solid var(--kit-action)}.kit-ctl-tab'+scope(k)+'{border-block-end:1px solid var(--kit-border)}.pf-table-head'+scope(k)+'{font-variant-numeric:tabular-nums;border-block-end:1px dashed var(--kit-border)}',
  layout:'terminal'},
 retro:{label:'Retro Instrument',summary:'계기판처럼 구획된 면과 이중 윤곽, 물리 버튼을 연상시키는 분절된 컨트롤.',density:'comfortable',
  traits:{corner:'subtle',border:{width:2,tone:'strong'},rule:{width:1,tone:'text'},shadow:'hard',surface:{fill:'soft'},controlHeight:40,controlPadX:18,padding:'item',gap:'near',cellPadY:9,icon:'line-bold',buttonEmphasis:emphasis('soft'),state:{focusWidth:3,focusOffset:3},cardStructure:{appearance:'filled',shape:'soft',accentBar:4},navExpression:{appearance:'block',shape:'soft'},motion:'none',type:{titleWeight:750,labelCase:'uppercase',labelTrack:'.045em',statScale:1.12,controlWeight:750}},
  preset:{button:{shape:'soft'},input:{appearance:'outline',shape:'soft'},modal:{appearance:'filled',shape:'soft'},tabs:{appearance:'segmented',shape:'soft'},tooltip:{appearance:'inverse',shape:'soft'},feedback:{appearance:'solid',shape:'soft'},select:{shape:'soft'}},
  css:k=>'.kit-ctl-card'+scope(k)+'{border:3px double var(--kit-border)}.kit-ctl-button'+scope(k)+':not([data-appearance=link]){border-block-end-width:3px}.pf-table-head'+scope(k)+'{border-block:3px double var(--kit-border);padding-block:var(--kit-sp-near)}',
  layout:'retro'},
 organic:{label:'Organic Flow',summary:'비대칭 모서리와 여유로운 흐름, 낮은 시각적 마찰. 콘텐츠와 상태의 의미는 유지.',density:'spacious',
  traits:{corner:'bubble',border:{width:0,tone:'border'},rule:{width:1,tone:'border'},shadow:'soft',surface:{fill:'card-hover'},controlHeight:46,controlPadX:26,padding:'inset',gap:'item',cellPadY:11,icon:'line-fine',buttonEmphasis:emphasis('soft'),state:{focusWidth:3,focusOffset:2},cardStructure:{appearance:'filled',shape:'round',accentBar:0},navExpression:{appearance:'pill',shape:'pill'},motion:'subtle',type:{titleWeight:550,labelCase:'none',labelTrack:'.015em',statScale:1.18,controlWeight:550}},
  preset:{button:{shape:'pill'},input:{appearance:'filled',shape:'soft'},modal:{appearance:'filled',shape:'round'},tabs:{appearance:'pill',shape:'soft'},tooltip:{appearance:'inverse',shape:'pill'},feedback:{appearance:'plain',shape:'soft'},select:{shape:'pill'}},
  css:k=>'.kit-ctl-card'+scope(k)+'{border-radius:var(--kit-radius) calc(var(--kit-radius)*.4) var(--kit-radius) calc(var(--kit-radius)*.65)}.kit-ctl-button'+scope(k)+'{border-radius:999px}.pf-table-head'+scope(k)+'{padding-block:var(--kit-sp-near);border-block-end:1px solid var(--kit-border)}',
  layout:'organic'},
 sculpted:{label:'Sculpted Surface',summary:'외부 그림자와 안쪽 음영을 구분하는 촉각적 표면. 명확한 경계와 포커스는 제거하지 않음.',density:'comfortable',
  traits:{corner:'round',border:{width:1,tone:'border'},rule:{width:1,tone:'strong'},shadow:'soft',layers:{rest:'soft',float:'lifted'},surface:{fill:'surface'},controlHeight:44,controlPadX:22,padding:'insetS',gap:'item',cellPadY:7,icon:'solid',buttonEmphasis:emphasis('outline'),state:{focusWidth:4,focusOffset:1},cardStructure:{appearance:'elevated',shape:'round',accentBar:2},navExpression:{appearance:'block',shape:'soft'},motion:'subtle',type:{titleWeight:650,labelCase:'none',labelTrack:'.025em',statScale:1.08,controlWeight:600}},
  preset:{button:{shape:'soft'},input:{appearance:'filled',shape:'soft'},modal:{appearance:'elevated',shape:'round'},tabs:{appearance:'segmented',shape:'soft'},tooltip:{appearance:'inverse',shape:'soft'},feedback:{appearance:'outline',shape:'soft'},select:{shape:'soft'}},
  css:k=>'.kit-ctl-card'+scope(k)+'{box-shadow:var(--pf-elev-rest),inset 0 1px 0 var(--kit-border)}.kit-ctl-button'+scope(k)+':not([data-appearance=link]){box-shadow:inset 0 -2px 0 color-mix(in srgb,var(--kit-text) 12%,transparent)}.kit-ctl-input-box'+scope(k)+'{box-shadow:inset 0 1px 3px var(--kit-shade)}',
  layout:'sculpted'}
};
const base=FAMILIES.find(f=>f.id==='family:quiet');
const baseNames={button:'button-control',input:'input-control',modal:'modal-dialog',tabs:'tabs-control',tooltip:'tooltip',feedback:'feedback-message',select:'select-control'};
const authored=Object.entries(variants).map(([name,s])=>{
 const key='study-'+name,id='family:'+key,language=defineVisualLanguage(id,{key,summary:s.summary,traits:s.traits,scopeCss:s.css(key)});
 const members=structuredClone(base.members);
 for(const [k,p] of Object.entries(s.preset))members['base-component:'+baseNames[k]].preset=p;
 members['base-component:card-surface'].preset=language.members.card;members['base-component:navigation-menu'].preset=language.members.nav;
 const record=definePlatformMaterial({...base,id,label:s.label,contexts:['dashboard'],tags:[key],relations:[],quality:{status:'draft',evidence:[]},members,shape:language.shape,density:s.density});
 return {id,record,language,label:s.label,summary:s.summary,layout:s.layout};
});
export const STUDY_FAMILIES=Object.freeze(authored.map(({id,label,summary,layout})=>Object.freeze({id,label,summary,layout,status:'candidate'})));
export const STUDY_VISUALS=Object.freeze({...VISUAL_LANGUAGES,...Object.fromEntries(authored.map(x=>[x.id,x.language]))});
export const STUDY_RECORDS=Object.freeze(authored.map(x=>x.record));
export function createVisualStudyEnvironment(){
 const check=createPurposeFamilyVisualCheck(STUDY_VISUALS);
 return {...createPlatform({records:STUDY_RECORDS,checks:PLATFORM_CHECKS.map(c=>c.id==='purpose-family-visual'?check:c)}),visuals:STUDY_VISUALS};
}
