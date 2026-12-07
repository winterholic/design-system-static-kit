import test from 'node:test';
import assert from 'node:assert/strict';
import {slimChartPreview} from './chart-preview-css.mjs';
const fixture=(css,body='<figure class="kit-chart"><svg class="plot"/></figure>')=>'<svg><foreignObject x="0"><html><head><style><![CDATA['+css+']]></style></head><body>'+body+'</body></html></foreignObject></svg>';
test('removes only rules with absent leading classes in every alternative',()=>{
  const css=':root{--color:red}.missing{color:red}.plot{fill:red}.missing,.plot{display:block}.another:hover,.gone > span{color:red}body .missing{color:red}:is(.missing,.plot){opacity:1}@media (min-width:1px){.gone{color:red}.kit-chart{margin:0}}';
  const result=slimChartPreview(fixture(css));
  assert.equal(result.removed,3);
  assert.ok(!result.svg.includes('.missing{color:red}.plot'));
  for(const selector of [':root','.plot{fill:red}','.missing,.plot','body .missing',':is(.missing,.plot)','@media','.kit-chart{margin:0}'])assert.ok(result.svg.includes(selector),selector);
  assert.ok(result.svg.includes('<figure class="kit-chart"><svg class="plot"/></figure>'));
});
test('retains uncertain selectors and refuses encoded classes or unsupported shape',()=>{
  const source=fixture('.mi\\\\ssing{color:red}.missing-한{color:red}');
  assert.equal(slimChartPreview(source).svg,source);
  const encoded=fixture('.missing{color:red}','<figure class="kit-chart"><svg class="&#109;issing"/></figure>');
  assert.equal(slimChartPreview(encoded).svg,encoded);
  assert.equal(slimChartPreview('<svg/>').svg,'<svg/>');
});
