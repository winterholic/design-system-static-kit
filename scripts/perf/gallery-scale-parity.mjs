import {chromium,webkit} from '@playwright/test';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
const {values}=parseArgs({options:{url:{type:'string'},out:{type:'string'},commit:{type:'string'}}});
if(!values.url||!values.out||!values.commit)throw Error('Use --url --out --commit');
const selector='ul[aria-labelledby="explore-all"] > li [data-preview="static"]';
const css=selector+' img { zoom:tan(atan2(100cqw, var(--w))); transform:none!important; }';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const results=[],errors=[];
await mkdir(values.out,{recursive:true});
for(const [engine,driver] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await driver.launch();
  try{
    for(const width of [390,1280]){
      const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1});
      const page=await context.newPage();
      page.setDefaultTimeout(30000);
      try{
        await page.goto(values.url+'/explore',{waitUntil:'domcontentloaded'});
        const cards=page.locator(selector);
        if(await cards.count()!==24)throw Error('Expected 24 cards');
        if(!await page.evaluate(()=>CSS.supports('zoom','tan(atan2(100cqw,1280px))')))throw Error('CSS zoom unsupported');
        const sample=async card=>{
          await card.scrollIntoViewIfNeeded();
          await card.locator('img').evaluate(async img=>{await img.decode();if(!img.naturalWidth)throw Error('Broken SVG');});
          await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
          const geometry=await card.evaluate(el=>{
            const box=el.getBoundingClientRect(),img=el.querySelector('img'),r=img.getBoundingClientRect();
            return {box:[box.width,box.height],image:[r.left-box.left,r.top-box.top,r.width,r.height],src:img.getAttribute('src'),natural:[img.naturalWidth,img.naturalHeight],zoom:getComputedStyle(img).zoom};
          });
          const png=await card.screenshot({animations:'disabled',timeout:30000});
          return {geometry,png,sha:hash(png)};
        };
        for(let i=0;i<24;i++){
          const card=cards.nth(i);
          const before=await sample(card);
          const style=await page.addStyleTag({content:css});
          let after;
          try{after=await sample(card);}finally{await style.evaluate(el=>el.remove());}
          const a=before.geometry,b=after.geometry;
          const sameGeometry=a.src===b.src&&JSON.stringify(a.natural)===JSON.stringify(b.natural)&&[...a.box,...a.image].every((v,n)=>Math.abs(v-[...b.box,...b.image][n])<=0.5);
          const row={engine,width,index:i,sameGeometry,samePixels:before.sha===after.sha,before:a,after:b};
          results.push(row);
          if(!row.sameGeometry||!row.samePixels){
            if(results.filter(x=>x.engine===engine&&x.width===width&&(!x.sameGeometry||!x.samePixels)).length<=2){
              await writeFile(values.out+'/'+engine+'-'+width+'-'+i+'-native.png',before.png);
              await writeFile(values.out+'/'+engine+'-'+width+'-'+i+'-zoom.png',after.png);
            }
          }
        }
      }catch(error){errors.push({engine,width,error:String(error)});}
      finally{await context.close();}
    }
  }finally{await browser.close();}
}
const receipt={commit:values.commit,results,errors};
await writeFile(values.out+'/gallery-scale-parity.json',JSON.stringify(receipt,null,2)+'\n');
const summary=[];
for(const engine of ['chromium','webkit'])for(const width of [390,1280]){
  const rows=results.filter(x=>x.engine===engine&&x.width===width);
  summary.push({engine,width,count:rows.length,geometry:rows.filter(x=>x.sameGeometry).length,pixels:rows.filter(x=>x.samePixels).length});
}
console.log(JSON.stringify({summary,errors}));
if(errors.length||results.length!==96||results.some(row=>!row.sameGeometry||!row.samePixels))process.exitCode=1;
