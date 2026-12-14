import {test,expect} from '@playwright/test';
import {assembleNativeStudy} from '../src/service/index.mjs';
const content={groups:[{id:'build',label:'Build',options:[{id:'lint',label:'Lint'},{id:'test',label:'Test'}]},{id:'release',label:'Release',options:[{id:'preview',label:'Preview'},{id:'publish',label:'Publish',disabled:true}]},{id:'empty',label:'Empty',options:[]}],group:'build',option:'lint'};
async function show(page,preset,mode,data){const r=assembleNativeStudy({version:1,preset,mode,content:{...data,basis:'registered'}});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setContent(r.value.standalone);}
for(const mode of ['light','dark'])for(const width of [390,1280]){
 test('registered dependent selection '+mode+' '+width,async({page})=>{
  await page.setViewportSize({width,height:844});await show(page,'cascade-select',mode,content);
  const parent=page.getByRole('combobox',{name:'Category'}),child=page.getByRole('combobox',{name:'Action'}),out=page.locator('[data-nrc-extension] output');
  await expect(out).toHaveText('Build / Lint');await parent.click();await page.getByRole('option',{name:'Release',exact:true}).click();await expect(child).toHaveText('Choose an option');await child.focus();await child.press('ArrowDown');await expect(page.getByRole('option',{name:'Publish'})).toHaveAttribute('aria-disabled','true');await expect(page.getByRole('option',{name:'Lint'})).toHaveCount(0);await page.keyboard.press('Enter');await expect(out).toHaveText('Release / Preview');await parent.click();await page.getByRole('option',{name:'Empty',exact:true}).click();await expect(child).toBeDisabled();await expect(out).toHaveText('No available options');
 });
 test('registered local edit '+mode+' '+width,async({page})=>{
  await page.setViewportSize({width,height:844});await show(page,'inline-edit',mode,{value:'Before'});const host=page.locator('[data-nrc-extension]'),edit=host.getByRole('button',{name:'Edit label'}),input=page.getByRole('textbox',{name:'Label'}),out=host.locator('output');
  await edit.click();await expect(input).toBeFocused();await input.fill('   ');await input.press('Enter');await expect(input).toHaveAttribute('aria-invalid','true');await input.fill('After');await input.press('Enter');await expect(host.locator('[data-nrc-display]')).toHaveText('After');await expect(edit).toBeFocused();await edit.click();await input.fill('Discard');await page.getByRole('button',{name:'Cancel',exact:true}).click();await expect(out).toHaveText('Cancelled');await expect(host.locator('[data-nrc-display]')).toHaveText('After');await edit.click();await input.fill('Escape');await input.press('Escape');await expect(edit).toBeFocused();
 });
 test('registered angle controls '+mode+' '+width,async({page})=>{
  await page.setViewportSize({width,height:844});await show(page,'angle-slider',mode,{value:45});const slider=page.getByRole('slider',{name:'Angle (degrees)'}),number=page.getByRole('spinbutton',{name:'Exact angle (degrees)'}),dial=page.locator('[data-nrc-dial]');await slider.focus();await slider.press('End');await expect(number).toHaveValue('359');await number.fill('90');await expect(slider).toHaveValue('90');const b=await dial.boundingBox();await page.mouse.click(b.x+b.width/2,b.y+b.height*.9);await expect(slider).toHaveValue('180');await expect(dial.locator('line')).toHaveAttribute('transform','rotate(180 50 50)');expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
 });
}
