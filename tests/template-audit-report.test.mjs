import test from 'node:test';
import assert from 'node:assert/strict';
import {MODES,WIDTHS,summarizeTemplateAudit,reviewHtml} from '../scripts/design-qa/template-audit-report.mjs';
const t={id:'one',label:'<script>test</script>',pageType:'dashboard'};
const rendered=mode=>({...t,mode,status:'rendered',screenshot:'one--'+mode+'.png',replaySha256:'a',widths:WIDTHS.map(width=>({width,metrics:{vw:width},scan:{scanned:{text:1},findings:[{severity:'error',code:'TEST'}]}})),runtimeErrors:[]});
test('audit completeness distinguishes actual scan, refusal, layout findings and human review',()=>{
 const rows=[rendered('default'),rendered('light'),{...t,mode:'dark',status:'refused',diagnostics:[{code:'CONTRAST_GATE'}]}];
 const s=summarizeTemplateAudit([t],rows);
 assert.equal(s.complete,true);assert.equal(s.totals.rendered,2);assert.equal(s.totals.refused,1);assert.equal(s.totals.layoutErrors,4);assert.equal(s.humanReview,'pending');
 const html=reviewHtml({rows,summary:s});
 assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>'));assert.ok(html.includes('one--default.png'));assert.ok(html.includes('refused'));
});
test('missing, duplicate, default refusal, broken and zero scans fail evidence completeness',()=>{
 for(const rows of [[rendered('default')],MODES.map(()=>rendered('default')),[{...t,mode:'default',status:'refused'},rendered('light'),rendered('dark')],[{...t,mode:'default',status:'broken'},rendered('light'),rendered('dark')],[{...rendered('default'),widths:[]},rendered('light'),rendered('dark')]])assert.equal(summarizeTemplateAudit([t],rows).complete,false);
});

test('crop evidence completeness requires unique successful captures without omissions',()=>{
 const rows=MODES.map(rendered), w=rows[0].widths[0];
 const f={code:'SVG_SLICE_CROP',severity:'warn',locator:'svg',captureLocator:':root > :nth-child(2) > :nth-child(1)',evidence:{cropPercent:42}};
 w.scan.findings.push(f);
 const capture={status:'captured',locator:f.locator,captureLocator:f.captureLocator,screenshot:'one--default--1440--crop-1.png',evidence:f.evidence};
 w.cropEvidence={reported:1,exempt:0,omitted:0,captures:[capture]};
 assert.equal(summarizeTemplateAudit([t],rows).complete,true);
 assert.ok(reviewHtml({rows,summary:summarizeTemplateAudit([t],rows)}).includes(capture.screenshot));
 for(const invalid of [{omitted:1},{captures:[]},{captures:[{...capture,status:'failed'}]},{captures:[{...capture,captureLocator:'wrong'}]}]){
  w.cropEvidence={reported:1,exempt:0,omitted:0,captures:[capture],...invalid};
  assert.equal(summarizeTemplateAudit([t],rows).complete,false);
 }
});
