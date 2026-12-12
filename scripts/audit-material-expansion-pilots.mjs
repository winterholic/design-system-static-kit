#!/usr/bin/env node
// EXP-00: compare existing material combinations on actual public page assembly.
// A positive result proves placement, content and byte replay only, not workflow
// behavior, visual quality or a new component. Rejected routes are evidence.
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {getPurposeFamily} from '../src/platform/families/index.mjs';
import {assembleDesign, compileBlueprint} from '../src/service/index.mjs';

function material(id, slot, content, props = {}, variant = {}) {
  const family = getPurposeFamily(id);
  if (!family) throw new Error('Pilot material missing: ' + id);
  const example = structuredClone(family.example);
  return {purpose: id, slot, variant: {...example.variant, ...variant},
    props: {...example.props, ...props}, content: {...example.content, ...content}};
}
const order = {
  title: '재고 조정 작업 목록', selected: ['ord-b'],
  columns: [{id:'order',label:'주문 번호'},{id:'customer',label:'공급처'},
    {id:'amount',label:'금액',kind:'number',prefix:'₩'},{id:'status',label:'상태',kind:'status'},
    {id:'date',label:'주문일'},{id:'warehouse',label:'물류 센터'}],
  rows: [{id:'ord-a',order:'PO-8061',customer:'서부 산업 자재',amount:128000,status:'검토 완료',date:'2026-12-11',warehouse:'인천 제2센터'},
    {id:'ord-b',order:'PO-8062',customer:'동부 정밀 부품',amount:54000,status:'부분 실패',date:'2026-12-12',warehouse:'평택 제1센터'}],
  sort: {column:'amount',direction:'descending'},
  bulkActions: [{label:'선택 주문 검토'}],
  tones: {'검토 완료':'success','부분 실패':'danger'}
};
const tree = {title:'저장소 파일',items:[{id:'src',label:'src'},
  {id:'api',parent:'src',label:'services/inventory/reconcile.mjs'},
  {id:'test',label:'tests'},{id:'spec',parent:'test',label:'reconcile.test.mjs'}]};
const diff = {title:'재고 조정 변경',beforeLabel:'이전',afterLabel:'변경',
  before:'const retry = 1;',after:'const retry = 3;'};
const log = {title:'빌드 및 요청 로그',rows:[{id:'log-a',time:'10:42:01',level:'INFO',message:'inventory validation started'},
  {id:'log-b',time:'10:42:08',level:'ERROR',message:'UPSTREAM_TIMEOUT after 3 retries'}]};
const headers = {title:'요청 헤더',items:[{key:'Authorization',value:'[redacted]'},
  {key:'Content-Type',value:'application/json'},{key:'X-Request-ID',value:'req-pilot-04'}]};
const req = (pattern, title, components) => ({purpose:'work-dashboard',pattern,candidates:1,content:{title},components});
const pilots = [
  {id:'D02-list',domain:'D02',request:req('erp-workspace','재고 운영',[material('purpose:table.business','work',order,{responsive:'scroll'})]), expected:['PO-8061','PO-8062','부분 실패','평택 제1센터']},
  {id:'D02-empty',domain:'D02',request:req('erp-workspace','재고 조회',[material('purpose:table.business','work',{...order,rows:[],selected:[],message:'조회 결과가 없습니다'}, {state:'empty',sortable:false,selectable:false},{toolbar:'none'})]),expected:['조회 결과가 없습니다'],absent:['PO-8061','PO-8062']},
  {id:'D02-tools',domain:'D02',request:req('erp-workspace','재고 일괄 검토',[material('purpose:table.business','work',order,{responsive:'scroll'}),material('purpose:work.bulk-action-toolbar','work',{title:'검토 대상',selectedCount:1,actions:[{label:'일괄 검토',action:'review'}]})]),expected:['PO-8062','일괄 검토']},
  {id:'D04-workbench',domain:'D04',request:req('dashboard-grid','재고 서비스 개발 작업대',[material('purpose:table.tree','insights',tree),material('purpose:table.diff','insights',diff),material('purpose:table.log-viewer','detail',log)]),expected:['services/inventory/reconcile.mjs','const retry = 3;','UPSTREAM_TIMEOUT']},
  {id:'D05-console',domain:'D05',request:req('dashboard-grid','API 요청 추적',[material('purpose:table.inspector','insights',headers),material('purpose:table.log-viewer','detail',log)]),expected:['req-pilot-04','[redacted]','UPSTREAM_TIMEOUT']},
  {id:'D04-cycle',domain:'D04',request:req('dashboard-grid','잘못된 파일 구조',[material('purpose:table.tree','insights',{title:'순환 트리',items:[{id:'a',parent:'b',label:'A'},{id:'b',parent:'a',label:'B'}]}),material('purpose:table.diff','insights',diff)]),expected:[],reject:true},
];
const diagnostics = r => (r?.errors ?? []).map(({code,path,message})=>({code,path,message}));
const include = ['standalone','css','blueprint'];
const rows = [];
for (const pilot of pilots) {
  const result = assembleDesign(pilot.request,{include});
  const record = {id:pilot.id,domain:pilot.domain,request:pilot.request,
    expectedRejection: Boolean(pilot.reject),accepted:result.ok,errors:diagnostics(result)};
  if (!result.ok) {
    record.status=pilot.reject?'rejected-as-requested':'blocked';
    // A rejected page cannot prove the tree-specific validator was reached.
    record.rejectionVerified=false;
  } else {
    const value=result.value.candidates?.[0]?.value;
    const html=value?.standalone;
    if(typeof html!=='string'||typeof value?.css!=='string'||!value?.blueprint)
      throw Error(pilot.id+': accepted page missing outputs');
    const requested=pilot.request.components.map(c=>c.purpose);
    const markers=requested.map(id=>({id,present:html.includes('data-purpose="'+id.slice(8)+'"')}));
    const expected=pilot.expected.map(text=>({text,present:html.includes(text)}));
    const unexpected=(pilot.absent??[]).filter(text=>html.includes(text));
    const replay=compileBlueprint(JSON.parse(JSON.stringify(value.blueprint)),{include:['html','css']});
    record.markers=markers;record.expected=expected;record.unexpected=unexpected;
    record.replay=Boolean(replay.ok&&replay.value.html===html&&replay.value.css===value.css);
    record.status=pilot.reject?'unexpected-acceptance':markers.every(x=>x.present)&&expected.every(x=>x.present)&&!unexpected.length&&record.replay?'render-replay':'accepted-incomplete';
    record.htmlBytes=Buffer.byteLength(html);record.cssBytes=Buffer.byteLength(value.css);
    const dir=dirname(process.argv[2]??'evidence/material-expansion-pilots.json');
    mkdirSync(dir,{recursive:true});
    writeFileSync(dir+'/'+pilot.id+'.html',html);
  }
  rows.push(record);
  console.log(JSON.stringify({pilot:pilot.id,status:record.status,errors:record.errors,replay:record.replay??null}));
}
const output=process.argv[2]??'evidence/material-expansion-pilots.json';
mkdirSync(dirname(output),{recursive:true});
writeFileSync(output,JSON.stringify({scope:'page-assembly-and-byte-replay-only',sourceSha:process.env.GITHUB_SHA??null,rows},null,2)+'\n');
// Once repaired, the two ERP routes are regression gates rather than exploratory gaps.
const required = new Set(['D02-list','D02-empty','D04-workbench']);
if(rows.some(row=>row.status==='unexpected-acceptance'||row.status==='accepted-incomplete'||(required.has(row.id)&&row.status!=='render-replay')))process.exitCode=1;
